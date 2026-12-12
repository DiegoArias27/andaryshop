import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { buildWhatsappContactUrl } from '../../utils/whatsapp'
import { CloseIcon, WhatsappIcon } from '../icons'

const DISMISSED_KEY = 'andary-uncontacted-dismissed'

/** A one-time reminder for whoever's device this is, if the backend's own
 * IP-based check (see getMyUncontactedOrder) finds a pending order of theirs
 * that never got its WhatsApp message — nudges them to reach out instead of
 * only ever reacting the next time they try to place ANOTHER order (see
 * createOrder's ghost_orders_blocked). Dismissing only hides THIS order's
 * reminder for the rest of the browser session (sessionStorage, not
 * localStorage) — a different stale order still gets its own fresh nudge
 * later. Shown above everything else in Layout, in normal flow (not fixed)
 * so it just scrolls away rather than fighting Header's own sticky z-index. */
export default function UncontactedOrderBanner() {
  const [orderId, setOrderId] = useState<number | null>(null)

  useEffect(() => {
    api
      .getMyUncontactedOrder()
      .then((result) => {
        if (!result) return
        if (sessionStorage.getItem(DISMISSED_KEY) === String(result.id)) return
        setOrderId(result.id)
      })
      .catch(() => {})
  }, [])

  if (orderId == null) return null

  function dismiss() {
    sessionStorage.setItem(DISMISSED_KEY, String(orderId))
    setOrderId(null)
  }

  return (
    <div className="uncontacted-banner">
      <p>
        Tienes un pedido pendiente (<strong>#{orderId}</strong>) que no hemos podido procesar porque no nos llegó tu
        mensaje de WhatsApp. ¿Nos contactas para continuar?
      </p>
      <div className="uncontacted-banner__actions">
        <a
          href={buildWhatsappContactUrl(orderId)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn--whatsapp btn--sm"
          onClick={dismiss}
        >
          <WhatsappIcon /> Contactar
        </a>
        <button type="button" className="icon-btn" onClick={dismiss} aria-label="Cerrar">
          <CloseIcon />
        </button>
      </div>
    </div>
  )
}
