// Writes one HTML file per info page into dist/web (about.html, how-it-works.html, …, 404.html):
// the built index.html with the page's real markup, its own title/description/canonical,
// Open Graph tags and JSON-LD. The server sends these for their routes.
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const ssrEntry = path.join(root, 'dist/ssr/prerender.mjs')
const { pages } = await import(pathToFileURL(ssrEntry).href)

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const base = readFileSync(path.join(root, 'dist/web/index.html'), 'utf8')

for (const page of pages()) {
  const { seo } = page
  const head = [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    seo.noindex ? '' : `<link rel="canonical" href="${seo.url}" />`,
    `<meta name="robots" content="${seo.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="ShareHat" />`,
    `<meta property="og:title" content="${esc(seo.title)}" />`,
    `<meta property="og:description" content="${esc(seo.description)}" />`,
    seo.noindex ? '' : `<meta property="og:url" content="${seo.url}" />`,
    `<meta property="og:image" content="${seo.site}/logo/og-about.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(seo.title)}" />`,
    `<meta name="twitter:description" content="${esc(seo.description)}" />`,
    `<meta name="twitter:image" content="${seo.site}/logo/og-about.png" />`,
    ...page.jsonLd.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`),
  ].filter(Boolean).join('\n    ')

  const html = base
    // Drop the homepage's own head tags so each page has exactly one of each.
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/<meta name="description"[^>]*>\s*/, '')
    .replace(/<link rel="canonical"[^>]*>\s*/, '')
    .replace(/<meta (property="og:|name="twitter:)[^>]*>\s*/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
    .replace('</head>', `    ${head}\n  </head>`)
    .replace(/<div id="root">[\s\S]*?<\/main><\/div>|<div id="root"><\/div>/, () => `<div id="root">${page.html}</div>`)

  writeFileSync(path.join(root, 'dist/web', page.file), html)
  console.log(`Prerendered dist/web/${page.file}`, `(${Math.round(html.length / 1024)} KB)`)
}
rmSync(path.join(root, 'dist/ssr'), { recursive: true, force: true })
