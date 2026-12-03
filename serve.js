// `vite preview` (what this used to run on Railway) is explicitly not meant
// for production use — among other things, it doesn't let us set different
// cache rules for index.html vs the hashed /assets files, which caused a
// real bug on the admin app: a browser kept its OLD cached index.html (from
// a previous deploy) after a new deploy replaced dist/ entirely, so it
// asked for a CSS file whose hash no longer existed — the request fell
// through to index.html (SPA-fallback for client-side routing) and the
// browser rejected text/html where it expected a stylesheet, so NO styles
// loaded at all. index.html must always be revalidated; the hashed asset
// files never change without their filename also changing, so they're safe
// to cache aggressively and permanently.
import { createServer } from 'node:http'
import sirv from 'sirv'

const port = process.env.PORT || 8080
// Same var the client bundle reads at build time (see src/api/client.ts) —
// Railway sets real env vars for the whole container regardless of the
// VITE_ prefix, so this plain Node process can read it too at runtime.
const API_URL = process.env.VITE_API_URL || 'http://localhost:4000/api'
// This service's own default Railway-assigned address — hardcoded rather
// than read from process.env.RAILWAY_PUBLIC_DOMAIN, because that var turned
// out NOT to reliably hold this (it can resolve to whichever domain Railway
// treats as "primary" once a custom domain is attached — i.e. the REAL
// domain, not this one — which briefly made the redirect below fire for the
// real domain instead of this one, sending real visitors INTO Railway's
// address instead of away from it).
const RAILWAY_PUBLIC_HOSTNAME = 'andaryshop.up.railway.app'
// Unlike the backend's ADMIN_URL/FRONTEND_URL, this one is NOT meant to be
// a comma-separated multi-origin list — it's the single canonical address
// used to build the sitemap, both redirects below, and (at build time, via
// index.html's own %VITE_SITE_URL% substitution) the canonical/og:url meta
// tags. It was set to "a,b" by mistake once already (pairing this service's
// own Railway URL with the real domain, same pattern that DOES apply to
// ADMIN_URL) — naively taking the first comma-separated value then picked
// the Railway URL itself as "the real site" whenever that mistake put it
// first, which is exactly what caused the loop above. Explicitly skipping
// whichever segment IS this service's own Railway domain is correct
// regardless of which order the two ever end up in.
function pickSiteUrl(raw) {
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
const SITE_URL = pickSiteUrl(process.env.VITE_SITE_URL || 'http://localhost:4173')
// SITE_URL is the one canonical address (e.g. www.andaryshop.com.mx) — its
// own bare/apex version (no "www.") is also wired up as a second Railway
// custom domain so it loads over https too, but should always just forward
// visitors to the real one below instead of serving the same content again
// under a second address (duplicate-content, worse for SEO despite the
// canonical tag already pointing at SITE_URL). null when SITE_URL isn't a
// "www." host at all (local dev, or a site that never had this split).
const SITE_HOSTNAME = new URL(SITE_URL).hostname
const APEX_HOSTNAME = SITE_HOSTNAME.startsWith('www.') ? SITE_HOSTNAME.slice(4) : null

const serve = sirv('dist', {
  single: true,
  setHeaders(res, pathname) {
    res.setHeader(
      'Cache-Control',
      pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache, no-store, must-revalidate'
    )
  },
})

function escapeXml(value) {
  return value.replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[c])
}

// Regenerated at most once every 10 minutes — a sitemap doesn't need to be
// second-fresh, and this avoids hitting the backend on every single crawler
// request (Googlebot et al. fetch it often).
const SITEMAP_CACHE_MS = 10 * 60 * 1000
let sitemapCache = { xml: null, at: 0 }

async function buildSitemap() {
  const [categoriesRes, productsRes] = await Promise.all([
    fetch(`${API_URL}/categories`),
    fetch(`${API_URL}/products`),
  ])
  const categories = categoriesRes.ok ? await categoriesRes.json() : []
  const products = productsRes.ok ? await productsRes.json() : []

  const urls = [
    `${SITE_URL}/`,
    ...categories.filter((c) => c.show_in_nav && c.has_stock).map((c) => `${SITE_URL}/?categoria=${c.slug}`),
    ...products.map((p) => `${SITE_URL}/producto/${p.slug}`),
  ]

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join('\n')}
</urlset>
`
}

async function handleSitemap(res) {
  const now = Date.now()
  if (!sitemapCache.xml || now - sitemapCache.at > SITEMAP_CACHE_MS) {
    try {
      sitemapCache = { xml: await buildSitemap(), at: now }
    } catch (err) {
      console.error('[sitemap] failed to build, serving last known copy if any:', err)
      if (!sitemapCache.xml) {
        res.writeHead(502, { 'Content-Type': 'text/plain' })
        res.end('Could not generate sitemap')
        return
      }
    }
  }
  res.writeHead(200, { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=600' })
  res.end(sitemapCache.xml)
}

// Whether a visitor landing on this service's own raw *.up.railway.app
// address gets redirected to SITE_URL, same idea as the apex→www redirect
// above — an admin-flippable kill switch (Configuración) for when the real
// domain's DNS/certificate breaks, so Railway's own address can be shared
// directly without waiting on a code deploy to stop redirecting into it.
// Defaults to true (today's actual behavior) until the first successful
// fetch, and keeps the last known value if a later poll fails — a backend
// hiccup should never flip this off by accident.
let redirectRailwayDomain = true
const REDIRECT_SETTING_POLL_MS = 60 * 1000
async function refreshRedirectSetting() {
  try {
    const res = await fetch(`${API_URL}/settings/public`)
    if (!res.ok) return
    const data = await res.json()
    redirectRailwayDomain = !!data.redirectRailwayDomain
  } catch (err) {
    console.error('[settings] failed to refresh redirectRailwayDomain, keeping last known value:', err)
  }
}
refreshRedirectSetting()
setInterval(refreshRedirectSetting, REDIRECT_SETTING_POLL_MS)

function handleRobots(res) {
  const body = `User-agent: *
Allow: /
Disallow: /carrito
Disallow: /cuenta
Disallow: /pedido/

Sitemap: ${SITE_URL}/sitemap.xml
`
  res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=3600' })
  res.end(body)
}

createServer((req, res) => {
  // Only an EXACT match on either hostname redirects — anything else is
  // left alone, so this can't accidentally catch Railway's internal
  // healthcheck.
  const hostHeader = (req.headers.host || '').split(':')[0].toLowerCase()
  if (APEX_HOSTNAME && hostHeader === APEX_HOSTNAME) {
    res.writeHead(301, { Location: `${SITE_URL}${req.url}` })
    res.end()
    return
  }
  if (redirectRailwayDomain && hostHeader === RAILWAY_PUBLIC_HOSTNAME) {
    res.writeHead(301, { Location: `${SITE_URL}${req.url}` })
    res.end()
    return
  }
  const pathname = req.url.split('?')[0]
  if (pathname === '/sitemap.xml') return handleSitemap(res)
  if (pathname === '/robots.txt') return handleRobots(res)
  serve(req, res)
}).listen(port, () => {
  console.log(`Serving dist/ on port ${port}`)
})
