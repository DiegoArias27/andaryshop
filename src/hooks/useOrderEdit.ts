import { useContext } from 'react'
import { OrderEditContext } from '../context/order-edit-context'

export function useOrderEdit() {
  const ctx = useContext(OrderEditContext)
  if (!ctx) throw new Error('useOrderEdit must be used within an OrderEditProvider')
  return ctx
}
