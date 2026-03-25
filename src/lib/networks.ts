import { DEFAULT_CHAIN_ID, NETWORK_PRESETS } from './constants'
import type { NetworkConfig } from './types'

export function getDefaultNetworks(): NetworkConfig[] {
  return NETWORK_PRESETS.map((network) => ({ ...network }))
}

export function getNetworkByChainId(networks: NetworkConfig[], chainId: string): NetworkConfig {
  return (
    networks.find((network) => network.chainId.toLowerCase() === chainId.toLowerCase()) ??
    networks[0] ?? {
      chainId: DEFAULT_CHAIN_ID,
      chainName: 'Unknown Network',
      rpcUrl: 'http://localhost:8545',
      currencySymbol: 'ETH',
    }
  )
}
