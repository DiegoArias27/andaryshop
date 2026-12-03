// Shared by serve.js (runtime redirect/sitemap) and vite.config.ts (the
// build-time %VITE_SITE_URL% substitution in index.html's canonical/og:url
// tags) — one definition of "which Railway hostname is NOT the real site",
// so a VITE_SITE_URL set to "railway-url,real-domain" by mistake degrades
// the same way in both places instead of only the one that happened to get
// fixed first.
export const RAILWAY_PUBLIC_HOSTNAME = 'andaryshop.up.railway.app'

/** Picks the one real site URL out of VITE_SITE_URL's raw value — handles
 * the accidental "a,b" case (this service's own Railway URL paired with the
 * real domain, same pattern that's valid for the backend's ADMIN_URL/
 * FRONTEND_URL but not for this one) by explicitly excluding whichever
 * comma-separated segment is the Railway hostname, regardless of which
 * order the two come in. */
export function pickSiteUrl(raw) {
  const candidates = raw
    .split(',')
    .map((v) => v.trim().replace(/\/$/, ''))
    .filter(Boolean)
  const real = candidates.find((v) => {
    try {
      return new URL(v).hostname.toLowerCase() !== RAILWAY_PUBLIC_HOSTNAME
    } catch {
      return false
    }
  })
  return real ?? candidates[0] ?? 'http://localhost:4173'
}
