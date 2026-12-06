import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Collection, PublicOrder, PublicOrderItem, WholesaleTier } from '../api/types'
import type { CartItem } from './cart-context'
import { useCustomerAuth } from '../hooks/useCustomerAuth'
import { getProductDiscountPrice, priceCart } from '../utils/pricing'
import { OrderEditContext } from './order-edit-context'

export function OrderEditProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<number | null>(null)
  const [rawItems, setRawItems] = useState<PublicOrderItem[]>([])
  // Pristine pre-edit snapshot — unlike rawItems, never mutated by
  // removeItem/updateQuantity/addItem — so originallyReservedQty can always
  // tell how much of an item was reserved BEFORE this edit session started.
  const [originalItems, setOriginalItems] = useState<PublicOrderItem[]>([])
  const [fulfillmentStatus, setFulfillmentStatus] = useState<PublicOrder['fulfillmentStatus']>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Repricing inputs — same ones useCartPricing fetches for the real cart,
  // duplicated here (not shared) since that hook is wired directly to
  // useCart(). Needed so a product added to the draft from the catalog
  // (ProductDetail/ProductCard's "add to order" branch) gets the same
  // wholesale-tier/combo/package price the real cart would give it, instead
  // of the flat catalog price it used to hardcode.
  const { customer } = useCustomerAuth()
  const [tiers, setTiers] = useState<WholesaleTier[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [productDiscounts, setProductDiscounts] = useState<Map<number, number>>(new Map())
  const [productCategories, setProductCategories] = useState<Map<number, number | null>>(new Map())
  const [productSlugs, setProductSlugs] = useState<Map<number, string>>(new Map())
  const [productPrices, setProductPrices] = useState<Map<number, number>>(new Map())

  useEffect(() => {
    api.getWholesaleTiers().then(setTiers).catch(() => {})
    api.getCollections().then(setCollections).catch(() => {})
    api
      .getProducts()
      .then((products) => {
        const discountMap = new Map<number, number>()
        const categoryMap = new Map<number, number | null>()
        const slugMap = new Map<number, string>()
        const priceMap = new Map<number, number>()
        for (const p of products) {
          const discounted = getProductDiscountPrice(p)
          if (discounted !== null) discountMap.set(p.id, discounted)
          categoryMap.set(p.id, p.category_id)
          slugMap.set(p.id, p.slug)
          priceMap.set(p.id, parseFloat(p.price))
        }
        setProductDiscounts(discountMap)
        setProductCategories(categoryMap)
        setProductSlugs(slugMap)
        setProductPrices(priceMap)
      })
      .catch(() => {})
  }, [])

  const customerDiscount = customer?.discountAmount ?? 0

  // The draft actually exposed to the rest of the app — same items, but
  // with unitPrice/discountAmount recomputed through the whole-cart pricing
  // engine every time the draft changes, so wholesale tiers and
  // combo/package pricing (which depend on the OTHER lines' quantities too,
  // not just this one) stay correct as items get added/removed/adjusted.
  const items = useMemo(() => {
    // A product no longer in the catalog (deleted) can't be repriced —
    // keep whatever unitPrice/discountAmount it already had rather than
    // guessing.
    const repriceable = rawItems.filter((item) => item.productId != null && productPrices.has(item.productId))
    const cartItems: CartItem[] = repriceable.map((item) => ({
      productId: item.productId as number,
      slug: productSlugs.get(item.productId as number) ?? '',
      name: item.name,
      price: productPrices.get(item.productId as number) as number,
      image: item.image,
      size: item.size ?? '',
      colorName: item.colorName ?? '',
      colorHex: '#000000',
      quantity: item.quantity,
      isGift: item.isGift,
    }))
    const { pricedItems } = priceCart(cartItems, tiers, collections, productDiscounts, productCategories, customerDiscount)
    let pricedIdx = 0
    return rawItems.map((item) => {
      if (item.productId == null || !productPrices.has(item.productId)) return item
      const priced = pricedItems[pricedIdx++]
      const discountAmount = item.isGift ? 0 : Math.min(priced.effectivePrice, customerDiscount)
      return { ...item, unitPrice: priced.effectivePrice, discountAmount }
    })
  }, [rawItems, tiers, collections, productDiscounts, productCategories, productPrices, productSlugs, customerDiscount])

  function startEditing(
    newToken: string,
    newOrderId: number,
    newItems: PublicOrderItem[],
    newFulfillmentStatus: PublicOrder['fulfillmentStatus']
  ) {
    setToken(newToken)
    setOrderId(newOrderId)
    setRawItems(newItems)
    setOriginalItems(newItems)
    setFulfillmentStatus(newFulfillmentStatus)
    setError(null)
  }

  function cancelEditing() {
    setToken(null)
    setOrderId(null)
    setRawItems([])
    setOriginalItems([])
    setFulfillmentStatus(null)
    setError(null)
    setDrawerOpen(false)
  }

  function originallyReservedQty(item: PublicOrderItem): number {
    if ((fulfillmentStatus ?? 'missing') === 'missing') return 0
    return originalItems
      .filter((i) => i.productId === item.productId && i.size === item.size && i.colorName === item.colorName)
      .reduce((sum, i) => sum + i.quantity, 0)
  }

  function removeItem(index: number) {
    setRawItems((prev) => prev.filter((_, i) => i !== index))
  }

  function updateQuantity(index: number, quantity: number) {
    setRawItems((prev) => prev.map((item, i) => (i === index ? { ...item, quantity } : item)))
  }

  function addItem(item: PublicOrderItem) {
    setRawItems((prev) => [...prev, item])
  }

  async function save() {
    if (!token) return null
    if (items.length === 0) {
      setError('Un pedido necesita al menos una prenda — si ya no quieres ninguna, cancélalo por WhatsApp.')
      return null
    }
    setSaving(true)
    setError(null)
    try {
      const updated = await api.updateMyOrderItems(
        token,
        items.map((item) => ({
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
      cancelEditing()
      return updated
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios')
      return null
    } finally {
      setSaving(false)
    }
  }

  return (
    <OrderEditContext.Provider
      value={{
        active: !!token,
        orderId,
        token,
        items,
        startEditing,
        cancelEditing,
        removeItem,
        updateQuantity,
        addItem,
        originallyReservedQty,
        saving,
        error,
        save,
        drawerOpen,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => setDrawerOpen(false),
      }}
    >
      {children}
    </OrderEditContext.Provider>
  )
}
