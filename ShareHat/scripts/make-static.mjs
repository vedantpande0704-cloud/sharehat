// Finishes dist/static: classic <script> tags (file:// blocks ES modules), relative
// asset paths, an editable config.js, and the logo / extension ZIP next to index.html.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const out = 'dist/static'
let html = readFileSync(`${out}/index.html`, 'utf8')
html = html
  .replace(/<script type="module" crossorigin src="\.\/app\.js"><\/script>/, '')
  .replace(/ crossorigin/g, '')
  .replace(/href="\/logo\//g, 'href="logo/')
  .replace(/href="\/manifest\.json"/, 'href="manifest.json"')
  .replace(/\s*<link rel="canonical"[^>]*>/, '')
  .replace('</body>', '  <script src="config.js"></script>\n    <script defer src="app.js"></script>\n  </body>')
writeFileSync(`${out}/index.html`, html)

writeFileSync(`${out}/config.js`, `// ShareHat: where the signaling server is.
// Pairing needs this server to introduce the two devices (your files never go through it).
//
//   Running the Node server yourself (npm start)?  use "http://localhost:3000"
//   Using your deployed site?                      use "https://clipboard.e204.store"
//
window.SHAREHAT_SERVER = "${(process.env.SHAREHAT_SERVER || "http://localhost:3000").replace(/"/g, "")}";
`)

mkdirSync(`${out}/logo`, { recursive: true })
cpSync('public/logo/logo.svg', `${out}/logo/logo.svg`)
cpSync('public/manifest.json', `${out}/manifest.json`)
if (existsSync('public/downloads/sharehat-extension.zip')) {
  mkdirSync(`${out}/downloads`, { recursive: true })
  cpSync('public/downloads/sharehat-extension.zip', `${out}/downloads/sharehat-extension.zip`)
}
console.log('Static site ready → dist/static (open index.html)')
