import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../../hooks/useCart'
import { useCartPricing } from '../../hooks/useCartPricing'
import { useCustomerAuth } from '../../hooks/useCustomerAuth'
import { useLiveProducts } from '../../hooks/useLiveProducts'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { usePulseDirection } from '../../hooks/usePulseDirection'
import { useToast } from '../../hooks/useToast'
import { variantStock } from '../../utils/stock'
import { playWarningSound } from '../../utils/sound'
import { formatPrice } from '../../utils/currency'
import { buildWhatsappOrderUrl, goToWhatsapp, openWhatsappTab, recordOrder, type RecordedOrder } from '../../utils/whatsapp'
import { ApiError } from '../../api/client'
import { groupByPackage } from '../../utils/cartGroups'
import { CloseIcon, EditIcon, MinusIcon, PlusIcon, TrashIcon, WhatsappIcon } from '../icons'
import type { CartItem } from '../../context/cart-context'
import { expandPricedItemForOrder, type PricedItem } from '../../utils/pricing'
import type { EditCartItemState } from '../../pages/ProductDetail'
import OrderLinkNotice from './OrderLinkNotice'
import ConfirmSendOrderModal from './ConfirmSendOrderModal'

export default function CartDrawer() {
  const { items, updateQuantity, removeItem, removeItems, drawerOpen, closeDrawer } = useCart()
  const { pricedItems, totalPrice, breakdown } = useCartPricing()
  const { customer } = useCustomerAuth()
  const customerDiscount = customer?.discountAmount ?? 0
  const totalSavings =
    breakdown.wholesaleSavings + breakdown.discountSavings + breakdown.collectionSavings + breakdown.customerSavings
  const navigate = useNavigate()
  const location = useLocation()
  const liveProducts = useLiveProducts()
  const { showToast } = useToast()
  useBodyScrollLock(drawerOpen)
  // iOS Safari's edge-swipe-back gesture navigates regardless of any open
  // overlay on the page — nothing about this drawer being a plain piece of
  // React state (not tied to the URL at all) ever closed it on its own, so
  // swiping back left it stuck open (and the page scroll still locked, see
  // useBodyScrollLock) on top of whatever page it swiped back to. Closes it
  // on every navigation, however it happened, not just that gesture.
  useEffect(() => {
    if (drawerOpen) closeDrawer()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  const [sentOrder, setSentOrder] = useState<RecordedOrder | null>(null)
  const [confirmingOrder, setConfirmingOrder] = useState(false)
  // The cart emptying out while the drawer is still open (the last item
  // removed, quantity dropped to 0, or every item just got swept into a
  // sent order) leaves this component rendering null — see the early
  // return below — with nothing left to ever call closeDrawer(). Left
  // alone, useBodyScrollLock above keeps the page's scroll locked
  // indefinitely with no visible drawer left to explain why. Skipped right
  // after sending an order (sentOrder set) — that's the one chance to hand
  // a guest the link to it, so the drawer staying open on purpose.
  useEffect(() => {
    if (drawerOpen && items.length === 0 && !sentOrder) closeDrawer()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen, items.length, sentOrder])
  const totalPulse = usePulseDirection(totalPrice)

  // Keyed per cart line (not per button) so tapping + or − rings that one
  // line's own stepper, not every line at once — cleared a moment later by
  // the timeout below, same lifetime as the CSS animation it triggers.
  const [qtyPulse, setQtyPulse] = useState<{ key: string; dir: 'up' | 'down' } | null>(null)
  useEffect(() => {
    if (!qtyPulse) return
    const timer = setTimeout(() => setQtyPulse(null), 500)
    return () => clearTimeout(timer)
  }, [qtyPulse])
  function qtyLineKey(item: CartItem) {
    return `${item.productId}-${item.size}-${item.colorName}-${item.isGift ? 'gift' : 'paid'}`
  }

  if (items.length === 0 && !sentOrder) return null

  function isOutOfStock(item: CartItem) {
    const live = variantStock(liveProducts, item.productId, item.size, item.colorName)
    return live !== null ? live <= 0 : !!item.preorder
  }

  // Infinity (not blocked) while live stock hasn't loaded yet, rather than
  // guessing — this only ever caps once we actually know the real number,
  // same source isOutOfStock already trusts.
  function maxStockFor(item: CartItem): number {
    const live = variantStock(liveProducts, item.productId, item.size, item.colorName)
    return live ?? Infinity
  }

  const inStockItems = pricedItems.filter((p) => !isOutOfStock(p.item))
  const outOfStockItems = pricedItems.filter((p) => isOutOfStock(p.item))

  async function handleSendOrder() {
    const whatsappTab = openWhatsappTab()
    let order
    try {
      order = await recordOrder(
        pricedItems.flatMap((p) =>
          expandPricedItemForOrder(p).map((seg) => ({
            item: { ...seg.item, preorder: isOutOfStock(seg.item) },
            unitPrice: seg.unitPrice,
            quantity: seg.quantity,
            collectionId: p.collectionId,
            collectionName: p.collectionName,
            tierKey: p.tierKey,
            isGift: p.isGift,
          }))
        ),
        ''
      )
    } catch (err) {
      whatsappTab?.close()
      showToast(err instanceof ApiError ? err.message : 'No se pudo enviar tu pedido. Intenta de nuevo.')
      return
    }
    goToWhatsapp(whatsappTab, buildWhatsappOrderUrl('', order))
    setSentOrder(order)
    removeItems((item) => !isOutOfStock(item))
  }

  function handleEdit(item: CartItem) {
    const state: EditCartItemState = { editItem: { size: item.size, colorName: item.colorName, quantity: item.quantity } }
    closeDrawer()
    navigate(`/producto/${item.slug}`, { state })
  }

  function renderItem({ item, effectivePrice, source, isGift, priceBreakdown }: PricedItem) {
    const displayPrice = Math.max(0, effectivePrice - customerDiscount)
    const hasAnyDiscount = source !== 'retail' || customerDiscount > 0
    // Same state the pencil icon's own handleEdit sends — tapping the photo
    // or the name was landing on a plain, non-edit product page instead,
    // inconsistent with tapping the pencil right next to it for the exact
    // same cart line.
    const editState: EditCartItemState = { editItem: { size: item.size, colorName: item.colorName, quantity: item.quantity } }
    return (
      <li key={`${item.productId}-${item.size}-${item.colorName}-${isGift ? 'gift' : 'paid'}`} className="cart-drawer__item">
        <Link
          to={`/producto/${item.slug}`}
          state={editState}
          className="cart-drawer__item-media"
          onClick={closeDrawer}
          aria-label={item.name}
        >
          {item.image ? <img src={item.image} alt={item.name} /> : <div className="cart-drawer__item-placeholder" />}
        </Link>
        <div className="cart-drawer__item-info">
          <Link to={`/producto/${item.slug}`} state={editState} onClick={closeDrawer} className="cart-drawer__item-link">
            <h3>{item.name}</h3>
            <p>
              Talla {item.size} · {item.colorName}
            </p>
            {priceBreakdown ? (
              // See Cart.tsx's renderItem — same "don't show a confusing
              // blended average" rule when a quantity spills past a
              // package/combo's cupo.
              <div className="cart-item__price-breakdown">
                {priceBreakdown.map((seg, i) => (
                  <p key={i} className="cart-drawer__item-price">
                    {seg.quantity} × {formatPrice(Math.max(0, seg.price - customerDiscount))}
                    {seg.price !== item.price && <span className="cart-item__was">{formatPrice(item.price)}</span>}
                  </p>
                ))}
              </div>
            ) : (
              <p className="cart-drawer__item-price">
                {formatPrice(displayPrice)}
                {hasAnyDiscount && <span className="cart-item__was">{formatPrice(item.price)}</span>}
                {isOutOfStock(item) && <span className="tag-outofstock">Agotado</span>}
                {isGift && <span className="tag-wholesale">Regalo</span>}
                {!isGift && source === 'wholesale' && <span className="tag-wholesale">Mayoreo</span>}
                {!isGift && source === 'discount' && <span className="tag-wholesale">Oferta</span>}
                {/* 'collection' items are grouped under a section titled with
                    collectionName (see cart-drawer__section-title below) — no
                    need to repeat it on every row too. */}
              </p>
            )}
          </Link>
          <div
            className={`qty-stepper qty-stepper--sm ${
              qtyPulse?.key === qtyLineKey(item) ? `qty-pulse--${qtyPulse.dir}` : ''
            }`}
          >
            <button
              onClick={() => {
                setQtyPulse({ key: qtyLineKey(item), dir: 'down' })
                updateQuantity(item.productId, item.size, item.colorName, item.quantity - 1, item.isGift)
              }}
              aria-label="Restar"
            >
              <MinusIcon />
            </button>
            <input
              type="number" inputMode="numeric"
              min={1}
              max={Number.isFinite(maxStockFor(item)) ? maxStockFor(item) : undefined}
              key={item.quantity}
              defaultValue={item.quantity}
              aria-label="Cantidad"
              onFocus={(e) => {
                e.target.value = ''
              }}
              onBlur={(e) => {
                const max = maxStockFor(item)
                const n = Math.max(1, Math.min(max, Math.round(Number(e.target.value)) || 1))
                if (Number(e.target.value) > max) showToast('Ya no hay más piezas disponibles.')
                if (n !== item.quantity) {
                  setQtyPulse({ key: qtyLineKey(item), dir: n > item.quantity ? 'up' : 'down' })
                  updateQuantity(item.productId, item.size, item.colorName, n, item.isGift)
                } else if (String(n) !== e.target.value) {
                  e.target.value = String(n)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
              }}
            />
            <button
              className={item.quantity >= maxStockFor(item) ? 'qty-stepper__btn--disabled' : ''}
              onClick={() => {
                const max = maxStockFor(item)
                if (item.quantity >= max) {
                  showToast('Ya no hay más piezas disponibles.')
                  return
                }
                setQtyPulse({ key: qtyLineKey(item), dir: 'up' })
                updateQuantity(item.productId, item.size, item.colorName, item.quantity + 1, item.isGift)
              }}
              aria-disabled={item.quantity >= maxStockFor(item)}
              aria-label="Sumar"
            >
              <PlusIcon />
            </button>
          </div>
        </div>
        <div className="cart-drawer__item-actions">
          <button className="icon-btn icon-btn--ghost" onClick={() => handleEdit(item)} aria-label="Editar">
            <EditIcon />
          </button>
          <button
            className="icon-btn icon-btn--ghost"
            onClick={() => removeItem(item.productId, item.size, item.colorName, item.isGift)}
            aria-label="Eliminar"
          >
            <TrashIcon />
          </button>
        </div>
      </li>
    )
  }

  return (
    <div
      className={`cart-drawer-overlay ${drawerOpen ? 'cart-drawer-overlay--open' : ''}`}
      onClick={closeDrawer}
      aria-hidden={!drawerOpen}
      data-no-pull-refresh
    >
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="cart-drawer__header">
          <h2>Tu carrito</h2>
          <button className="icon-btn" onClick={closeDrawer} aria-label="Cerrar">
            <CloseIcon />
          </button>
        </div>

        {sentOrder && (
          <OrderLinkNotice order={sentOrder} loggedIn={!!customer} onClose={() => setSentOrder(null)} />
        )}

        <div className="cart-drawer__scroll">
          {groupByPackage(inStockItems).map((group, i) => (
            <div
              key={group.collectionName ?? `default-${i}`}
              className={group.collectionName ? 'cart-drawer__section' : undefined}
            >
              {group.collectionName && <h3 className="cart-drawer__section-title">{group.collectionName}</h3>}
              <ul className="cart-drawer__list">{group.items.map(renderItem)}</ul>
            </div>
          ))}

          {outOfStockItems.length > 0 && (
            <div className="cart-drawer__section--outofstock">
              <h3 className="cart-drawer__section-title">Agotados</h3>
              <ul className="cart-drawer__list">{outOfStockItems.map(renderItem)}</ul>
            </div>
          )}
        </div>

        <div className="cart-drawer__footer">
          {totalSavings > 0 && (
            <div className="cart-drawer__savings">
              Ahorras {formatPrice(totalSavings)}
            </div>
          )}
          {breakdown.customerSavings > 0 && (
            <div className="cart-drawer__savings cart-drawer__savings--customer">
              Incluye descuento de cliente frecuente: -{formatPrice(breakdown.customerSavings)}
            </div>
          )}
          <div className={`cart-total ${totalPulse ? `qty-pulse--${totalPulse}` : ''}`}>
            <span>Total</span>
            <strong>{formatPrice(totalPrice)}</strong>
          </div>
          <Link to="/carrito" className="btn btn--light" onClick={closeDrawer}>
            Ver carrito completo
          </Link>
          <button
            className="btn btn--whatsapp btn--block"
            onClick={() => {
              playWarningSound()
              setConfirmingOrder(true)
            }}
          >
            <WhatsappIcon /> ENVIAR PEDIDO
          </button>
        </div>
      </aside>
      {confirmingOrder && (
        <ConfirmSendOrderModal
          onCancel={() => setConfirmingOrder(false)}
          onConfirm={() => {
            setConfirmingOrder(false)
            handleSendOrder()
          }}
        />
      )}
    </div>
  )
}
