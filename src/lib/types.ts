export type LogLevel = 'info' | 'success' | 'warning' | 'error'

export interface LogEntry {
  id: string
  timestamp: string
  level: LogLevel
  source: 'popup' | 'background' | 'provider' | 'connect' | 'notification'
  message: string
  details?: string
}

export interface NetworkConfig {
  chainId: string
  chainName: string
  rpcUrl: string
  currencySymbol: string
  blockExplorerUrl?: string
}

export interface WalletState {
  mnemonic: string
  accounts: string[]
  currentAccountIndex: number
  chainId: string
  logs: LogEntry[]
  networks: NetworkConfig[]
  connections: Record<string, string>
}

export interface WalletSnapshot {
  accounts: string[]
  currentAccountIndex: number
  chainId: string
  hasMnemonic: boolean
  logs: LogEntry[]
  networks: NetworkConfig[]
}

export interface PendingApprovalRequest {
  approvalId: number
  method: 'eth_sendTransaction' | 'eth_signTypedData_v4'
  params: unknown[]
  chainId: string
  origin: string
  account: string
  createdAt: string
}

export interface PendingConnectionRequest {
  requestId: number
  origin: string
  accounts: string[]
  currentAccountIndex: number
  chainId: string
  createdAt: string
}

export interface RpcMessage {
  type: 'CODECRYPTO_RPC'
  method: string
  params?: unknown[]
}

export interface RpcResponse<T = unknown> {
  result?: T
  error?: string
}

export interface SignResponseMessage {
  type: 'SIGN_RESPONSE'
  success: boolean
  approvalId: number
  error?: string
}

export interface ConnectResponseMessage {
  type: 'CONNECT_RESPONSE'
  success: boolean
  requestId: number
  account?: string
  accountIndex?: number
  error?: string
}
