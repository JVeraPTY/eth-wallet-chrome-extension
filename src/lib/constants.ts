export const DEFAULT_MNEMONIC = 'test test test test test test test test test test test junk'
export const DEFAULT_CHAIN_ID = '0x7a69'
export const MAX_LOGS = 250
export const DEFAULT_ACCOUNT_COUNT = 5

export const STORAGE_KEYS = {
  mnemonic: 'codecrypto_mnemonic',
  accounts: 'codecrypto_accounts',
  currentAccount: 'codecrypto_current_account',
  chainId: 'codecrypto_chain_id',
  logs: 'codecrypto_logs',
  pendingApproval: 'codecrypto_pending_request',
  pendingConnection: 'codecrypto_connect_request',
  connections: 'codecrypto_connections',
  networks: 'codecrypto_networks',
} as const

export const NETWORK_PRESETS = [
  {
    chainId: '0x7a69',
    chainName: 'Hardhat Local',
    rpcUrl: 'http://localhost:8545',
    currencySymbol: 'ETH',
    blockExplorerUrl: '',
  },
  {
    chainId: '0xaa36a7',
    chainName: 'Sepolia',
    rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
    currencySymbol: 'ETH',
    blockExplorerUrl: 'https://sepolia.etherscan.io',
  },
] as const
