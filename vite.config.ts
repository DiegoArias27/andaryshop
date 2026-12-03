import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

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
  plugins: [react(), cssBeforeScripts()],
  server: {
    port: 5173,
  },
})
