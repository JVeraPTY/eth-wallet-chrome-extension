import { ethers } from 'ethers'
import {
  DEFAULT_ACCOUNT_COUNT,
  DEFAULT_CHAIN_ID,
  MAX_LOGS,
  STORAGE_KEYS,
} from './lib/constants'
import { getNetworkByChainId, getDefaultNetworks } from './lib/networks'
import type {
  ConnectResponseMessage,
  LogEntry,
  NetworkConfig,
  PendingApprovalRequest,
  PendingConnectionRequest,
  RpcMessage,
  SignResponseMessage,
  WalletState,
} from './lib/types'

interface PendingApproval {
  resolve: (value: void) => void
  reject: (error: Error) => void
  timeoutId: ReturnType<typeof setTimeout>
}

interface PendingConnection {
  origin: string
  resolve: (value: { account: string; accountIndex: number }) => void
  reject: (error: Error) => void
  timeoutId: ReturnType<typeof setTimeout>
}

const pendingApprovals = new Map<number, PendingApproval>()
const pendingConnections = new Map<number, PendingConnection>()
let approvalCounter = 0
let connectionCounter = 0

chrome.runtime.onInstalled.addListener(() => {
  void initializeDefaults()
})

chrome.runtime.onStartup.addListener(() => {
  void initializeDefaults()
})

chrome.runtime.onMessage.addListener((message: RpcMessage | SignResponseMessage | ConnectResponseMessage, sender, sendResponse) => {
  if (message.type === 'CODECRYPTO_RPC') {
    void handleRPCRequest(message.method, message.params ?? [], sender)
      .then((result) => sendResponse({ result }))
      .catch((error: unknown) => sendResponse({ error: toErrorMessage(error) }))
    return true
  }

  if (message.type === 'SIGN_RESPONSE') {
    void handleSignResponse(message)
    sendResponse({ result: true })
    return false
  }

  if (message.type === 'CONNECT_RESPONSE') {
    void handleConnectResponse(message)
    sendResponse({ result: true })
    return false
  }

  return false
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return

  if (changes[STORAGE_KEYS.currentAccount]) {
    void emitAccountsChanged()
  }

  if (changes[STORAGE_KEYS.chainId]) {
    void emitChainChanged()
  }
})

void initializeDefaults()

async function initializeDefaults(): Promise<void> {
  const state = await getWalletState()
  const patch: Record<string, unknown> = {}

  if (state.networks.length === 0) {
    patch[STORAGE_KEYS.networks] = getDefaultNetworks()
  }

  if (!state.chainId) {
    patch[STORAGE_KEYS.chainId] = DEFAULT_CHAIN_ID
  }

  if (Object.keys(patch).length > 0) {
    await chrome.storage.local.set(patch)
  }

  await updateBadge()
}

