import { ethers } from 'ethers'

export function shortenAddress(value: string, start = 6, end = 4): string {
  if (!value) return ''
  if (value.length <= start + end) return value
  return `${value.slice(0, start)}...${value.slice(-end)}`
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'Unknown error'
}

export function formatBalance(balanceWei: bigint, decimals = 4): string {
  const value = Number(ethers.formatEther(balanceWei))
  return `${value.toFixed(decimals)} ETH`
}

export function hexToDecimal(chainId: string): number {
  return Number.parseInt(chainId, 16)
}
