import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Product, PublicOrder, PublicOrderItem } from '../api/types'
import Header from '../components/layout/Header'
import GoogleSignInButton from '../components/account/GoogleSignInButton'
import { useCustomerAuth } from '../hooks/useCustomerAuth'
import { useLiveProducts } from '../hooks/useLiveProducts'
import { useToast } from '../hooks/useToast'
import { variantStock } from '../utils/stock'
import { BackIcon, CheckIcon, CloseIcon, CopyIcon, MinusIcon, PlusIcon, TrashIcon, WhatsappIcon } from '../components/icons'
import { formatPrice } from '../utils/currency'

// What actually shows here is the fulfillment stage (missing → pending →
// packaging → delivered), not the plain status's pending/confirmed —
// that's internal bookkeeping, "¿ya empaquetamos?/¿ya se entregó?" is what
// the customer actually wants to know. Cancelled overrides it outright,
// since a cancelled order's fulfillmentStatus is just whatever it was
// frozen at and means nothing anymore.
type DisplayStage = 'missing' | 'pending' | 'packaging' | 'delivered' | 'cancelled'

function displayStage(order: PublicOrder): DisplayStage {
  if (order.status === 'cancelled') return 'cancelled'
  return order.fulfillmentStatus ?? 'missing'
}

const STAGE_LABELS: Record<DisplayStage, string> = {
  missing: 'Pago faltante',
  pending: 'Pedido pendiente',
  packaging: 'Empaquetando',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

const STAGE_HINTS: Record<DisplayStage, string> = {
  missing: 'Ya llegó tu pedido — en cuanto confirmemos tu pago por WhatsApp, verás el cambio aquí.',
  pending: '¡Recibimos tu pago! Tu pedido está confirmado y pronto empezaremos a empacarlo.',
  packaging: 'Estamos empacando tu pedido.',
  delivered: '¡Tu pedido fue entregado! Gracias por tu compra.',
  cancelled: 'Este pedido fue cancelado.',
}

// A cancelled order with a reason attached (see cancelOrder/Orders.tsx's
// "Cancelar pedido (sin stock)") shows that instead of the generic label/
// hint above — most commonly confirmOrder's own "Stock insuficiente —
// pide X, hay Y" message passed straight through, naming exactly which
// item(s) ran out, not just "fue cancelado" with no explanation.
function stageLabel(order: PublicOrder): string {
  if (order.status === 'cancelled' && order.cancelReason?.toLowerCase().includes('stock')) {
    return 'Sin stock disponible'
  }
  return STAGE_LABELS[displayStage(order)]
}

function stageHint(order: PublicOrder): string {
  if (order.status === 'cancelled' && order.cancelReason) return order.cancelReason
  return STAGE_HINTS[displayStage(order)]
}

// null = can't tell (no productId/size/colorName on this line, or the
// product list hasn't loaded yet) — never flagged as a problem in that
// case, same "don't guess" rule Cart.tsx's own stock checks already follow.
function liveStockFor(products: Product[], item: PublicOrderItem): number | null {
  if (item.productId == null || !item.size || !item.colorName) return null
  return variantStock(products, item.productId, item.size, item.colorName)
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  } catch {
    return iso
  }
}