async function handleRPCRequest(
  method: string,
  params: unknown[],
  sender: chrome.runtime.MessageSender,
): Promise<unknown> {
  await log('info', 'background', `RPC call: ${method}`, safeJson(params))

  switch (method) {
    case 'wallet_generateMnemonic':
      return ethers.Wallet.createRandom().mnemonic?.phrase ?? ''

    case 'wallet_load': {
      const mnemonic = String(params[0] ?? '').trim()
      const accountCount = Number(params[1] ?? DEFAULT_ACCOUNT_COUNT)
      const accounts = deriveAccounts(mnemonic, accountCount)
      const state = await getWalletState()
      const nextIndex = Math.min(Math.max(state.currentAccountIndex, 0), Math.max(accounts.length - 1, 0))
      await chrome.storage.local.set({
        [STORAGE_KEYS.mnemonic]: mnemonic,
        [STORAGE_KEYS.accounts]: accounts,
        [STORAGE_KEYS.currentAccount]: nextIndex.toString(),
        [STORAGE_KEYS.chainId]: state.chainId || DEFAULT_CHAIN_ID,
      })
      await log('success', 'background', 'Wallet loaded', `${accounts.length} cuentas derivadas`)
      return { accounts }
    }

    case 'wallet_getState': {
      const state = await getWalletState()
      return {
        accounts: state.accounts,
        currentAccountIndex: state.currentAccountIndex,
        chainId: state.chainId,
        hasMnemonic: Boolean(state.mnemonic),
        logs: state.logs,
        networks: state.networks,
      }
    }

    case 'wallet_deriveAccounts': {
      const mnemonic = String(params[0] ?? '')
      const accountCount = Number(params[1] ?? DEFAULT_ACCOUNT_COUNT)
      return deriveAccounts(mnemonic, accountCount)
    }

    case 'wallet_selectAccount': {
      const nextIndex = Number(params[0] ?? 0)
      const state = await requireWallet()
      if (nextIndex < 0 || nextIndex >= state.accounts.length) {
        throw new Error('Invalid account index.')
      }

      const nextAccount = state.accounts[nextIndex]
      const nextConnections = Object.fromEntries(
        Object.keys(state.connections).map((origin) => [origin, nextAccount]),
      )

      await chrome.storage.local.set({
        [STORAGE_KEYS.currentAccount]: nextIndex.toString(),
        [STORAGE_KEYS.connections]: nextConnections,
      })
      await log('success', 'background', 'Active account changed', nextAccount)
      return nextAccount
    }

    case 'wallet_reset':
      await chrome.storage.local.remove([
        STORAGE_KEYS.mnemonic,
        STORAGE_KEYS.accounts,
        STORAGE_KEYS.currentAccount,
        STORAGE_KEYS.chainId,
        STORAGE_KEYS.pendingApproval,
        STORAGE_KEYS.pendingConnection,
        STORAGE_KEYS.connections,
      ])
      await chrome.storage.local.set({
        [STORAGE_KEYS.currentAccount]: '0',
        [STORAGE_KEYS.chainId]: DEFAULT_CHAIN_ID,
      })
      await log('warning', 'background', 'Wallet reset', 'Mnemonic y conexiones eliminadas')
      return true

    case 'eth_requestAccounts': {
      const state = await requireWallet()
      const origin = getSenderOrigin(sender)
      if (origin.startsWith('chrome-extension://')) {
        return [state.accounts[state.currentAccountIndex]]
      }
      const result = await requestUserConnection(origin, state)
      return [result.account]
    }

    case 'eth_accounts': {
      const state = await getWalletState()
      if (!state.accounts.length) return []
      const origin = getSenderOrigin(sender)
      if (origin.startsWith('chrome-extension://')) {
        return [state.accounts[state.currentAccountIndex]]
      }
      const connectedAccount = state.connections[origin]
      return connectedAccount ? [connectedAccount] : []
    }

    case 'eth_chainId':
      return (await getWalletState()).chainId

    case 'wallet_switchEthereumChain': {
      const payload = params[0] as { chainId?: string }
      const chainId = String(payload?.chainId ?? '').toLowerCase()
      const state = await getWalletState()
      const exists = state.networks.some((network) => network.chainId.toLowerCase() === chainId)
      if (!exists) {
        throw new Error(`Unknown chainId ${chainId}. Add the network first.`)
      }
      await chrome.storage.local.set({
        [STORAGE_KEYS.chainId]: chainId,
      })
      await log('success', 'background', 'Chain changed', chainId)
      return null
    }

    case 'wallet_addEthereumChain': {
      const network = normalizeNetwork(params[0] as Partial<NetworkConfig>)
      const state = await getWalletState()
      const nextNetworks = [
        ...state.networks.filter((item) => item.chainId.toLowerCase() !== network.chainId.toLowerCase()),
        network,
      ]
      await chrome.storage.local.set({
        [STORAGE_KEYS.networks]: nextNetworks,
      })
      await log('success', 'background', 'Network added', safeJson(network))
      return null
    }

    case 'eth_getBalance': {
      const address = String(params[0] ?? '')
      const provider = await getProvider()
      const balance = await provider.getBalance(address)
      return ethers.toBeHex(balance)
    }

    case 'eth_sendTransaction': {
      const state = await requireWallet()
      const tx = (params[0] ?? {}) as Record<string, string>
      const senderAccount = resolveAccountForRequest(sender, state, tx.from)
      const accountIndex = state.accounts.findIndex((account) => account.toLowerCase() === senderAccount.toLowerCase())
      if (accountIndex < 0) {
        throw new Error('Account not managed by this wallet.')
      }

      await requestUserApproval({
        method: 'eth_sendTransaction',
        params,
        chainId: state.chainId,
        origin: getSenderOrigin(sender),
        account: senderAccount,
      })

      const provider = await getProvider(state.chainId)
      const wallet = deriveWallet(state.mnemonic, accountIndex).connect(provider)
      const feeData = await provider.getFeeData()
      const txResponse = await wallet.sendTransaction({
        from: senderAccount,
        to: tx.to,
        value: tx.value ? BigInt(tx.value) : 0n,
        data: tx.data ?? '0x',
        maxFeePerGas: feeData.maxFeePerGas ?? undefined,
        maxPriorityFeePerGas: feeData.maxPriorityFeePerGas ?? undefined,
      })
      await log('success', 'background', 'Transaction sent', txResponse.hash)
      return txResponse.hash
    }

    case 'eth_signTypedData_v4': {
      const state = await requireWallet()
      const from = String(params[0] ?? '')
      const account = resolveAccountForRequest(sender, state, from)
      const accountIndex = state.accounts.findIndex((item) => item.toLowerCase() === account.toLowerCase())
      if (accountIndex < 0) {
        throw new Error('Account not managed by this wallet.')
      }

      await requestUserApproval({
        method: 'eth_signTypedData_v4',
        params,
        chainId: state.chainId,
        origin: getSenderOrigin(sender),
        account,
      })

      const typedData = JSON.parse(String(params[1] ?? '{}')) as {
        domain: ethers.TypedDataDomain
        types: Record<string, Array<ethers.TypedDataField>>
        message: Record<string, unknown>
      }
      const types = { ...typedData.types }
      delete types.EIP712Domain

      const signature = await deriveWallet(state.mnemonic, accountIndex).signTypedData(
        typedData.domain,
        types,
        typedData.message,
      )

      await log('success', 'background', 'Typed data signed', signature)
      return signature
    }

    default:
      throw new Error(`Unsupported method: ${method}`)
  }
}

