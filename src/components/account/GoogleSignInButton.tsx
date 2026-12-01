import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCustomerAuth } from '../../hooks/useCustomerAuth'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
        }
      }
    }
  }
}

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

export default function GoogleSignInButton({ onSuccess }: { onSuccess?: () => void }) {
  const { loginWithGoogle } = useCustomerAuth()
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!CLIENT_ID || !containerRef.current) return

    function renderButton() {
      if (!window.google || !containerRef.current) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID as string,
        callback: (response) => {
          loginWithGoogle(response.credential)
            // onSuccess, when given, takes over instead of the default
            // "go to the catalog" — OrderStatus.tsx uses it to stay right
            // where it is and claim this exact order for the account that
            // just logged in.
            .then(() => (onSuccess ? onSuccess() : navigate('/')))
            .catch((err) => {
              setError(err instanceof Error ? err.message : 'Error al iniciar sesión con Google')
            })
        },
      })
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
      })
    }

    if (window.google) {
      renderButton()
    } else {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = renderButton
      document.head.appendChild(script)
    }

    // Clicking the button navigates away to accounts.google.com — pressing
    // the browser's own back button to return doesn't remount this
    // component or re-run this effect, it restores the page from the
    // back/forward cache (bfcache) as-is. The button's own iframe comes
    // back in a stale state from that and silently stops responding to
    // clicks, which otherwise only a hard reload fixes. Simply re-rendering
    // the button in place wasn't enough (confirmed on a real device) — its
    // broken state runs deeper than just the DOM, so this forces the exact
    // same full reload the user would otherwise have to do by hand,
    // triggered automatically. pageshow's `persisted` flag is true
    // specifically for a bfcache restore (false on a normal fresh load,
    // which the mount logic above already handles, and false on Google's
    // own forward navigation into this page after signing in, which should
    // never be force-reloaded mid-flow).
    function onPageShow(e: PageTransitionEvent) {
      if (e.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [loginWithGoogle, navigate, onSuccess])

  if (!CLIENT_ID) return null

  return (
    <div className="google-signin">
      <div ref={containerRef} />
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
