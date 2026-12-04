import { useEffect, useState, type ReactNode } from 'react'
import { api, CUSTOMER_TOKEN_KEY } from '../api/client'
import { CustomerAuthContext, type Customer } from './customer-auth-context'

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [loading, setLoading] = useState(() => !!localStorage.getItem(CUSTOMER_TOKEN_KEY))

  useEffect(() => {
    if (!localStorage.getItem(CUSTOMER_TOKEN_KEY)) return
    api
      .getCurrentCustomer()
      .then((data) => setCustomer(data.customer))
      .catch(() => localStorage.removeItem(CUSTOMER_TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [])

  function logout() {
    localStorage.removeItem(CUSTOMER_TOKEN_KEY)
    setCustomer(null)
  }

  return (
    <CustomerAuthContext.Provider value={{ customer, loading, logout }}>
      {children}
    </CustomerAuthContext.Provider>
  )
}
