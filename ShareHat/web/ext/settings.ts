export const LIVE_SERVER = "https://clipboard.e204.store"
export const LOCAL_SERVER = "http://localhost:3000"

export interface ExtSettings {
  serverUrl: string
  autoCopy: boolean
  notifications: boolean
}

export function normalizeServer(url: string) {
  let clean = (url || "").trim().replace(/\/+$/, "")
  if (!clean) return LIVE_SERVER
  if (!/^https?:\/\//i.test(clean)) clean = `https://${clean}`
  return clean
}

export function loadSettings(): Promise<ExtSettings> {
  return new Promise((resolve) =>
    chrome.storage.local.get(["serverUrl", "autoCopy", "notifications"], (s) =>
      resolve({ serverUrl: normalizeServer((s.serverUrl as string) || LIVE_SERVER), autoCopy: Boolean(s.autoCopy), notifications: s.notifications === undefined ? true : Boolean(s.notifications) })
    )
  )
}

/** Custom servers need an explicit host permission (the manifest only grants ShareHat's own). */
export async function setServer(url: string): Promise<boolean> {
  const clean = normalizeServer(url)
  if (clean !== LIVE_SERVER && !clean.startsWith(LOCAL_SERVER) && !clean.startsWith("http://127.0.0.1:3000")) {
    const ok = await chrome.permissions.request({ origins: [`${new URL(clean).origin}/*`] }).catch(() => false)
    if (!ok) return false
  }
  await chrome.storage.local.set({ serverUrl: clean })
  return true
}
