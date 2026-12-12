import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Collection, PublicOrder, PublicOrderItem, WholesaleTier } from '../api/types'
import type { CartItem } from '../context/cart-context'
import Header from '../components/layout/Header'
import GoogleSignInButton, { GOOGLE_JUST_LOGGED_IN_KEY } from '../components/account/GoogleSignInButton'
import { useCustomerAuth } from '../hooks/useCustomerAuth'
import { useLiveProducts } from '../hooks/useLiveProducts'
import { useOrderEdit } from '../hooks/useOrderEdit'
import { useToast } from '../hooks/useToast'
import { liveStockForOrderItem } from '../utils/stock'
import { BackIcon, CheckIcon, CloseIcon, CopyIcon, MinusIcon, PlusIcon, TrashIcon, WhatsappIcon } from '../components/icons'
import { formatPrice } from '../utils/currency'
import { getProductDiscountPrice, priceCart } from '../utils/pricing'
import { buildWhatsappContactUrl } from '../utils/whatsapp'

// What actually shows here is the fulfillment stage (missing → pending →
// packaging → delivered), not the plain status's pending/confirmed —
// that's internal bookkeeping, "¿ya empaquetamos?/¿ya se entregó?" is what
// the customer actually wants to know. Cancelled overrides it outright,
// since a cancelled order's fulfillmentStatus is just whatever it was
// frozen at and means nothing anymore.
type DisplayStage = 'missing' | 'pending' | 'packaging' | 'ready' | 'shipped' | 'delivered' | 'cancelled'

function displayStage(order: PublicOrder): DisplayStage {
  if (order.status === 'cancelled') return 'cancelled'
  return order.fulfillmentStatus ?? 'missing'
}

