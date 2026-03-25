(function main() {
  injectScript()

  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    if (event.data?.target !== 'codecrypto-extension' || event.data?.type !== 'CODECRYPTO_REQUEST') return

    void chrome.runtime
      .sendMessage({
        type: 'CODECRYPTO_RPC',
        method: event.data.method,
        params: event.data.params,
      })
      .then((response) => {
        window.postMessage(
          {
            source: 'codecrypto-extension',
            target: 'codecrypto-page',
            type: 'CODECRYPTO_RESPONSE',
            id: event.data.id,
            result: response?.result,
            error: response?.error,
          },
          '*',
        )
      })
      .catch((error: unknown) => {
        window.postMessage(
          {
            source: 'codecrypto-extension',
            target: 'codecrypto-page',
            type: 'CODECRYPTO_RESPONSE',
            id: event.data.id,
            error: error instanceof Error ? error.message : String(error),
          },
          '*',
        )
      })
  })

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== 'CODECRYPTO_EVENT') return

    window.postMessage(
      {
        source: 'codecrypto-extension',
        target: 'codecrypto-page',
        type: 'CODECRYPTO_EVENT',
        eventName: message.eventName,
        data: message.data,
      },
      '*',
    )
  })
})()

function injectScript(): void {
  const script = document.createElement('script')
  script.src = chrome.runtime.getURL('inject.js')
  script.async = false
  ;(document.documentElement || document.head).appendChild(script)
  script.onload = () => script.remove()
}
