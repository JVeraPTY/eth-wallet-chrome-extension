import { sendRuntimeMessage } from './chrome'

export async function sendRPCToBackground<T>(method: string, params: unknown[] = []): Promise<T> {
  return sendRuntimeMessage<T>({
    type: 'CODECRYPTO_RPC',
    method,
    params,
  })
}