const STAGE_LABELS: Record<DisplayStage, string> = {
  missing: 'Pago faltante',
  pending: 'Pago recibido',
  packaging: 'Empaquetando',
  ready: 'Paquete listo',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

const STAGE_HINTS: Record<DisplayStage, string> = {
  missing: 'Ya llegó tu pedido — en cuanto confirmemos tu pago por WhatsApp, verás el cambio aquí.',
  pending: '¡Recibimos tu pago! Tu pedido está confirmado y pronto empezaremos a empacarlo.',
  packaging: 'Estamos empacando tu pedido.',
  ready: 'Tu pedido ya está listo.',
  shipped: 'Tu pedido ya fue enviado.',
  delivered: '¡Tu pedido fue entregado! Gracias por tu compra.',
  cancelled: 'Este pedido fue cancelado.',
}

// A cancelled order with a reason attached (see cancelOrder/Orders.tsx's
// "Cancelar pedido (sin stock)") shows that instead of the generic label/
// hint above — most commonly confirmOrder's own "Stock insuficiente —
// pide X, hay Y" message passed straight through, naming exactly which
// item(s) ran out, not just "fue cancelado" with no explanation.
// order.uncontacted only ever comes back true for a still-pending order
// (see the backend's publicOrderFields), so this never fights the
// cancelled-with-reason case above.
function stageLabel(order: PublicOrder): string {
  if (order.status === 'cancelled' && order.cancelReason?.toLowerCase().includes('stock')) {
    return 'Sin stock disponible'
  }
  if (order.uncontacted) return 'Sin contacto'
  return STAGE_LABELS[displayStage(order)]
}

function stageHint(order: PublicOrder): string {
  if (order.status === 'cancelled' && order.cancelReason) return order.cancelReason
  if (order.uncontacted) return 'No nos ha llegado tu mensaje de WhatsApp — envíalo para que podamos procesar tu pedido.'
  return STAGE_HINTS[displayStage(order)]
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
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const viewerTrackRef = useRef<HTMLDivElement>(null)
  const pendingViewerScroll = useRef<number | null>(null)
  const liveProducts = useLiveProducts()
  // Only for repricing a surviving line below (see repricedPrices) — loaded
  // once here instead of through useCartPricing since this page has no real
  // cart, just this one order's own items.
  const [wholesaleTiers, setWholesaleTiers] = useState<WholesaleTier[]>([])
  const [pricingCollections, setPricingCollections] = useState<Collection[]>([])
  useEffect(() => {
    api.getWholesaleTiers().then(setWholesaleTiers).catch(() => {})
    api.getCollections().then(setPricingCollections).catch(() => {})
  }, [])
  // Self-service editor (quitar/ajustar cantidad, agregar un reemplazo del
  // catálogo — ver el plan) — the draft lives in OrderEditContext, not
  // local state, so it survives navigating away to the catalog/a product
  // detail page to add a replacement and back. Only reachable at all while
  // order.status === 'pending'.
  const orderEdit = useOrderEdit()
  const editingThisOrder = orderEdit.active && !!order && orderEdit.token === order.token

  // Flattened across every item in the order (not just the one clicked) so
  // the viewer below can swipe from one item's photos straight into the
  // next item's — same color-filtered gallery logic as ProductDetail's own.
  const viewerSlides = useMemo(() => {
    if (!order) return []
    const slides: { itemIndex: number; url: string; label: string }[] = []
    order.items.forEach((item, itemIndex) => {
      const product = item.productId != null ? liveProducts.find((p) => p.id === item.productId) : undefined
      let urls: string[] = []
      if (product) {
        const colorImages = product.images.filter((img) => img.color_name === item.colorName)
        const pool = colorImages.length > 0 ? colorImages : product.images.filter((img) => img.color_name === null)
        urls = pool.map((img) => img.image_url)
      }
      if (urls.length === 0 && item.image) urls = [item.image]
      const label = `${item.name}${item.size ? ` — Talla ${item.size}` : ''}${item.colorName ? `, ${item.colorName}` : ''}`
      for (const url of urls) slides.push({ itemIndex, url, label })
    })
    return slides
  }, [order, liveProducts])

  // Same "no longer has stock" boundary the backend's zeroStockVariantIds
  // uses for this order's own `total` (orders.controller.js) — a confirmed
  // order, or one that already reserved its own stock, never re-prices
  // itself here either.
  const outOfStockIndices = useMemo(() => {
    const result = new Set<number>()
    if (!order) return result
    if (order.status !== 'pending' || (order.fulfillmentStatus ?? 'missing') !== 'missing') return result
    order.items.forEach((item, index) => {
      if (liveStockForOrderItem(liveProducts, item) === 0) result.add(index)
    })
    return result
  }, [order, liveProducts])

  // When part of this order's items have gone out of stock, a surviving
  // line that was only cheap because of a bulk/Mayoreo bracket sized for
  // the ORIGINAL quantity (e.g. 10 playeras) no longer qualifies once only
  // 7 are actually deliverable — same recompute the admin's Orders.tsx
  // does, pooled by category against the current wholesale_tiers/
  // colecciones, using only the survivors' quantity (same engine as the
  // cart/POS, see utils/pricing.ts). Keyed by item index (PublicOrderItem
  // has no id of its own); only set where the recalculated price actually
  // differs from what's stored.
  const repricedPrices = useMemo(() => {
    const result = new Map<number, number>()
    if (!order || outOfStockIndices.size === 0) return result

    const survivors: { index: number; item: PublicOrderItem }[] = []
    order.items.forEach((item, index) => {
      if (item.isGift || item.productId == null || outOfStockIndices.has(index)) return
      survivors.push({ index, item })
    })
    if (survivors.length === 0) return result

    const productById = new Map(liveProducts.map((p) => [p.id, p]))
    const productCategories = new Map<number, number | null>()
    const productDiscounts = new Map<number, number>()
    for (const p of liveProducts) {
      productCategories.set(p.id, p.category_id)
      const discounted = getProductDiscountPrice(p)
      if (discounted !== null) productDiscounts.set(p.id, discounted)
    }

    // priceCart only ever reads productId/price/quantity/isGift off a
    // CartItem — the rest (slug/name/image/size/colorName/colorHex) is
    // display-only data this page already has on hand elsewhere, so it's
    // filled with harmless placeholders here rather than pulling in a
    // whole real cart for a one-off recompute.
    const cartItems: CartItem[] = survivors.map(({ item }) => {
      const retail = productById.get(item.productId!)?.price
      return {
        productId: item.productId!,
        slug: '',
        name: item.name,
        price: retail != null ? parseFloat(retail) : item.unitPrice,
        image: item.image,
        size: item.size ?? '',
        colorName: item.colorName ?? '',
        colorHex: '',
        quantity: item.quantity,
      }
    })
    const { pricedItems } = priceCart(cartItems, wholesaleTiers, pricingCollections, productDiscounts, productCategories)

    survivors.forEach(({ index, item }, i) => {
      const recalculated = pricedItems[i].effectivePrice
      if (Math.abs(recalculated - item.unitPrice) > 0.005) result.set(index, recalculated)
    })
    return result
  }, [order, outOfStockIndices, liveProducts, wholesaleTiers, pricingCollections])

  function itemLinePrice(item: PublicOrderItem, index: number): number {
    if (outOfStockIndices.has(index)) return 0
    const unitPrice = repricedPrices.get(index) ?? item.unitPrice
    return Math.max(0, unitPrice - item.discountAmount) * item.quantity
  }

  // Out-of-stock lines sink to the bottom of the list (stable within each
  // group, so the relative order among what's actually shipping — and
  // among what isn't — stays untouched) instead of interleaving with the
  // ones that'll really be delivered; the dimmed tone (see
  // order-status__item--outofstock) already marks which is which, this
  // just stops them from breaking up the flow of what matters most.
  const displayOrder = useMemo(() => {
    if (!order) return []
    return order.items.map((_, i) => i).sort((a, b) => Number(outOfStockIndices.has(a)) - Number(outOfStockIndices.has(b)))
  }, [order, outOfStockIndices])

  // Patches the backend's own total (already zeroing a truly-out-of-stock
  // line, see orders.controller.js's orderRevenue) with the delta from any
  // repriced survivor — cheaper than re-deriving the whole total client-side
  // (order-level discount, gifts, etc. all stay exactly as the backend says).
  const displayTotal = useMemo(() => {
    if (!order) return 0
    if (repricedPrices.size === 0) return order.total
    let adjusted = order.total
    order.items.forEach((item, index) => {
      const newPrice = repricedPrices.get(index)
      if (newPrice == null) return
      const oldLineTotal = Math.max(0, item.unitPrice - item.discountAmount) * item.quantity
      const newLineTotal = Math.max(0, newPrice - item.discountAmount) * item.quantity
      adjusted += newLineTotal - oldLineTotal
    })
    return Math.max(0, adjusted)
  }, [order, repricedPrices])

  function openViewer(itemIndex: number) {
    const idx = viewerSlides.findIndex((s) => s.itemIndex === itemIndex)
    if (idx === -1) return
    pendingViewerScroll.current = idx
    setViewerIndex(idx)
  }

  // Scrolling the track is what actually drives the slide shown — the
  // keyboard handler below just asks for a different scroll position,
  // same as a swipe would, instead of setting viewerIndex directly (which
  // the track's own onScroll would immediately overwrite anyway).
  function goToViewerSlide(index: number) {
    const el = viewerTrackRef.current
    if (!el) return
    const clamped = Math.max(0, Math.min(index, viewerSlides.length - 1))
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' })
  }

  useLayoutEffect(() => {
    if (viewerIndex == null || !viewerTrackRef.current || pendingViewerScroll.current == null) return
    const el = viewerTrackRef.current
    el.scrollLeft = pendingViewerScroll.current * el.clientWidth
    pendingViewerScroll.current = null
  }, [viewerIndex])

  // Arrow-key navigation — the viewer is otherwise only swipeable/scrollable,
  // which a desktop keyboard user (no trackpad/touch) has no way to do.
  useEffect(() => {
    if (viewerIndex == null) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') goToViewerSlide((viewerIndex ?? 0) - 1)
      else if (e.key === 'ArrowRight') goToViewerSlide((viewerIndex ?? 0) + 1)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerIndex])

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

  // Claims this order for the account that just finished signing in with
  // Google — see GoogleSignInButton/GoogleLoginCallback.tsx. That flow is a
  // full-page redirect-and-reload (not a JS callback), so this replaces
  // what used to be a direct onSuccess callback from the button itself:
  // the flag only exists for the one page load right after a fresh sign-in
  // completes, consumed (removed) immediately so it doesn't fire again on
  // a later visit while already logged in.
  useEffect(() => {
    if (!customer) return
    if (sessionStorage.getItem(GOOGLE_JUST_LOGGED_IN_KEY) !== '1') return
    sessionStorage.removeItem(GOOGLE_JUST_LOGGED_IN_KEY)
    handleClaimed()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer])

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
    // Bakes in any repriced survivor (see repricedPrices) BEFORE handing
    // items to the editor — save() below resubmits whatever unitPrice sits
    // on each item as-is, so a customer who removes the out-of-stock lines
    // here and saves must already be looking at the recalculated Mayoreo
    // price for the rest, not the stale one from the original quantity.
    const itemsForEdit = order.items.map((item, index) => {
      const reprice = repricedPrices.get(index)
      return reprice != null ? { ...item, unitPrice: reprice } : item
    })
    orderEdit.startEditing(order.token, order.id, itemsForEdit, order.fulfillmentStatus)
  }

  async function handleSaveOrderEdit() {
    const updated = await orderEdit.save()
    if (updated) {
      setOrder(updated)
      showToast('Cambios guardados')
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
              {order.uncontacted && (
                <a
                  href={buildWhatsappContactUrl(order.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--whatsapp btn--sm"
                >
                  <WhatsappIcon /> Enviar mensaje de WhatsApp
                </a>
              )}
              {order.status === 'pending' &&
                (order.fulfillmentStatus ?? 'missing') === 'missing' &&
                !editingThisOrder &&
                order.items.some((item) => {
                  const live = liveStockForOrderItem(liveProducts, item)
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
                <GoogleSignInButton />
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

            {!editingThisOrder && (
              <>
                {order.status === 'pending' && !['shipped', 'delivered'].includes(order.fulfillmentStatus ?? '') && (
                  <button type="button" className="btn btn--white btn--block" onClick={startEditingOrder}>
                    Editar pedido
                  </button>
                )}

                <ul className="order-status__items">
                  {displayOrder.map((i) => {
                    const item = order.items[i]
                    // Only meaningful while the order can still be acted on —
                    // a confirmed/delivered item was already handed over, so
                    // the product later selling out elsewhere says nothing
                    // about THIS order's own copy of it.
                    const checkStock =
                      (order.status === 'pending' && (order.fulfillmentStatus ?? 'missing') === 'missing') ||
                      order.status === 'cancelled'
                    const live = checkStock ? liveStockForOrderItem(liveProducts, item) : null
                    const short = live != null && live < item.quantity
                    return (
                      <li
                        key={i}
                        className={`order-status__item${outOfStockIndices.has(i) ? ' order-status__item--outofstock' : ''}`}
                      >
                        {item.image ? (
                          <button
                            type="button"
                            className="order-status__item-thumb-btn"
                            onClick={() => openViewer(i)}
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
                            {short && (
                              <span className="badge badge--outofstock">{live === 0 ? 'Sin stock' : `Solo quedan ${live}`}</span>
                            )}
                            {repricedPrices.has(i) && (
                              <span className="tag-wholesale" title="Otra(s) prenda(s) de este pedido ya no tienen stock — el precio de mayoreo se recalculó para la cantidad que sí se puede entregar">
                                Mayoreo recalculado
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="order-status__item-price">
                          <span>x{item.quantity}</span>
                          <strong>{formatPrice(itemLinePrice(item, i))}</strong>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                <div className="order-status__total">
                  <span>Total</span>
                  <strong>{formatPrice(displayTotal)}</strong>
                </div>
                <p className="order-status__date">Pedido el {formatDate(order.createdAt)}</p>

                <a href={buildContactUrl()} target="_blank" rel="noopener noreferrer" className="btn btn--whatsapp btn--block">
                  <WhatsappIcon /> PREGUNTAR POR WHATSAPP
                </a>
              </>
            )}

            {editingThisOrder && (
              <div className="order-status__edit">
                <ul className="order-status__items">
                  {orderEdit.items.map((item, i) => {
                    const rawLive = liveStockForOrderItem(liveProducts, item)
                    const live = rawLive != null ? rawLive + orderEdit.originallyReservedQty(item) : rawLive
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
                              onClick={() => orderEdit.updateQuantity(i, Math.max(1, item.quantity - 1))}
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
                                orderEdit.updateQuantity(i, item.quantity + 1)
                              }}
                              aria-label="Sumar"
                            >
                              <PlusIcon />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="icon-btn icon-btn--ghost"
                            onClick={() => orderEdit.removeItem(i)}
                            aria-label="Quitar"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                <Link to="/" className="btn btn--ghost btn--block">
                  Agregar otro producto del catálogo
                </Link>

                {orderEdit.error && <p className="form-error">{orderEdit.error}</p>}

                <div className="order-status__edit-actions">
                  <button type="button" className="btn btn--ghost" onClick={orderEdit.cancelEditing} disabled={orderEdit.saving}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn--accent btn--block"
                    onClick={handleSaveOrderEdit}
                    disabled={orderEdit.saving}
                  >
                    {orderEdit.saving ? 'Guardando…' : 'Guardar cambios del pedido'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {viewerIndex != null && viewerSlides.length > 0 && (
        <div className="order-status__viewer-overlay" data-no-pull-refresh onClick={() => setViewerIndex(null)}>
          <div className="order-status__viewer-content" onClick={(e) => e.stopPropagation()}>
            <div
              className="order-status__viewer-track"
              ref={viewerTrackRef}
              onScroll={(e) => {
                const el = e.currentTarget
                setViewerIndex(Math.round(el.scrollLeft / el.clientWidth))
              }}
            >
              {viewerSlides.map((slide, i) => (
                <div className="order-status__viewer-slide" key={i}>
                  <img src={slide.url} alt="" />
                </div>
              ))}
            </div>
            <button
              type="button"
              className="icon-btn order-status__viewer-close"
              onClick={() => setViewerIndex(null)}
              aria-label="Cerrar"
            >
              <CloseIcon />
            </button>
          </div>
          {viewerSlides[viewerIndex ?? 0] && (
            <p className="order-status__viewer-label">{viewerSlides[viewerIndex ?? 0].label}</p>
          )}
          {viewerSlides.length > 1 && (
            <div className="mobile-carousel__dots order-status__viewer-dots">
              {viewerSlides.map((_, i) => (
                <span
                  key={i}
                  className={`mobile-carousel__dot ${i === viewerIndex ? 'mobile-carousel__dot--active' : ''}`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
