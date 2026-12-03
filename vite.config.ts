import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// No @types/node in this project (vite.config.ts is the one file that ever
// needs these two Node globals) — a minimal local shape for each is enough
// for the one usage below, instead of pulling in a whole new dependency.
declare const process: { env: Record<string, string | undefined> }
declare class URL {
  constructor(input: string)
  hostname: string
}

// Mirrors serve.js/src/hooks/useDocumentMeta.ts's own pickSiteUrl (see
// site-url.js at the repo root for the full explanation — duplicated here
// rather than imported, since this file's tsconfig scope sits outside
// site-url.js's and src/'s). VITE_SITE_URL was set to "railway-url,real-
// domain" by mistake once already; Vite's own built-in substitution of every
// %VITE_SITE_URL% in index.html (og:url, og:image, canonical) then shipped
// that raw joined string straight into those meta tags — which a real
// customer saw firsthand as a broken, two-URLs-stuck-together link when
// sharing a product page.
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
  return real ?? candidates[0] ?? 'http://localhost:4173'
}

// Replaces the placeholder ourselves, BEFORE Vite's own substitution runs,
// with the already-sanitized value — Vite's own pass then finds no
// placeholder left to (mis)substitute.
function sanitizeSiteUrlPlaceholder(): Plugin {
  return {
    name: 'sanitize-site-url-placeholder',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const siteUrl = pickSiteUrl(process.env.VITE_SITE_URL || 'http://localhost:4173')
        return html.replaceAll('%VITE_SITE_URL%', siteUrl)
      },
    },
  }
}

// Vite's build emits the entry <script type="module"> BEFORE the extracted
// <link rel="stylesheet"> in the final index.html. A script only has to wait
// for stylesheets the parser already saw declared earlier in the document —
// with the stylesheet coming after, the module can execute (mounting React
// into #root) before the CSS has even started downloading. On a fast
// connection the gap is invisible; on a slow one the page can render fully
// unstyled for several seconds (seen in a real user's session recording:
// raw blue links, no layout, before the CSS caught up). Moving every
// stylesheet link above the module script restores the browser's
// stylesheets-block-later-scripts guarantee.
function cssBeforeScripts(): Plugin {
  return {
    name: 'css-before-scripts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const linkTagRe = /\s*<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi
        const links = html.match(linkTagRe)
        if (!links) return html

        const withoutLinks = html.replace(linkTagRe, '')
        const scriptIndex = withoutLinks.search(/<script\b[^>]*type=["']module["'][^>]*>/i)
        if (scriptIndex === -1) return html

        return withoutLinks.slice(0, scriptIndex) + links.join('') + '\n    ' + withoutLinks.slice(scriptIndex)
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), sanitizeSiteUrlPlaceholder(), cssBeforeScripts()],
  server: {
    port: 5173,
  },
})
