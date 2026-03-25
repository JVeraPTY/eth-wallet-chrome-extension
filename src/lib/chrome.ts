import type { RpcResponse } from './types'

export async function storageGet<T>(
  keys: string | string[] | Record<string, unknown> | null,
): Promise<T> {
  return chrome.storage.local.get(keys as never) as Promise<T>
}

export async function storageSet(items: Record<string, unknown>): Promise<void> {
  await chrome.storage.local.set(items)
}

export async function storageRemove(keys: string | string[]): Promise<void> {
  await chrome.storage.local.remove(keys)
}

export async function storageClear(): Promise<void> {
  await chrome.storage.local.clear()
}

export async function sendRuntimeMessage<T>(message: unknown): Promise<T> {
  const response = (await chrome.runtime.sendMessage(message)) as RpcResponse<T> | T

  if (
    typeof response === 'object' &&
    response !== null &&
    ('error' in response || 'result' in response)
  ) {
    const typedResponse = response as RpcResponse<T>
    if (typedResponse.error) {
      throw new Error(typedResponse.error)
    }
    return typedResponse.result as T
  }

  return response as T
}
