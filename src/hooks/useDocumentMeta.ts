import { useEffect } from 'react'

const SITE_NAME = 'ANDARY SHOP'

// Mirrors serve.js/vite.config.ts's own pickSiteUrl (see site-url.js at the
// repo root — not imported directly since that file sits outside src/'s own
// TS project root) — VITE_SITE_URL was set to "railway-url,real-domain" by
// mistake once already, which a customer saw firsthand as a broken,
// two-URLs-stuck-together link when sharing a product page (this hook is
// what sets a product/category page's own canonical/og:url on every
// client-side route change, since there's no server-side rendering here).
function pickSiteUrl(raw: string): string {
  const candidates = raw
    .split(',')
    .map((v) => v.trim().replace(/\/$/, ''))
    .filter(Boolean)
  const real = candidates.find((v) => {
    try {
      return new URL(v).hostname.toLowerCase() !== 'andaryshop.up.railway.app'
    } catch {
      return false
    }
  })
  return real ?? candidates[0] ?? ''
}

const SITE_URL = pickSiteUrl(import.meta.env.VITE_SITE_URL ?? '')
const DEFAULT_IMAGE = `${SITE_URL}/favicon-navideno.png`

function setMeta(selector: string, attr: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    const [, attrName, attrValue] = selector.match(/\[(\w+)="([^"]+)"\]/) ?? []
    if (attrName && attrValue) el.setAttribute(attrName, attrValue)
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/** Sets the page's <title>, meta description, Open Graph/Twitter card tags,
 * and canonical link — this app has no server-side rendering, so these are
 * only ever right by the time a crawler that executes JS reads them (which
 * Google does; not every search engine does as reliably). `path` is the
 * route path (e.g. "/producto/mi-playera") used to build the canonical and
 * og:url — always pass it rather than reading location directly, so this
 * stays easy to test/reason about. */
export function useDocumentMeta({
  title,
  description,
  image,
  path,
  type = 'website',
}: {
  title: string
  description: string
  image?: string | null
  path: string
  type?: 'website' | 'product'
}) {
  useEffect(() => {
    const fullTitle = title === SITE_NAME ? title : `${title} — ${SITE_NAME}`
    document.title = fullTitle

    setMeta('meta[name="description"]', 'content', description)

    const url = SITE_URL ? `${SITE_URL}${path}` : undefined
    const resolvedImage = image || DEFAULT_IMAGE

    setMeta('meta[property="og:title"]', 'content', fullTitle)
    setMeta('meta[property="og:description"]', 'content', description)
    setMeta('meta[property="og:type"]', 'content', type)
    setMeta('meta[property="og:site_name"]', 'content', SITE_NAME)
    if (url) setMeta('meta[property="og:url"]', 'content', url)
    if (resolvedImage) setMeta('meta[property="og:image"]', 'content', resolvedImage)

    setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image')
    setMeta('meta[name="twitter:title"]', 'content', fullTitle)
    setMeta('meta[name="twitter:description"]', 'content', description)
    if (resolvedImage) setMeta('meta[name="twitter:image"]', 'content', resolvedImage)

    if (url) setLink('canonical', url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, image, path, type])
}
