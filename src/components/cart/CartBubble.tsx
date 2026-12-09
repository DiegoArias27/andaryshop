import { useCart } from '../../hooks/useCart'
import { useCartPricing } from '../../hooks/useCartPricing'
import { usePackageBuilder } from '../../hooks/usePackageBuilder'
import { plaquePrice } from '../../utils/currency'
import { CartIcon } from '../icons'

export default function CartBubble() {
  const { items, totalItems, drawerOpen, openDrawer, cartBumpId } = useCart()
  const { totalPrice } = useCartPricing()
  const { activeCollection } = usePackageBuilder()

  // PackagePickerBar floats its own progress pill (with a thumbnail strip
  // that can grow tall) while a package build is in progress — on mobile it
  // spans nearly the full width, overlapping this right-anchored bubble
  // instead of leaving the gap the two were designed around. The picker
  // already surfaces its own "Agregar al carrito"/finish action, so hiding
  // this one during a build avoids the clash instead of just relying on
  // layout math that only held on wider screens.
  if (items.length === 0 || drawerOpen || activeCollection) return null

  return (
    <button key={cartBumpId} className="cart-bubble cart-bubble--bump" onClick={openDrawer} aria-label="Ver carrito">
      <span className="cart-bubble__sparkles" aria-hidden="true">
        <span className="cart-bubble__spark cart-bubble__spark--1">✦</span>
        <span className="cart-bubble__spark cart-bubble__spark--2">✦</span>
        <span className="cart-bubble__spark cart-bubble__spark--3">✦</span>
        <span className="cart-bubble__spark cart-bubble__spark--4">✦</span>
        <span className="cart-bubble__spark cart-bubble__spark--5">✦</span>
        <span className="cart-bubble__spark cart-bubble__spark--6">✦</span>
      </span>
      <span className="cart-bubble__icon-wrap">
        <CartIcon />
        <span className="cart-bubble__badge">{totalItems}</span>
      </span>
      <span className="cart-bubble__total">{plaquePrice(totalPrice)}</span>
    </button>
  )
}
