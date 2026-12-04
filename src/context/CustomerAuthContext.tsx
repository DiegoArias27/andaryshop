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
      .catch((err) => {
        localStorage.removeItem(CUSTOMER_TOKEN_KEY)
        // TEMP DEBUG — remove once the Google-login-doesn't-persist issue
        // is diagnosed. alert() instead of a toast so it's impossible to
        // miss/dismiss accidentally on a phone with no dev tools handy.
        window.alert('DEBUG getCurrentCustomer falló: ' + (err instanceof Error ? err.message : String(err)))
      })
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
