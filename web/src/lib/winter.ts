// Winter theme: icy colours + falling snow. Off by default, remembered per device.
const KEY = "sharehat.winter"
const subs = new Set<() => void>()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1"
  } catch {
    return false
  }
}

let on = typeof window !== "undefined" ? read() : false

function apply() {
  if (typeof document !== "undefined") document.documentElement.classList.toggle("theme-winter", on)
}
apply()

export function isWinter() {
  return on
}

export function setWinter(next: boolean) {
  on = next
  try {
    localStorage.setItem(KEY, next ? "1" : "0")
  } catch {
    /* private mode: still works for this visit */
  }
  apply()
  subs.forEach((f) => f())
}

export function subscribeWinter(f: () => void) {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}
