import { useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { PublicOrderItem } from '../api/types'
import { OrderEditContext } from './order-edit-context'

export function OrderEditProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<number | null>(null)
  const [items, setItems] = useState<PublicOrderItem[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  function startEditing(newToken: string, newOrderId: number, newItems: PublicOrderItem[]) {
    setToken(newToken)
    setOrderId(newOrderId)
    setItems(newItems)
    setError(null)
  }

  function cancelEditing() {
    setToken(null)
    setOrderId(null)
    setItems([])
    setError(null)
    setDrawerOpen(false)
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  function updateQuantity(index: number, quantity: number) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, quantity } : item)))
  }

  function addItem(item: PublicOrderItem) {
    setItems((prev) => [...prev, item])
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
