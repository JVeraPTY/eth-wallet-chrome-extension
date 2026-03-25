import { useEffect, useMemo, useState } from 'react'
import { ethers } from 'ethers'
import { sendRPCToBackground } from './lib/provider'
import { DEFAULT_ACCOUNT_COUNT, DEFAULT_CHAIN_ID, DEFAULT_MNEMONIC } from './lib/constants'
import { formatBalance, hexToDecimal, shortenAddress, toErrorMessage } from './lib/format'
import type { LogEntry, NetworkConfig, WalletSnapshot } from './lib/types'

interface TransferForm {
  to: string
  amount: string
}

const initialTransfer: TransferForm = {
  to: '',
  amount: '',
}

function App() {
  const [mnemonic, setMnemonic] = useState('')
  const [isWalletLoaded, setIsWalletLoaded] = useState(false)
  const [accounts, setAccounts] = useState<string[]>([])
  const [currentAccountIndex, setCurrentAccountIndex] = useState(0)
  const [balance, setBalance] = useState('0.0000 ETH')
  const [chainId, setChainId] = useState(DEFAULT_CHAIN_ID)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [networks, setNetworks] = useState<NetworkConfig[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [transferForm, setTransferForm] = useState<TransferForm>(initialTransfer)
  const [networkForm, setNetworkForm] = useState<NetworkConfig>({
    chainId: '',
    chainName: '',
    rpcUrl: '',
    currencySymbol: 'ETH',
    blockExplorerUrl: '',
  })

  const currentAccount = accounts[currentAccountIndex] ?? ''

  const currentNetwork = useMemo(
    () => networks.find((network) => network.chainId === chainId),
    [networks, chainId],
  )
  const feedbackTone = feedback.toLowerCase().includes('error') || feedback.toLowerCase().includes('invalid')
    ? 'danger'
    : 'neutral'

  useEffect(() => {
    void loadState()

    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'local') return

      if (changes.codecrypto_logs?.newValue) {
        setLogs(changes.codecrypto_logs.newValue as LogEntry[])
      }

      if (
        changes.codecrypto_current_account ||
        changes.codecrypto_chain_id ||
        changes.codecrypto_accounts ||
        changes.codecrypto_networks
      ) {
        void loadState(false)
      }
    }

    chrome.storage.onChanged.addListener(listener)

    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  useEffect(() => {
    if (!isWalletLoaded || !currentAccount) return

    void updateBalance()
    const intervalId = window.setInterval(() => {
      void updateBalance()
    }, 5000)

    return () => window.clearInterval(intervalId)
  }, [isWalletLoaded, currentAccount, chainId])

  async function loadState(showLoader = true): Promise<void> {
    try {
      if (showLoader) setIsLoading(true)
      const snapshot = await sendRPCToBackground<WalletSnapshot>('wallet_getState')
      setAccounts(snapshot.accounts)
      setCurrentAccountIndex(snapshot.currentAccountIndex)
      setChainId(snapshot.chainId)
      setLogs(snapshot.logs)
      setNetworks(snapshot.networks)
      setIsWalletLoaded(snapshot.hasMnemonic)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    } finally {
      if (showLoader) setIsLoading(false)
    }
  }

  async function updateBalance(): Promise<void> {
    if (!currentAccount) return
    try {
      const balanceHex = await sendRPCToBackground<string>('eth_getBalance', [currentAccount, 'latest'])
      setBalance(formatBalance(BigInt(balanceHex)))
    } catch (error) {
      setFeedback(toErrorMessage(error))
    }
  }

  async function handleLoadWallet(): Promise<void> {
    try {
      setIsSubmitting(true)
      setFeedback('')
      const nextMnemonic = mnemonic.trim()
      await sendRPCToBackground('wallet_load', [nextMnemonic, DEFAULT_ACCOUNT_COUNT])
      await loadState(false)
      setMnemonic(nextMnemonic)
      setIsWalletLoaded(true)
      setFeedback('Wallet cargada correctamente.')
    } catch (error) {
      setFeedback(toErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGenerateWallet(): Promise<void> {
    try {
      const generated = await sendRPCToBackground<string>('wallet_generateMnemonic')
      setMnemonic(generated)
      setFeedback('Mnemonic generado. Revísalo antes de cargar la wallet.')
    } catch (error) {
      setFeedback(toErrorMessage(error))
    }
  }

  async function handleSelectAccount(index: number): Promise<void> {
    try {
      await sendRPCToBackground('wallet_selectAccount', [index])
      setCurrentAccountIndex(index)
      setFeedback(`Cuenta activa: ${shortenAddress(accounts[index])}`)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    }
  }

  async function handleSelectNetwork(nextChainId: string): Promise<void> {
    try {
      await sendRPCToBackground('wallet_switchEthereumChain', [{ chainId: nextChainId }])
      setChainId(nextChainId)
      setFeedback(`Red cambiada a ${nextChainId}.`)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    }
  }

  async function handleAddNetwork(): Promise<void> {
    try {
      await sendRPCToBackground('wallet_addEthereumChain', [networkForm])
      setNetworkForm({
        chainId: '',
        chainName: '',
        rpcUrl: '',
        currencySymbol: 'ETH',
        blockExplorerUrl: '',
      })
      setFeedback('Nueva red agregada.')
      await loadState(false)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    }
  }

  async function handleTransfer(): Promise<void> {
    try {
      if (!transferForm.to || !transferForm.amount) {
        throw new Error('Completa destino y monto.')
      }

      setIsSubmitting(true)
      const txHash = await sendRPCToBackground<string>('eth_sendTransaction', [
        {
          from: currentAccount,
          to: transferForm.to.trim(),
          value: ethers.toBeHex(ethers.parseEther(transferForm.amount)),
          data: '0x',
        },
      ])

      setTransferForm(initialTransfer)
      setFeedback(`Transferencia enviada: ${txHash}`)
      await updateBalance()
    } catch (error) {
      setFeedback(toErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleReset(): Promise<void> {
    try {
      await sendRPCToBackground('wallet_reset')
      setMnemonic('')
      setAccounts([])
      setCurrentAccountIndex(0)
      setBalance('0.0000 ETH')
      setChainId(DEFAULT_CHAIN_ID)
      setIsWalletLoaded(false)
      setFeedback('Wallet reiniciada. Los logs se conservaron.')
      await loadState(false)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    }
  }

  if (isLoading) {
    return (
      <main className="shell">
        <section className="card hero">
          <h1>JVera Wallet</h1>
          <p>Cargando estado de la wallet...</p>
        </section>
      </main>
    )
  }

  return (
    <main className="shell">
      <section className="card hero">
        <div className="hero-top">
          <div className="hero-copy">
            <span className="eyebrow">Developer wallet</span>
            <h1>JVera Wallet</h1>
            <p>Extensión Ethereum MV3 con background signing, approvals separados y provider EIP-1193.</p>
          </div>
          <div className="hero-pills">
            <span className="pill">{currentNetwork?.chainName ?? 'Sin red'}</span>
            <span className="pill subtle">{isWalletLoaded ? 'Wallet activa' : 'Setup pendiente'}</span>
          </div>
        </div>
      </section>

      {!isWalletLoaded ? (
        <section className="card section stack">
          <div className="section-heading">
            <div>
              <h2>Importar o generar wallet</h2>
              <p className="section-copy">
                Usa una frase BIP-39 de 12 palabras. Para desarrollo, el mnemonic de Hardhat ya coincide con las
                cuentas prefinanciadas del nodo local.
              </p>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="mnemonic-input">
              Frase de recuperación (12 palabras)
            </label>
            <textarea
              id="mnemonic-input"
              className="textarea mono"
              value={mnemonic}
              onChange={(event) => setMnemonic(event.target.value)}
              placeholder="Ingresa o genera una frase BIP-39"
            />
          </div>

          <div className="hint">
            <div className="small muted">Acceso rápido</div>
            <div className="hint-copy">
              Carga las cuentas de Hardhat con un clic y evita escribir la frase completa durante las pruebas.
            </div>
            <button className="button secondary" onClick={() => setMnemonic(DEFAULT_MNEMONIC)} type="button">
              Usar mnemonic de Hardhat
            </button>
          </div>

          <div className="grid two">
            <button className="button secondary" onClick={handleGenerateWallet} type="button">
              Generar mnemonic
            </button>
            <button className="button" disabled={isSubmitting} onClick={handleLoadWallet} type="button">
              Cargar wallet
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="card section wallet-overview">
            <div className="wallet-header">
              <div>
                <div className="eyebrow">Active wallet</div>
                <h2>Resumen</h2>
                <p className="section-copy">Tu cuenta activa, red y balance en una sola vista.</p>
              </div>
              <div className="balance-orb">
                <div className="balance-label">Balance</div>
                <div className="balance-value">{balance}</div>
              </div>
            </div>

            <div className="wallet-focus">
              <div className="wallet-address-card">
                <div className="small muted">Cuenta activa</div>
                <div className="address-line mono">{currentAccount || 'Sin cuenta'}</div>
                <div className="address-meta">
                  <span className="pill success">Cuenta {currentAccountIndex}</span>
                  <span className="pill subtle mono">{shortenAddress(currentAccount)}</span>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <span className="stat-label">Red</span>
                  <strong>{currentNetwork?.chainName ?? 'Sin red'}</strong>
                  <span className="small muted mono">{chainId}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Chain</span>
                  <strong>{hexToDecimal(chainId)}</strong>
                  <span className="small muted">ID decimal</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Cuentas</span>
                  <strong>{accounts.length}</strong>
                  <span className="small muted">Derivadas desde el mnemonic</span>
                </div>
              </div>
            </div>
          </section>

          <section className="card section stack">
            <div className="section-heading">
              <div>
                <h2>Cuentas</h2>
                <p className="section-copy">Cambia la cuenta activa que comparten el popup y las dApps conectadas.</p>
              </div>
            </div>

            <div className="account-grid">
              {accounts.map((account, index) => (
                <button
                  key={account}
                  className={`account-card ${index === currentAccountIndex ? 'active' : ''}`}
                  onClick={() => {
                    void handleSelectAccount(index)
                  }}
                  type="button"
                >
                  <div className="account-topline">
                    <strong>Cuenta {index}</strong>
                    <span className={`account-status ${index === currentAccountIndex ? 'active' : ''}`}>
                      {index === currentAccountIndex ? 'Activa' : 'Disponible'}
                    </span>
                  </div>
                  <div className="account-address mono">{shortenAddress(account)}</div>
                  <div className="small muted mono">{account}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="card section stack">
            <div className="section-heading">
              <div>
                <h2>Red y RPC</h2>
                <p className="section-copy">Cambia la red actual o registra una nueva para pruebas.</p>
              </div>
            </div>

            <div className="network-panel">
              <div>
                <label className="label" htmlFor="network-select">
                  Red actual
                </label>
                <select
                  id="network-select"
                  className="select"
                  value={chainId}
                  onChange={(event) => {
                    void handleSelectNetwork(event.target.value)
                  }}
                >
                  {networks.map((network) => (
                    <option key={network.chainId} value={network.chainId}>
                      {network.chainName} ({network.chainId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid two">
                <input
                  className="input"
                  placeholder="Chain ID (0x...)"
                  value={networkForm.chainId}
                  onChange={(event) => setNetworkForm((current) => ({ ...current, chainId: event.target.value }))}
                />
                <input
                  className="input"
                  placeholder="Nombre de red"
                  value={networkForm.chainName}
                  onChange={(event) => setNetworkForm((current) => ({ ...current, chainName: event.target.value }))}
                />
                <input
                  className="input"
                  placeholder="RPC URL"
                  value={networkForm.rpcUrl}
                  onChange={(event) => setNetworkForm((current) => ({ ...current, rpcUrl: event.target.value }))}
                />
                <input
                  className="input"
                  placeholder="Símbolo"
                  value={networkForm.currencySymbol}
                  onChange={(event) =>
                    setNetworkForm((current) => ({ ...current, currencySymbol: event.target.value }))
                  }
                />
              </div>

              <button className="button secondary" onClick={handleAddNetwork} type="button">
                Agregar red
              </button>
            </div>
          </section>

          <section className="card section stack">
            <div className="section-heading">
              <div>
                <h2>Transferencia</h2>
                <p className="section-copy">Envía ETH desde la cuenta activa a otra dirección de la wallet o externa.</p>
              </div>
              <span className="pill subtle mono">from {shortenAddress(currentAccount)}</span>
            </div>

            <input
              className="input mono"
              placeholder="Dirección destino"
              value={transferForm.to}
              onChange={(event) => setTransferForm((current) => ({ ...current, to: event.target.value }))}
            />
            <div className="grid two">
              <input
                className="input"
                placeholder="Monto en ETH"
                type="number"
                min="0"
                step="0.0001"
                value={transferForm.amount}
                onChange={(event) => setTransferForm((current) => ({ ...current, amount: event.target.value }))}
              />
              <button
                className="button secondary"
                onClick={() =>
                  setTransferForm((current) => ({
                    ...current,
                    to: accounts[(currentAccountIndex + 1) % Math.max(accounts.length, 1)] ?? '',
                  }))
                }
                type="button"
              >
                Sugerir siguiente cuenta
              </button>
            </div>
            <button className="button success" disabled={isSubmitting} onClick={handleTransfer} type="button">
              Transferir
            </button>
          </section>

          <section className="card section stack">
            <div className="section-heading">
              <div>
                <h2>Actividad</h2>
                <p className="section-copy">Historial local de RPC calls, eventos emitidos y respuestas del usuario.</p>
              </div>
              <button className="button danger" onClick={handleReset} type="button">
                Reset Wallet
              </button>
            </div>
            <div className="logs">
              {logs.map((entry) => (
                <div key={entry.id} className={`log-entry ${entry.level}`}>
                  <div className="row small muted">
                    <span>{entry.timestamp}</span>
                    <span>{entry.source}</span>
                  </div>
                  <div>{entry.message}</div>
                  {entry.details ? <div className="small muted mono">{entry.details}</div> : null}
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {feedback ? (
        <section className={`card section banner ${feedbackTone}`}>
          <div>{feedback}</div>
        </section>
      ) : null}
    </main>
  )
}

export default App
