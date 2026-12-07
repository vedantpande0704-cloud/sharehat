// Writes dist/web/about.html: the built index.html with the landing page's real markup,
// its own title/description/canonical, Open Graph tags and JSON-LD.
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const ssrEntry = path.join(root, 'dist/ssr/prerender.mjs')
const { render, seo, jsonLd } = await import(pathToFileURL(ssrEntry).href)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const indexPath = path.join(root, 'dist/web/index.html')
let html = readFileSync(indexPath, 'utf8')

const head = [
  `<title>${esc(seo.title)}</title>`,
  `<meta name="description" content="${esc(seo.description)}" />`,
  `<link rel="canonical" href="${seo.url}" />`,
  `<meta name="robots" content="index, follow, max-image-preview:large" />`,
  `<meta property="og:type" content="website" />`,
  `<meta property="og:site_name" content="ShareHat" />`,
  `<meta property="og:title" content="${esc(seo.title)}" />`,
  `<meta property="og:description" content="${esc(seo.description)}" />`,
  `<meta property="og:url" content="${seo.url}" />`,
  `<meta property="og:image" content="${seo.site}/logo/og-about.png" />`,
  `<meta property="og:image:width" content="1200" />`,
  `<meta property="og:image:height" content="630" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="twitter:title" content="${esc(seo.title)}" />`,
  `<meta name="twitter:description" content="${esc(seo.description)}" />`,
  `<meta name="twitter:image" content="${seo.site}/logo/og-about.png" />`,
  ...jsonLd().map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`),
].join('\n    ')

html = html
  .replace(/<title>[\s\S]*?<\/title>\s*/, '')
  .replace(/<meta name="description"[^>]*>\s*/, '')
  .replace(/<link rel="canonical"[^>]*>\s*/, '')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
  .replace('</head>', `    ${head}\n  </head>`)
  .replace(/<div id="root">[\s\S]*?<\/main><\/div>|<div id="root"><\/div>/, () => `<div id="root">${render()}</div>`)

writeFileSync(path.join(root, 'dist/web/about.html'), html)
rmSync(path.join(root, 'dist/ssr'), { recursive: true, force: true })
console.log('Prerendered dist/web/about.html', `(${Math.round(html.length / 1024)} KB)`)
