import { useEffect, useState } from 'react'
import { storageGet } from './lib/chrome'
import { hexToDecimal, shortenAddress, toErrorMessage } from './lib/format'
import { STORAGE_KEYS } from './lib/constants'
import type { PendingApprovalRequest } from './lib/types'

function Notification() {
  const [request, setRequest] = useState<PendingApprovalRequest | null>(null)
  const [feedback, setFeedback] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    void loadRequest()
  }, [])

  async function loadRequest(): Promise<void> {
    try {
      const result = await storageGet<Record<string, PendingApprovalRequest | undefined>>(
        STORAGE_KEYS.pendingApproval,
      )
      const pending = result[STORAGE_KEYS.pendingApproval]
      if (!pending) {
        throw new Error('No hay solicitud pendiente.')
      }
      setRequest(pending)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  async function respond(success: boolean): Promise<void> {
    if (!request) return
    await chrome.runtime.sendMessage({
      type: 'SIGN_RESPONSE',
      success,
      approvalId: request.approvalId,
      error: success ? undefined : 'User rejected request.',
    })
    window.close()
  }

  function renderDetails(): string {
    if (!request) return ''

    if (request.method === 'eth_sendTransaction') {
      const tx = request.params[0] as Record<string, string>
      return JSON.stringify(
        {
          from: shortenAddress(request.account),
          to: tx.to,
          value: tx.value,
          chainId: request.chainId,
        },
        null,
        2,
      )
    }

    return JSON.stringify(JSON.parse(String(request.params[1] ?? '{}')), null, 2)
  }

  const tx =
    request?.method === 'eth_sendTransaction' ? (request.params[0] as Record<string, string>) : undefined

  return (
    <main className="shell">
      <section className="card hero">
        <div className="hero-top">
          <div className="hero-copy">
            <span className="eyebrow">JVera approval</span>
            <h2>{request?.method === 'eth_sendTransaction' ? 'Confirmar transacción' : 'Firmar EIP-712'}</h2>
            <p>Esta ventana solo aprueba o rechaza. La firma real se hace en el background.</p>
          </div>
          <span className={`pill ${request?.method === 'eth_sendTransaction' ? 'warning' : 'success'}`}>
            {request?.method === 'eth_sendTransaction' ? 'TX' : 'SIGN'}
          </span>
        </div>
      </section>

      <section className="card section stack">
        {isLoading ? <div>Cargando solicitud...</div> : null}
        {request ? (
          <>
            <div className="approval-summary">
              <div className="stat-card">
                <span className="stat-label">Origen</span>
                <strong className="mono origin-line">{request.origin}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Cuenta</span>
                <strong className="mono">{shortenAddress(request.account)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Chain</span>
                <strong>{hexToDecimal(request.chainId)}</strong>
                <span className="small muted mono">{request.chainId}</span>
              </div>
            </div>

            {tx ? (
              <div className="approval-callout">
                <div>
                  <div className="small muted">Enviar a</div>
                  <strong className="mono">{shortenAddress(tx.to ?? '')}</strong>
                </div>
                <div>
                  <div className="small muted">Valor</div>
                  <strong className="mono">{tx.value ?? '0x0'}</strong>
                </div>
              </div>
            ) : null}

            <div className="details-box mono">
              <pre>{renderDetails()}</pre>
            </div>
            <div className="grid two">
              <button className="button danger" onClick={() => void respond(false)} type="button">
                Rechazar
              </button>
              <button className="button success" onClick={() => void respond(true)} type="button">
                Aprobar
              </button>
            </div>
          </>
        ) : null}
        {feedback ? <div className="banner danger">{feedback}</div> : null}
      </section>
    </main>
  )
}

export default Notification
