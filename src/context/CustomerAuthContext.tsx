import { useEffect, useState, type ReactNode } from 'react'
import { api, CUSTOMER_TOKEN_KEY } from '../api/client'
import { CustomerAuthContext, type Customer } from './customer-auth-context'

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [loading, setLoading] = useState(() => !!localStorage.getItem(CUSTOMER_TOKEN_KEY))

  useEffect(() => {
    if (!localStorage.getItem(CUSTOMER_TOKEN_KEY)) return
    let cancelled = false

    async function load() {
      try {
        const data = await api.getCurrentCustomer()
        if (!cancelled) setCustomer(data.customer)
      } catch (err) {
        // Safari/WebKit can fail the very first cross-origin preflighted
        // fetch() right after a fresh page navigation (seen right after
        // the Google sign-in redirect lands) with a generic
        // "TypeError: Load failed", even though the exact same request
        // succeeds an instant later — so one retry before actually
        // treating the token as invalid and logging the customer out.
        await new Promise((resolve) => setTimeout(resolve, 500))
        try {
          const data = await api.getCurrentCustomer()
          if (!cancelled) setCustomer(data.customer)
        } catch {
          if (!cancelled) localStorage.removeItem(CUSTOMER_TOKEN_KEY)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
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
