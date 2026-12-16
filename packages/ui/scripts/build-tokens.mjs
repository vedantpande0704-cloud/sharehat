// Generates CSS and TypeScript from tokens/tokens.json (the single source).
// Run: node scripts/build-tokens.mjs
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const T = JSON.parse(fs.readFileSync(path.join(root, "tokens/tokens.json"), "utf8"))
const head = (what) => `/* @sharehat/ui — ${what}. Generated from tokens/tokens.json; do not edit by hand. */\n`
const val = (v) => (typeof v === "string" && v.startsWith("{") ? `var(--${v.slice(1, -1)})` : v)

const colors = T.color.tokens
const brandNames = colors.filter((t) => !String(t.value.light).startsWith("{")).map((t) => t.name)
const aliasTokens = colors.filter((t) => String(t.value.light).startsWith("{"))

// 1. tokens.css — every token as a CSS variable. Light on :root, dark on .theme-dark / [data-theme="dark"].
let css = head("design tokens (ShareHat theme, light + dark)")
css += ":root {\n  color-scheme: light;\n"
for (const t of colors) css += `  --${t.name}: ${val(t.value.light)};\n`
for (const fam of ["spacing", "radius", "shadow"]) for (const t of T[fam].tokens) css += `  --${t.name}: ${t.value};\n`
css += `  --font-sans: ${T.type.families.sans};\n`
for (const g of T.type.groups)
  for (const s of g.styles) {
    css += `  --text-${s.name}: ${s.fontSize};\n  --text-${s.name}--line-height: ${s.lineHeight};\n  --text-${s.name}--font-weight: ${s.fontWeight};\n`
    if (s.letterSpacing) css += `  --text-${s.name}--letter-spacing: ${s.letterSpacing};\n`
  }
css += "  --duration-fast: 150ms;\n  --duration-base: 300ms;\n  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);\n}\n\n"
css += ':root.theme-dark,\n[data-theme="dark"] {\n  color-scheme: dark;\n'
for (const t of colors) if (t.value.dark !== t.value.light || String(t.value.dark).startsWith("{")) css += `  --${t.name}: ${val(t.value.dark)};\n`
css += "}\n\n@media (prefers-reduced-motion: reduce) {\n  :root {\n    --duration-fast: 0.01ms;\n    --duration-base: 0.01ms;\n  }\n}\n"
fs.writeFileSync(path.join(root, "css/tokens.css"), css)

// 2. theme.css — Tailwind v4 mapping so utilities like bg-primary, text-muted-foreground, rounded-2xl exist.
let tw = head("Tailwind v4 theme mapping") + "@theme inline {\n  --font-sans: var(--font-sans);\n"
for (const t of colors) tw += `  --color-${t.name}: var(--${t.name});\n`
tw += "  --radius-sm: var(--radius-sm);\n  --radius-md: var(--radius-md);\n  --radius-lg: var(--radius-lg);\n  --radius-xl: var(--radius-xl);\n  --radius-2xl: var(--radius-2xl);\n  --radius-3xl: var(--radius-3xl);\n"
for (const t of T.shadow.tokens) tw += `  --shadow-${t.name.replace("shadow-", "")}: var(--${t.name});\n`
for (const g of T.type.groups) for (const s of g.styles) tw += `  --text-${s.name}: var(--text-${s.name});\n  --text-${s.name}--line-height: var(--text-${s.name}--line-height);\n`
tw += "}\n\n@layer base {\n  *, ::before, ::after {\n    border-color: var(--border);\n    outline-color: color-mix(in srgb, var(--ring) 40%, transparent);\n  }\n  body {\n    font-family: var(--font-sans);\n    font-feature-settings: \"cv11\", \"ss01\";\n    -webkit-font-smoothing: antialiased;\n  }\n  button:not(:disabled), [role=\"button\"]:not(:disabled) {\n    cursor: pointer;\n  }\n}\n\n@layer utilities {\n  .bg-shell {\n    background: linear-gradient(180deg, var(--shell-top) 0%, var(--shell-mid) 38%, var(--shell-bottom) 100%);\n  }\n  .tabular {\n    font-variant-numeric: tabular-nums;\n  }\n}\n"
fs.writeFileSync(path.join(root, "css/theme.css"), tw)

// 3. A template for a sister product's brand theme: the brand values to replace. Role aliases follow automatically.
let tpl = head("brand theme template. Copy to themes/<brand>.css and fill every value") + ':root[data-brand="your-brand"] {\n'
for (const n of brandNames) tpl += `  --${n}: /* ${colors.find((t) => t.name === n).value.light} in ShareHat */;\n`
tpl += '}\n:root[data-brand="your-brand"].theme-dark,\n[data-brand="your-brand"] [data-theme="dark"] {\n'
for (const n of brandNames) if (colors.find((t) => t.name === n).value.dark !== colors.find((t) => t.name === n).value.light) tpl += `  --${n}: /* ${colors.find((t) => t.name === n).value.dark} in ShareHat */;\n`
tpl += "}\n"
fs.writeFileSync(path.join(root, "css/themes/_template.css"), tpl)

// 4. tokens.ts — the same values for JS (charts, canvas, emails).
const out = {
  color: Object.fromEntries(colors.map((t) => [t.name, { light: t.value.light, dark: t.value.dark }])),
  space: Object.fromEntries(T.spacing.tokens.map((t) => [t.name, t.value])),
  radius: Object.fromEntries(T.radius.tokens.map((t) => [t.name, t.value])),
  shadow: Object.fromEntries(T.shadow.tokens.map((t) => [t.name, t.value])),
  text: Object.fromEntries(T.type.groups.flatMap((g) => g.styles.map((s) => [s.name, s]))),
  fontFamily: T.type.families.sans,
}
fs.writeFileSync(path.join(root, "src/tokens.ts"), `// Generated from tokens/tokens.json; do not edit by hand.\nexport const tokens = ${JSON.stringify(out, null, 2)} as const\nexport type ColorToken = keyof typeof tokens.color\n`)
console.log(`tokens: ${colors.length} colours (${aliasTokens.length} role aliases), ${T.type.groups.reduce((a, g) => a + g.styles.length, 0)} text styles`)
