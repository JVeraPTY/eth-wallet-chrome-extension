;(function initCodeCryptoProvider() {
  type ProviderEventMap = Record<string, Array<(payload: unknown) => void>>

  const eventListeners: ProviderEventMap = {}
  const pendingRequests = new Map<
    number,
    {
      resolve: (value: unknown) => void
      reject: (error: Error) => void
      timeoutId: number
    }
  >()

  let requestIdCounter = 0

  const provider = {
    isCodeCrypto: true,
    isMetaMask: false,
    async request({ method, params }: { method: string; params?: unknown[] }) {
      const id = ++requestIdCounter

      window.postMessage(
        {
          source: 'codecrypto-page',
          target: 'codecrypto-extension',
          type: 'CODECRYPTO_REQUEST',
          id,
          method,
          params: params ?? [],
        },
        '*',
      )

      return new Promise((resolve, reject) => {
        const timeoutId = window.setTimeout(() => {
          pendingRequests.delete(id)
          reject(new Error(`Request timeout for ${method}`))
        }, 30000)

        pendingRequests.set(id, { resolve, reject, timeoutId })
      })
    },
    on(eventName: string, callback: (payload: unknown) => void) {
      if (!eventListeners[eventName]) {
        eventListeners[eventName] = []
      }
      eventListeners[eventName].push(callback)
    },
    removeListener(eventName: string, callback: (payload: unknown) => void) {
      eventListeners[eventName] = (eventListeners[eventName] ?? []).filter(
        (listener) => listener !== callback,
      )
    },
  }

  Object.defineProperty(window, 'codecrypto', {
    value: provider,
    configurable: false,
    writable: false,
  })

  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    if (event.data?.target !== 'codecrypto-page') return

    if (event.data.type === 'CODECRYPTO_RESPONSE') {
      const pending = pendingRequests.get(event.data.id)
      if (!pending) return

      window.clearTimeout(pending.timeoutId)
      pendingRequests.delete(event.data.id)

      if (event.data.error) {
        pending.reject(new Error(String(event.data.error)))
        return
      }

      pending.resolve(event.data.result)
      return
    }

    if (event.data.type === 'CODECRYPTO_EVENT') {
      const listeners = eventListeners[event.data.eventName] ?? []
      for (const listener of listeners) {
        listener(event.data.data)
      }
    }
  })

  const announceProvider = () => {
    window.dispatchEvent(
      new CustomEvent('eip6963:announceProvider', {
        detail: {
          info: {
            uuid: 'codecrypto-wallet-provider',
            name: 'JVera Wallet',
            icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"%3E%3Crect width="128" height="128" rx="28" fill="%230F172A"/%3E%3Cpath d="M64 18L95 64L64 110L33 64L64 18Z" fill="%2341B883"/%3E%3C/svg%3E',
            rdns: 'io.codecrypto.wallet',
          },
          provider,
        },
      }),
    )
  }

  window.addEventListener('eip6963:requestProvider', announceProvider)
  announceProvider()
})()
