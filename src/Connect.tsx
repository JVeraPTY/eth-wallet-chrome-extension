import { useEffect, useState } from 'react'
import { storageGet } from './lib/chrome'
import { sendRPCToBackground } from './lib/provider'
import { formatBalance, shortenAddress, toErrorMessage } from './lib/format'
import { STORAGE_KEYS } from './lib/constants'
import type { PendingConnectionRequest } from './lib/types'

interface AccountWithBalance {
  address: string
  balance: string
}

function Connect() {
  const [request, setRequest] = useState<PendingConnectionRequest | null>(null)
  const [accounts, setAccounts] = useState<AccountWithBalance[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    void loadRequest()
  }, [])

  async function loadRequest(): Promise<void> {
    try {
      const result = await storageGet<Record<string, PendingConnectionRequest | undefined>>(
        STORAGE_KEYS.pendingConnection,
      )
      const pending = result[STORAGE_KEYS.pendingConnection]
      if (!pending) {
        throw new Error('No hay solicitud de conexión pendiente.')
      }

      setRequest(pending)
      setSelectedIndex(pending.currentAccountIndex)

      const nextAccounts = await Promise.all(
        pending.accounts.map(async (address) => {
          const balanceHex = await sendRPCToBackground<string>('eth_getBalance', [address, 'latest'])
          return {
            address,
            balance: formatBalance(BigInt(balanceHex)),
          }
        }),
      )

      setAccounts(nextAccounts)
    } catch (error) {
      setFeedback(toErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  async function handleConnect(): Promise<void> {
    if (!request) return
    await chrome.runtime.sendMessage({
      type: 'CONNECT_RESPONSE',
      success: true,
      requestId: request.requestId,
      account: accounts[selectedIndex]?.address,
      accountIndex: selectedIndex,
    })
    window.close()
  }

  async function handleCancel(): Promise<void> {
    if (!request) return
    await chrome.runtime.sendMessage({
      type: 'CONNECT_RESPONSE',
      success: false,
      requestId: request.requestId,
      error: 'User rejected connection request.',
    })
    window.close()
  }

  return (
    <main className="shell">
      <section className="card hero">
        <div className="hero-top">
          <div className="hero-copy">
            <span className="eyebrow">Connection request</span>
            <h1>Connect JVera Wallet</h1>
            <p>Selecciona la cuenta que quieres compartir con esta dApp.</p>
          </div>
          <span className="pill subtle">Solo una cuenta por conexión</span>
        </div>
      </section>

      <section className="card section stack">
        {isLoading ? <div>Cargando solicitud...</div> : null}
        {request ? (
          <>
            <div className="details-box">
              <div className="small muted">Origen</div>
              <div className="mono origin-line">{request.origin}</div>
              <div className="small muted">La cuenta seleccionada quedará conectada para este sitio.</div>
            </div>

            <div className="account-list">
              {accounts.map((account, index) => (
                <button
                  key={account.address}
                  className={`radio-card ${index === selectedIndex ? 'selected' : ''}`}
                  onClick={() => setSelectedIndex(index)}
                  type="button"
                >
                  <div className="account-topline">
                    <strong>Cuenta {index}</strong>
                    <span className={`account-status ${index === selectedIndex ? 'active' : ''}`}>
                      {index === selectedIndex ? 'Seleccionada' : 'Disponible'}
                    </span>
                  </div>
                  <div className="account-address mono">{shortenAddress(account.address)}</div>
                  <div className="small muted mono">{account.address}</div>
                  <div className="small muted">{account.balance}</div>
                </button>
              ))}
            </div>

            <div className="details-box">
              <div className="small muted">Cuenta elegida</div>
              <div className="mono">{accounts[selectedIndex]?.address}</div>
              <div className="small muted">{accounts[selectedIndex]?.balance}</div>
            </div>

            <div className="grid two">
              <button className="button secondary" onClick={() => void handleCancel()} type="button">
                Cancelar
              </button>
              <button className="button" onClick={() => void handleConnect()} type="button">
                Conectar
              </button>
            </div>
          </>
        ) : null}
        {feedback ? <div className="banner danger">{feedback}</div> : null}
      </section>
    </main>
  )
}

export default Connect