async function requestUserApproval(
  request: Omit<PendingApprovalRequest, 'approvalId' | 'createdAt'>,
): Promise<void> {
  const approvalId = ++approvalCounter
  const payload: PendingApprovalRequest = {
    ...request,
    approvalId,
    createdAt: new Date().toISOString(),
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.pendingApproval]: payload,
  })

  return new Promise<void>((resolve, reject) => {
    const timeoutId = setTimeout(async () => {
      pendingApprovals.delete(approvalId)
      await chrome.storage.local.remove(STORAGE_KEYS.pendingApproval)
      await updateBadge()
      reject(new Error('Approval timed out.'))
    }, 120000)

    pendingApprovals.set(approvalId, {
      resolve,
      reject,
      timeoutId,
    })

    void openPopupWindow('notification.html', 420, 720)
    void updateBadge()
    void notify('Nueva solicitud de firma', `${request.method} desde ${request.origin}`)
  })
}

async function requestUserConnection(
  origin: string,
  state: WalletState,
): Promise<{ account: string; accountIndex: number }> {
  const requestId = ++connectionCounter
  const payload: PendingConnectionRequest = {
    requestId,
    origin,
    accounts: state.accounts,
    currentAccountIndex: state.currentAccountIndex,
    chainId: state.chainId,
    createdAt: new Date().toISOString(),
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.pendingConnection]: payload,
  })

  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(async () => {
      pendingConnections.delete(requestId)
      await chrome.storage.local.remove(STORAGE_KEYS.pendingConnection)
      await updateBadge()
      reject(new Error('Connection request timed out.'))
    }, 60000)

    pendingConnections.set(requestId, {
      origin,
      resolve,
      reject,
      timeoutId,
    })

    void openPopupWindow('connect.html', 440, 700)
    void updateBadge()
    void notify('Solicitud de conexión', `Selecciona una cuenta para ${origin}`)
  })
}

