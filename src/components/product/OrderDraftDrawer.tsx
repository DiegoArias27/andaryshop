import { useNavigate } from 'react-router-dom'
import { useOrderEdit } from '../../hooks/useOrderEdit'
import { useLiveProducts } from '../../hooks/useLiveProducts'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { useToast } from '../../hooks/useToast'
import { liveStockForOrderItem } from '../../utils/stock'
import { formatPrice } from '../../utils/currency'
import { CloseIcon, MinusIcon, PlusIcon, TrashIcon } from '../icons'

/** A cart-like drawer for the order draft (see OrderEditContext), opened
 * from OrderEditBar — lets the customer modify quantities and remove
 * lines from anywhere while browsing for a replacement/extra product,
 * instead of only being able to add from a product page's own selector
 * and having to navigate back to /pedido/:token to change anything else
 * already in the draft. Quantity is capped by the same live stock
 * ProductDetail/Cart already check against, so it can't drift past what's
 * actually available while shopping around. */
export default function OrderDraftDrawer() {
  const orderEdit = useOrderEdit()
  const liveProducts = useLiveProducts()
  const { showToast } = useToast()
  const navigate = useNavigate()
  useBodyScrollLock(orderEdit.active && orderEdit.drawerOpen)

  if (!orderEdit.active) return null

  function maxStockFor(item: (typeof orderEdit.items)[number]): number {
    const live = liveStockForOrderItem(liveProducts, item)
    return live ?? Infinity
  }

  const total = orderEdit.items.reduce(
    (sum, item) => sum + Math.max(0, item.unitPrice - item.discountAmount) * item.quantity,
    0
  )

  async function handleSave() {
    const updated = await orderEdit.save()
    if (updated) {
      showToast('Cambios guardados')
      navigate(`/pedido/${updated.token}`)
    } else {
      showToast('No se pudieron guardar los cambios')
    }
  }

  function handleKeepShopping() {
    orderEdit.closeDrawer()
    navigate('/')
  }

  return (
    <div
      className={`cart-drawer-overlay ${orderEdit.drawerOpen ? 'cart-drawer-overlay--open' : ''}`}
      onClick={orderEdit.closeDrawer}
      aria-hidden={!orderEdit.drawerOpen}
      data-no-pull-refresh
    >
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="cart-drawer__header">
          <h2>Pedido #{orderEdit.orderId}</h2>
          <button className="icon-btn" onClick={orderEdit.closeDrawer} aria-label="Cerrar">
            <CloseIcon />
          </button>
        </div>

        <div className="cart-drawer__scroll">
          <ul className="cart-drawer__list">
            {orderEdit.items.map((item, i) => {
              const live = liveStockForOrderItem(liveProducts, item)
              const isOut = live === 0
              const max = maxStockFor(item)
              return (
                <li key={i} className="cart-drawer__item">
                  <div className="cart-drawer__item-media">
                    {item.image ? <img src={item.image} alt={item.name} /> : <div className="cart-drawer__item-placeholder" />}
                  </div>
                  <div className="cart-drawer__item-info">
                    <h3>{item.name}</h3>
                    <p>
                      {item.size && `Talla ${item.size}`}
                      {item.size && item.colorName && ' · '}
                      {item.colorName}
                    </p>
                    <p className="cart-drawer__item-price">
                      {formatPrice(Math.max(0, item.unitPrice - item.discountAmount))}
                      {isOut && <span className="tag-outofstock">Sin stock</span>}
                    </p>
                    <div className="qty-stepper qty-stepper--sm">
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
                        className={item.quantity >= max ? 'qty-stepper__btn--disabled' : ''}
                        onClick={() => {
                          if (item.quantity >= max) {
                            showToast('Ya no hay más piezas disponibles.')
                            return
                          }
                          orderEdit.updateQuantity(i, item.quantity + 1)
                        }}
                        aria-label="Sumar"
                      >
                        <PlusIcon />
                      </button>
                    </div>
                  </div>
                  <div className="cart-drawer__item-actions">
                    <button
                      type="button"
                      className="icon-btn icon-btn--ghost"
                      onClick={() => orderEdit.removeItem(i)}
                      aria-label="Quitar del pedido"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="cart-drawer__footer">
          <div className="cart-total">
            <span>Total</span>
            <strong>{formatPrice(total)}</strong>
          </div>
          {orderEdit.error && <p className="form-error">{orderEdit.error}</p>}
          <button type="button" className="btn btn--light" onClick={handleKeepShopping}>
            Seguir viendo el catálogo
          </button>
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={handleSave}
            disabled={orderEdit.saving || orderEdit.items.length === 0}
          >
            {orderEdit.saving ? 'Guardando…' : 'Guardar cambios del pedido'}
          </button>
          <button type="button" className="btn btn--ghost btn--block" onClick={orderEdit.cancelEditing}>
            Cancelar edición del pedido
          </button>
        </div>
      </aside>
    </div>
  )
}
