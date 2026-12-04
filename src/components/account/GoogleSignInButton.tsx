import { useEffect, useRef } from 'react'
import { API_URL } from '../../api/client'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            ux_mode: 'redirect'
            login_uri: string
          }) => void
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
        }
      }
    }
  }
}

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

/** sessionStorage key GoogleLoginCallback.tsx reads after the round trip to
 * Google and back, to know which page to return to and reload — see that
 * file for the rest of the flow. */
export const GOOGLE_RETURN_PATH_KEY = 'andary-google-return-path'
/** Set by GoogleLoginCallback.tsx right before it reloads back to the
 * return path, consumed by OrderStatus.tsx to claim a guest order for the
 * account that just signed in — see claimOrder in orders.controller.js.
 * Only meaningful for exactly one page load. */
export const GOOGLE_JUST_LOGGED_IN_KEY = 'andary-google-just-logged-in'

/** Redirects the whole tab (same-tab, not a popup/new-tab) to Google's own
 * hosted sign-in page, then back to GoogleLoginCallback.tsx once done — see
 * customers.controller.js's googleLoginCallback for the backend half.
 *
 * This used to render Google's button with a JS callback instead (an ID
 * token handed straight to loginCustomerWithGoogle via fetch). That flow
 * opens Google's sign-in in a SEPARATE TAB on mobile Safari (confirmed on a
 * real device) instead of a popup, which just goes into the background —
 * abandoning it and coming back left Google's own script thinking a
 * sign-in was still pending, silently breaking the button for any further
 * click. ux_mode: 'redirect' sidesteps that whole class of bug: the
 * sign-in happens as an ordinary same-tab navigation away and back, same
 * as any other link. */
export default function GoogleSignInButton() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!CLIENT_ID || !containerRef.current) return

    // Remembered here (not at click time — Google's own rendered button
    // handles the click internally, we don't get a hook into it) so
    // whichever page the button is mounted on is where the user lands back
    // on, reloaded and now logged in, instead of always bouncing to a
    // fixed page regardless of where sign-in was started from.
    sessionStorage.setItem(GOOGLE_RETURN_PATH_KEY, window.location.pathname + window.location.search)

    function renderButton() {
      if (!window.google || !containerRef.current) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID as string,
        ux_mode: 'redirect',
        login_uri: `${API_URL}/customers/google/callback`,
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
  }, [])

  if (!CLIENT_ID) return null

  return (
    <div className="google-signin">
      <div ref={containerRef} />
    </div>
  )
}
