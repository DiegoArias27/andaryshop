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

    // On mobile Safari, clicking the button opens Google's sign-in in a
    // SEPARATE TAB (confirmed on a real device) — this tab itself never
    // navigates anywhere, it just goes into the background. Abandoning
    // that other tab (closing it, or going "back" on IT) and switching
    // back to this one leaves Google's own script thinking a sign-in
    // attempt is still pending, so the button silently stops responding to
    // further clicks. There's no "did you abandon that other tab" event,
    // but visibilitychange firing back to 'visible' is a reasonable proxy
    // for "the user just returned to this tab" — re-rendering then (a
    // cheap operation, scoped to just this one small component, not a full
    // page reload) resets that stuck state. (A previous attempt listened
    // for pageshow/persisted instead, assuming a same-tab redirect+bfcache
    // restore — that was the wrong event entirely for a separate-tab flow,
    // which is why it never fired.)
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') renderButton()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [loginWithGoogle, navigate, onSuccess])

  if (!CLIENT_ID) return null

  return (
    <div className="google-signin">
      <div ref={containerRef} />
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