async function handleSignResponse(message: SignResponseMessage): Promise<void> {
  const pending = pendingApprovals.get(message.approvalId)
  if (!pending) return

  clearTimeout(pending.timeoutId)
  pendingApprovals.delete(message.approvalId)
  await chrome.storage.local.remove(STORAGE_KEYS.pendingApproval)
  await updateBadge()

  if (!message.success) {
    pending.reject(new Error(message.error ?? 'User rejected request.'))
    await log('warning', 'notification', 'User rejected signature request')
    return
  }

  pending.resolve()
  await log('success', 'notification', 'User approved signature request')
}

async function handleConnectResponse(message: ConnectResponseMessage): Promise<void> {
  const pending = pendingConnections.get(message.requestId)
  if (!pending) return

  clearTimeout(pending.timeoutId)
  pendingConnections.delete(message.requestId)
  await chrome.storage.local.remove(STORAGE_KEYS.pendingConnection)
  await updateBadge()

  if (!message.success || !message.account || message.accountIndex === undefined) {
    pending.reject(new Error(message.error ?? 'User rejected connection request.'))
    await log('warning', 'connect', 'User rejected connection request')
    return
  }

  const state = await requireWallet()
  await chrome.storage.local.set({
    [STORAGE_KEYS.currentAccount]: String(message.accountIndex),
    [STORAGE_KEYS.connections]: {
      ...state.connections,
      [pending.origin]: message.account,
    },
  })

  pending.resolve({
    account: message.account,
    accountIndex: message.accountIndex,
  })
  await log('success', 'connect', 'Connection approved', `${pending.origin} -> ${message.account}`)
}

async function emitAccountsChanged(): Promise<void> {
  const state = await getWalletState()
  const account = state.accounts[state.currentAccountIndex]
  if (!account) return
  await broadcastEvent('accountsChanged', [account])
  await log('info', 'background', 'accountsChanged emitted', account)
}

async function emitChainChanged(): Promise<void> {
  const state = await getWalletState()
  await broadcastEvent('chainChanged', state.chainId)
  await log('info', 'background', 'chainChanged emitted', state.chainId)
}

async function broadcastEvent(eventName: string, data: unknown): Promise<void> {
  const tabs = await chrome.tabs.query({})
  await Promise.all(
    tabs
      .filter((tab) => tab.id !== undefined)
      .map(async (tab) => {
        try {
          await chrome.tabs.sendMessage(tab.id!, {
            type: 'CODECRYPTO_EVENT',
            eventName,
            data,
          })
        } catch {
          return
        }
      }),
  )
}

async function getWalletState(): Promise<WalletState> {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.mnemonic,
    STORAGE_KEYS.accounts,
    STORAGE_KEYS.currentAccount,
    STORAGE_KEYS.chainId,
    STORAGE_KEYS.logs,
    STORAGE_KEYS.connections,
    STORAGE_KEYS.networks,
  ])

  const accounts = Array.isArray(result[STORAGE_KEYS.accounts])
    ? (result[STORAGE_KEYS.accounts] as string[])
    : []
  const rawAccountIndex = Math.max(0, Number(result[STORAGE_KEYS.currentAccount] ?? 0))
  const currentAccountIndex = accounts.length > 0 ? Math.min(rawAccountIndex, accounts.length - 1) : 0

  return {
    mnemonic: String(result[STORAGE_KEYS.mnemonic] ?? ''),
    accounts,
    currentAccountIndex,
    chainId: String(result[STORAGE_KEYS.chainId] ?? DEFAULT_CHAIN_ID),
    logs: Array.isArray(result[STORAGE_KEYS.logs]) ? (result[STORAGE_KEYS.logs] as LogEntry[]) : [],
    connections:
      result[STORAGE_KEYS.connections] && typeof result[STORAGE_KEYS.connections] === 'object'
      ? (result[STORAGE_KEYS.connections] as Record<string, string>)
      : {},
    networks: Array.isArray(result[STORAGE_KEYS.networks])
      ? (result[STORAGE_KEYS.networks] as NetworkConfig[])
      : getDefaultNetworks(),
  }
}