export default function OrderStatus() {
  const { token } = useParams<{ token: string }>()
  const { customer } = useCustomerAuth()
  const { showToast } = useToast()
  const [order, setOrder] = useState<PublicOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [copied, setCopied] = useState(false)
  const [viewerImage, setViewerImage] = useState<string | null>(null)
  const liveProducts = useLiveProducts()
  // Self-service editor (quitar/ajustar cantidad — ver el plan) — a local
  // draft, only ever sent to updateMyOrderItems as one whole replacement
  // when "Guardar cambios del pedido" is pressed, same all-at-once pattern
  // the admin's own edit screen already uses (never one API call per
  // click). Only reachable at all while order.status === 'pending'.
  const [editingOrder, setEditingOrder] = useState(false)
  const [draftItems, setDraftItems] = useState<PublicOrderItem[]>([])
  const [savingDraft, setSavingDraft] = useState(false)
  const [draftError, setDraftError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let ignore = false
    api
      .getOrderByToken(token)
      .then((data) => {
        if (ignore) return
        setOrder(data)
        setLoading(false)
      })
      .catch(() => {
        if (ignore) return
        setNotFound(true)
        setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [token])

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard permission denied or unavailable — the URL is still
      // right there in the address bar to copy by hand.
    }
  }

  function buildContactUrl() {
    const phone = import.meta.env.VITE_WHATSAPP_NUMBER
    const text = encodeURIComponent(`Hola! Tengo una pregunta sobre mi pedido #${order?.id}.`)
    return `https://wa.me/${phone}?text=${text}`
  }

  // Attaches this order to the account that just logged in — only works
  // while it's still unowned (see the backend's claimOrder); already being
  // logged in when the order was first sent already attaches it
  // automatically, so this is specifically for a guest order found later.
  async function handleClaimed() {
    if (!token) return
    try {
      const updated = await api.claimOrder(token)
      setOrder(updated)
      showToast('Pedido guardado en tu cuenta')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar el pedido en tu cuenta')
    }
  }

  function startEditingOrder() {
    if (!order) return
    setDraftItems(order.items)
    setDraftError(null)
    setEditingOrder(true)
  }

  function cancelEditingOrder() {
    setEditingOrder(false)
    setDraftError(null)
  }

  function removeDraftItem(idx: number) {
    setDraftItems((items) => items.filter((_, i) => i !== idx))
  }

  function updateDraftQuantity(idx: number, quantity: number) {
    setDraftItems((items) => items.map((item, i) => (i === idx ? { ...item, quantity } : item)))
  }

  async function handleSaveOrderEdit() {
    if (!token) return
    if (draftItems.length === 0) {
      setDraftError('Un pedido necesita al menos una prenda — si ya no quieres ninguna, cancélalo por WhatsApp.')
      return
    }
    setSavingDraft(true)
    setDraftError(null)
    try {
      const updated = await api.updateMyOrderItems(
        token,
        draftItems.map((item) => ({
          productId: item.productId,
          productName: item.name,
          size: item.size,
          colorName: item.colorName,
          mainImageUrl: item.image,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          discountAmount: item.discountAmount,
          isGift: item.isGift,
          isPreorder: item.isPreorder,
        }))
      )
      setOrder(updated)
      setEditingOrder(false)
      showToast('Cambios guardados')
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios')
    } finally {
      setSavingDraft(false)
    }
  }

  return (
    <div className="page page--order-status">
      <Header variant="home" />
      <div className="catalog-content">
        <div className="page-title-row">
          <Link to="/" className="icon-btn page-title-row__back" aria-label="Volver al catálogo">
            <BackIcon />
          </Link>
          <h1>{order ? `Pedido #${order.id}` : 'Tu pedido'}</h1>
        </div>

        {loading && <p className="state-msg">Cargando tu pedido…</p>}

        {notFound && !loading && (
          <div className="empty-state">
            <p>No encontramos este pedido — revisa que el link esté completo.</p>
            <Link to="/" className="btn btn--primary">
              Ir al catálogo
            </Link>
          </div>
        )}

        {order && !loading && (
          <div className="order-status">
            <div className={`order-status__banner order-status__banner--${displayStage(order)}`}>
              <span className="order-status__badge">{stageLabel(order)}</span>
              <p>{stageHint(order)}</p>
              {order.status === 'cancelled' && order.cancelReason?.toLowerCase().includes('stock') && (
                <Link to="/" className="btn btn--accent btn--sm">
                  Buscar un reemplazo en el catálogo
                </Link>
              )}
              {order.status === 'pending' &&
                !editingOrder &&
                order.items.some((item) => {
                  const live = liveStockFor(liveProducts, item)
                  return live != null && live < item.quantity
                }) && (
                  <>
                    <p>Una o más prendas de tu pedido ya no tienen suficiente stock.</p>
                    <button type="button" className="btn btn--accent btn--sm" onClick={startEditingOrder}>
                      Editar pedido
                    </button>
                  </>
                )}
            </div>

            {!customer && (
              <div className="order-status__login">
                <p>Inicia sesión con Google para guardar este pedido en tu cuenta y verlo cuando quieras en Mis pedidos:</p>
                <GoogleSignInButton onSuccess={handleClaimed} />
              </div>
            )}

            <button type="button" className="btn btn--ghost btn--block" onClick={handleCopyLink}>
              {copied ? (
                <>
                  <CheckIcon /> Link copiado
                </>
              ) : (
                <>
                  <CopyIcon /> Copiar link de este pedido
                </>
              )}
            </button>

            {!editingOrder && (
              <>
                <ul className="order-status__items">
                  {order.items.map((item, i) => (
                    <li key={i} className="order-status__item">
                      {item.image ? (
                        <button
                          type="button"
                          className="order-status__item-thumb-btn"
                          onClick={() => setViewerImage(item.image)}
                          aria-label="Ver imagen en grande"
                        >
                          <img src={item.image} alt="" />
                        </button>
                      ) : (
                        <div className="order-status__item-placeholder" />
                      )}
                      <div className="order-status__item-info">
                        <span className="order-status__item-name">{item.name}</span>
                        <span className="order-status__item-meta">
                          {item.size && `Talla ${item.size}`}
                          {item.size && item.colorName && ' · '}
                          {item.colorName}
                          {item.isGift && <span className="tag-wholesale">Regalo</span>}
                          {item.isPreorder && <span className="badge badge--outofstock">Aviso de disponibilidad</span>}
                        </span>
                      </div>
                      <div className="order-status__item-price">
                        <span>x{item.quantity}</span>
                        <strong>{formatPrice(Math.max(0, item.unitPrice - item.discountAmount) * item.quantity)}</strong>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="order-status__total">
                  <span>Total</span>
                  <strong>{formatPrice(order.total)}</strong>
                </div>
                <p className="order-status__date">Pedido el {formatDate(order.createdAt)}</p>

                {order.status === 'pending' && (
                  <button type="button" className="btn btn--ghost btn--block" onClick={startEditingOrder}>
                    Editar pedido
                  </button>
                )}

                <a href={buildContactUrl()} target="_blank" rel="noopener noreferrer" className="btn btn--whatsapp btn--block">
                  <WhatsappIcon /> PREGUNTAR POR WHATSAPP
                </a>
              </>
            )}

            {editingOrder && (
              <div className="order-status__edit">
                <ul className="order-status__items">
                  {draftItems.map((item, i) => {
                    const live = liveStockFor(liveProducts, item)
                    const short = live != null && live < item.quantity
                    const max = live != null ? Math.max(0, live) : undefined
                    return (
                      <li key={i} className="order-status__item">
                        {item.image ? (
                          <img src={item.image} alt="" />
                        ) : (
                          <div className="order-status__item-placeholder" />
                        )}
                        <div className="order-status__item-info">
                          <span className="order-status__item-name">{item.name}</span>
                          <span className="order-status__item-meta">
                            {item.size && `Talla ${item.size}`}
                            {item.size && item.colorName && ' · '}
                            {item.colorName}
                          </span>
                          {short && (
                            <span className="badge badge--outofstock">
                              {live === 0 ? 'Sin stock' : `Solo quedan ${live}`}
                            </span>
                          )}
                        </div>
                        <div className="order-status__item-actions">
                          <div className="qty-stepper">
                            <button
                              type="button"
                              onClick={() => updateDraftQuantity(i, Math.max(1, item.quantity - 1))}
                              aria-label="Restar"
                            >
                              <MinusIcon />
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              className={max != null && item.quantity >= max ? 'qty-stepper__btn--disabled' : ''}
                              onClick={() => {
                                if (max != null && item.quantity >= max) return
                                updateDraftQuantity(i, item.quantity + 1)
                              }}
                              aria-label="Sumar"
                            >
                              <PlusIcon />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="icon-btn icon-btn--ghost"
                            onClick={() => removeDraftItem(i)}
                            aria-label="Quitar"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                {draftError && <p className="form-error">{draftError}</p>}

                <div className="order-status__edit-actions">
                  <button type="button" className="btn btn--ghost" onClick={cancelEditingOrder} disabled={savingDraft}>
                    Cancelar
                  </button>
                  <button type="button" className="btn btn--accent btn--block" onClick={handleSaveOrderEdit} disabled={savingDraft}>
                    {savingDraft ? 'Guardando…' : 'Guardar cambios del pedido'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {viewerImage && (
        <div className="order-status__viewer-overlay" onClick={() => setViewerImage(null)}>
          <button
            type="button"
            className="icon-btn order-status__viewer-close"
            onClick={() => setViewerImage(null)}
            aria-label="Cerrar"
          >
            <CloseIcon />
          </button>
          <img src={viewerImage} alt="" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  )
}
