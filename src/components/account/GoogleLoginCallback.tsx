import { useEffect } from 'react'
import { CUSTOMER_TOKEN_KEY } from '../../api/client'
import { useToast } from '../../hooks/useToast'
import { GOOGLE_JUST_LOGGED_IN_KEY, GOOGLE_RETURN_PATH_KEY } from './GoogleSignInButton'

/** Mounted once at the app root. Picks up after GoogleSignInButton's
 * same-tab redirect to Google and back — the backend (customers.
 * controller.js's googleLoginCallback) lands the browser back here with
 * either ?googleLoginToken=... or ?googleLoginError=1 in the URL, since a
 * plain HTTP redirect has no other way to hand data back to the app. */
export default function GoogleLoginCallback() {
  const { showToast } = useToast()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('googleLoginToken')
    const hadError = params.get('googleLoginError')
    if (!token && !hadError) return

    const returnPath = sessionStorage.getItem(GOOGLE_RETURN_PATH_KEY) || '/'
    sessionStorage.removeItem(GOOGLE_RETURN_PATH_KEY)

    if (token) {
      localStorage.setItem(CUSTOMER_TOKEN_KEY, token)
      sessionStorage.setItem(GOOGLE_JUST_LOGGED_IN_KEY, '1')
      // A full navigation (not just setting React state) — lands back on
      // whichever page the sign-in started from, reloaded, so every
      // already-mounted component (account state, the order page's own
      // "claim this order" effect, etc.) picks up the now-logged-in
      // customer the same way it would on any other fresh page load.
      // .replace() (not .href=) so this token-bearing URL doesn't sit in
      // history as its own entry — otherwise pressing back lands back on
      // it, re-runs this effect, finds GOOGLE_RETURN_PATH_KEY already
      // cleared, and bounces to "/" instead of going back further.
      window.location.replace(returnPath)
      return
    }

    showToast('No se pudo iniciar sesión con Google')
    window.history.replaceState(null, '', returnPath)
  }, [showToast])

  return null
}