async function requireWallet(): Promise<WalletState> {
  const state = await getWalletState()
  if (!state.mnemonic || state.accounts.length === 0) {
    throw new Error('Wallet not configured. Load a mnemonic first.')
  }
  return state
}

function deriveAccounts(mnemonic: string, count: number): string[] {
  if (!ethers.Mnemonic.isValidMnemonic(mnemonic)) {
    throw new Error('Invalid mnemonic phrase.')
  }

  const mnemonicObject = ethers.Mnemonic.fromPhrase(mnemonic)
  return Array.from({ length: count }, (_, index) =>
    ethers.HDNodeWallet.fromMnemonic(mnemonicObject, `m/44'/60'/0'/0/${index}`).address,
  )
}

function deriveWallet(mnemonic: string, index: number): ethers.HDNodeWallet {
  const mnemonicObject = ethers.Mnemonic.fromPhrase(mnemonic)
  return ethers.HDNodeWallet.fromMnemonic(mnemonicObject, `m/44'/60'/0'/0/${index}`)
}

async function getProvider(chainId?: string): Promise<ethers.JsonRpcProvider> {
  const state = await getWalletState()
  const network = getNetworkByChainId(state.networks, chainId ?? state.chainId)
  return new ethers.JsonRpcProvider(network.rpcUrl)
}

function resolveAccountForRequest(
  sender: chrome.runtime.MessageSender,
  state: WalletState,
  requestedFrom?: string,
): string {
  if (requestedFrom) return requestedFrom

  const origin = getSenderOrigin(sender)
  if (!origin.startsWith('chrome-extension://') && state.connections[origin]) {
    return state.connections[origin]
  }

  return state.accounts[state.currentAccountIndex]
}

function getSenderOrigin(sender: chrome.runtime.MessageSender): string {
  const rawUrl = sender.origin ?? sender.url ?? sender.tab?.url
  if (!rawUrl) return 'unknown'

  try {
    const parsedUrl = new URL(rawUrl)
    if (parsedUrl.protocol === 'file:') {
      return rawUrl
    }
    return parsedUrl.origin
  } catch {
    return rawUrl
  }
}

function normalizeNetwork(payload: Partial<NetworkConfig>): NetworkConfig {
  const chainId = String(payload.chainId ?? '').trim().toLowerCase()
  if (!chainId.startsWith('0x')) {
    throw new Error('chainId must be a hex string like 0x7a69.')
  }

  const rpcUrl = String(payload.rpcUrl ?? '').trim()
  const chainName = String(payload.chainName ?? '').trim()
  const currencySymbol = String(payload.currencySymbol ?? 'ETH').trim()

  if (!rpcUrl || !chainName) {
    throw new Error('chainName and rpcUrl are required.')
  }

  return {
    chainId,
    chainName,
    rpcUrl,
    currencySymbol,
    blockExplorerUrl: String(payload.blockExplorerUrl ?? '').trim(),
  }
}

async function openPopupWindow(page: string, width: number, height: number): Promise<void> {
  await chrome.windows.create({
    url: chrome.runtime.getURL(page),
    type: 'popup',
    width,
    height,
  })
}

async function updateBadge(): Promise<void> {
  const count = pendingApprovals.size + pendingConnections.size
  await chrome.action.setBadgeBackgroundColor({ color: count > 0 ? '#2563eb' : '#64748b' })
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' })
}

async function notify(title: string, message: string): Promise<void> {
  await chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icon.svg'),
    title,
    message,
  })
}

async function log(
  level: LogEntry['level'],
  source: LogEntry['source'],
  message: string,
  details?: string,
): Promise<void> {
  const state = await getWalletState()
  const entry: LogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toLocaleTimeString(),
    level,
    source,
    message,
    details,
  }

  const nextLogs = [entry, ...state.logs].slice(0, MAX_LOGS)
  await chrome.storage.local.set({
    [STORAGE_KEYS.logs]: nextLogs,
  })
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value)
  } catch {
    return '[unserializable]'
  }
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'Unknown error'
}
