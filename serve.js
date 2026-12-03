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
// Unlike the backend's ADMIN_URL/FRONTEND_URL, this one is NOT a
// comma-separated multi-origin list — it's the single canonical address
// used to build the sitemap, the apex→www redirect below, and (at build
// time, via index.html's own %VITE_SITE_URL% substitution) the canonical/
// og:url meta tags. Setting it to "a,b" by mistake (e.g. pairing it with
// the raw *.up.railway.app URL the same way ADMIN_URL pairs two origins)
// silently broke all three — new URL() on the joined string took its FIRST
// scheme+host as SITE_HOSTNAME and left the rest dangling in the path,
// which both disabled the apex redirect (APEX_HOSTNAME no longer matched
// the real apex domain) and shipped an invalid canonical URL, which is
// likely exactly why Search Console started reporting "Google eligió una
// versión canónica diferente a la del usuario". Only the first
// comma-separated value is ever used here, so a future repeat of that
// mistake degrades gracefully instead of breaking all three again.
const SITE_URL = (process.env.VITE_SITE_URL || 'http://localhost:4173').split(',')[0].trim().replace(/\/$/, '')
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
  // Only an EXACT match on the bare apex hostname redirects — anything
  // else (Railway's own *.up.railway.app address included) is left alone,
  // so this can't accidentally catch Railway's internal healthcheck.
  const hostHeader = (req.headers.host || '').split(':')[0].toLowerCase()
  if (APEX_HOSTNAME && hostHeader === APEX_HOSTNAME) {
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
