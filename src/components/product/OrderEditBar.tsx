import type { MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOrderEdit } from '../../hooks/useOrderEdit'
import { useToast } from '../../hooks/useToast'
import type { PublicOrderItem } from '../../api/types'
import { CloseIcon } from '../icons'
import { formatPrice } from '../../utils/currency'

interface ThumbGroup {
  name: string
  image: string | null
  lines: { size: string | null; colorName: string | null; quantity: number }[]
}

/** One thumbnail per product name, same idea as PackagePickerBar's own
 * groupSelectedForThumbs — an order item has no stable id to group by
 * before it's saved, so the product name is the grouping key here. */
function groupItemsForThumbs(items: PublicOrderItem[]): ThumbGroup[] {
  const groups: ThumbGroup[] = []
  for (const item of items) {
    let group = groups.find((g) => g.name === item.name)
    if (!group) {
      group = { name: item.name, image: item.image, lines: [] }
      groups.push(group)
    }
    group.lines.push({ size: item.size, colorName: item.colorName, quantity: item.quantity })
  }
  return groups
}

/** Persistent bar — same place/style as PackagePickerBar — that stays
 * visible while the customer browses the catalog looking for a
 * replacement product for their own pending order (see OrderStatus.tsx's
 * self-service editor). Shows which order is being edited and what it
 * already contains, so that context isn't lost while shopping around, and
 * lets them finish ("Guardar cambios del pedido") from anywhere instead of
 * having to navigate back to the order's own page first. Rendered once at
 * the app shell level (App.tsx), hidden only on /pedido/:token itself,
 * which already shows this same draft inline. */
export default function OrderEditBar() {
  const { active, orderId, items, saving, cancelEditing, save, openDrawer } = useOrderEdit()
  const { showToast } = useToast()
  const navigate = useNavigate()
  if (!active) return null

  const thumbGroups = groupItemsForThumbs(items)
  const total = items.reduce((sum, item) => sum + Math.max(0, item.unitPrice - item.discountAmount) * item.quantity, 0)

  async function handleSave(e: MouseEvent) {
    e.stopPropagation()
    const updated = await save()
    if (updated) {
      showToast('Cambios guardados')
      navigate(`/pedido/${updated.token}`)
    } else {
      showToast('No se pudieron guardar los cambios')
    }
  }

  return (
    // Tapping the bar itself (anywhere but the two explicit buttons below)
    // opens OrderDraftDrawer — a cart-like view of the whole draft, with
    // quantity/remove controls, instead of only being able to add one more
    // product here and having to navigate back to /pedido/:token to change
    // anything already in it.
    <div
      className="package-picker"
      role="button"
      tabIndex={0}
      onClick={openDrawer}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          openDrawer()
        }
      }}
    >
      {thumbGroups.length > 0 && (
        <div className="package-picker__thumbs">
          {thumbGroups.map((group, i) => (
            <div key={i} className="package-picker__thumb">
              <span className="package-picker__thumb-img">
                <span className="package-picker__thumb-photo">
                  {group.image ? <img src={group.image} alt="" /> : <span className="package-picker__thumb-placeholder" />}
                  <span className="package-picker__thumb-meta">
                    {group.lines.map((line, j) => (
                      <span key={j} className="package-picker__thumb-chip">
                        {line.size}
                        {line.quantity > 1 ? ` ×${line.quantity}` : ''}
                        {j < group.lines.length - 1 ? ',' : ''}
                      </span>
                    ))}
                  </span>
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="build-progress-pill">
        <span className="build-progress-pill__name">Pedido #{orderId}</span>
        <div className="build-progress-pill__row">
          <span>
            {items.length} producto{items.length === 1 ? '' : 's'} · {formatPrice(total)}
          </span>
          <button type="button" className="build-progress-pill__done" onClick={handleSave} disabled={saving || items.length === 0}>
            {saving ? 'Guardando…' : 'Guardar cambios del pedido'}
          </button>
          <button
            className="build-progress-pill__close"
            onClick={(e) => {
              e.stopPropagation()
              cancelEditing()
            }}
            aria-label="Cancelar edición del pedido"
          >
            <CloseIcon />
          </button>
        </div>
      </div>
    </div>
  )
}
