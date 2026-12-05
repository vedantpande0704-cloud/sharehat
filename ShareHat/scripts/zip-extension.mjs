// Packs dist/extension into public/downloads/sharehat-extension.zip for the download page.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { zipSync } from 'fflate'

const root = 'dist/extension'
const files = {}
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else files[`sharehat-extension/${relative(root, p).split('\\').join('/')}`] = readFileSync(p)
  }
}
walk(root)
mkdirSync('public/downloads', { recursive: true })
writeFileSync('public/downloads/sharehat-extension.zip', zipSync(files, { level: 9 }))
console.log(`Packed ${Object.keys(files).length} files → public/downloads/sharehat-extension.zip`)
