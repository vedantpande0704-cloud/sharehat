/**
 * Hindi for the app, without touching every component: the English UI is the source, and while Hindi is on
 * a translator swaps visible text and labels in place (and puts the English back when you switch).
 * Anything inside translate="no" (messages, file names, poll answers, codes) is never touched.
 */
export type Lang = "en" | "hi"
const KEY = "sharehat.lang"

export function getLang(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === "hi" || v === "en") return v
  } catch {
    /* private mode */
  }
  return typeof navigator !== "undefined" && /^hi\b/i.test(navigator.language) ? "hi" : "en"
}

const listeners = new Set<() => void>()
export const subscribeLang = (f: () => void) => (listeners.add(f), () => void listeners.delete(f))
export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f())
}

// ───────────────────────────── Live translator ─────────────────────────────
const ATTRS = ["aria-label", "placeholder", "title", "aria-description"]
let translate: (raw: string) => string | null = () => null
const textOrig = new Map<Text, { en: string; hi: string }>()
const attrOrig = new Map<Element, Record<string, { en: string; hi: string }>>()
let observer: MutationObserver | null = null

const skip = (el: Element | null) => !!el?.closest('[translate="no"], script, style, code, [contenteditable="true"]')

function doText(n: Text) {
  if (skip(n.parentElement)) return
  const cur = n.nodeValue ?? ""
  const known = textOrig.get(n)
  if (known && cur === known.hi) return
  const hi = translate(cur)
  if (hi === null) return void (known && textOrig.delete(n))
  if (textOrig.size > 4000) for (const k of textOrig.keys()) if (!k.isConnected) textOrig.delete(k)
  textOrig.set(n, { en: cur, hi })
  n.nodeValue = hi
}
function doAttr(el: Element, a: string) {
  if (skip(el)) return
  const cur = el.getAttribute(a)
  if (cur === null) return
  const rec = attrOrig.get(el) ?? {}
  if (rec[a] && cur === rec[a].hi) return
  const hi = translate(cur)
  if (hi === null) return
  rec[a] = { en: cur, hi }
  attrOrig.set(el, rec)
  el.setAttribute(a, hi)
}
function walk(root: Node) {
  if (root.nodeType === 3) return doText(root as Text)
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return
  if (root.nodeType === 1) for (const a of ATTRS) if ((root as Element).hasAttribute(a)) doAttr(root as Element, a)
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === 3) doText(n as Text)
    else for (const a of ATTRS) if ((n as Element).hasAttribute(a)) doAttr(n as Element, a)
  }
}

let loading: Promise<void> | null = null
let wanted = false
export async function startTranslating() {
  wanted = true
  if (observer || typeof document === "undefined") return
  loading ??= import("./i18n-dict").then((m) => void (translate = m.translate))
  await loading
  if (!wanted || observer) return
  document.documentElement.lang = "hi"
  walk(document.documentElement)
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target as Text)
      else if (m.type === "attributes" && m.attributeName) doAttr(m.target as Element, m.attributeName)
      else m.addedNodes.forEach(walk)
    }
  })
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}

export function stopTranslating() {
  wanted = false
  observer?.disconnect()
  observer = null
  if (typeof document === "undefined") return
  document.documentElement.lang = "en"
  for (const [n, v] of textOrig) if (n.isConnected && n.nodeValue === v.hi) n.nodeValue = v.en
  for (const [el, rec] of attrOrig) for (const [a, v] of Object.entries(rec)) if (el.isConnected && el.getAttribute(a) === v.hi) el.setAttribute(a, v.en)
  textOrig.clear()
  attrOrig.clear()
}
