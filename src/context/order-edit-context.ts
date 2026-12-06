import { createContext } from 'react'
import type { PublicOrder, PublicOrderItem } from '../api/types'

export interface OrderEditContextValue {
  /** Whether a self-service edit session is in progress — lives here (not
   * local state on OrderStatus.tsx) so it survives navigating away to the
   * catalog/a product detail page to add a replacement product, same
   * reason PackageBuilderContext's activeCollection does. */
  active: boolean
  orderId: number | null
  token: string | null
  /** The full draft — same "one whole replacement array, sent all at once
   * on save" shape updateMyOrderItems expects, never one API call per
   * small change. */
  items: PublicOrderItem[]
  startEditing: (token: string, orderId: number, items: PublicOrderItem[], fulfillmentStatus: PublicOrder['fulfillmentStatus']) => void
  cancelEditing: () => void
  removeItem: (index: number) => void
  updateQuantity: (index: number, quantity: number) => void
  /** How much of this item's stock this order itself already has reserved
   * (because fulfillmentStatus had left 'missing' before editing started) —
   * add this to a live stock lookup so an edit's quantity ceiling isn't
   * under-counted. Matches by productId/size/colorName, same as
   * liveStockForOrderItem, since that's all PublicOrderItem exposes. */
  originallyReservedQty: (item: PublicOrderItem) => number
  /** Appends a product picked from anywhere in the catalog — see
   * ProductDetail.tsx/ProductCard.tsx's order-edit branch. */
  addItem: (item: PublicOrderItem) => void
  saving: boolean
  error: string | null
  /** Sends the whole draft to updateMyOrderItems. Returns the updated order
   * on success (and ends the edit session) or null on failure (session
   * stays open, `error` is set). */
  save: () => Promise<PublicOrder | null>
  /** The cart-like drawer (OrderDraftDrawer) that lets the customer review
   * and modify every draft line from anywhere — the catalog, a product
   * page, wherever — instead of only from OrderStatus.tsx itself. Mirrors
   * CartContext's own drawerOpen/closeDrawer. */
  drawerOpen: boolean
  openDrawer: () => void
  closeDrawer: () => void
}

export const OrderEditContext = createContext<OrderEditContextValue | null>(null)
