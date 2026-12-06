import { track } from "@/lib/track"
/** Files and text handed to ShareHat from the phone's Share menu (stored by /sw.js). */
export async function takeSharedItems(): Promise<{ files: File[]; text: string } | null> {
  if (typeof indexedDB === "undefined") return null
  return new Promise((resolve) => {
    const open = indexedDB.open("sharehat-share", 1)
    open.onupgradeneeded = () => open.result.createObjectStore("inbox")
    open.onerror = () => resolve(null)
    open.onsuccess = () => {
      const tx = open.result.transaction("inbox", "readwrite")
      const store = tx.objectStore("inbox")
      const get = store.get("latest")
      get.onsuccess = () => {
        store.delete("latest")
        const v = get.result as { files?: File[]; text?: string; at?: number } | undefined
        resolve(v && Date.now() - (v.at ?? 0) < 10 * 60_000 ? { files: v.files ?? [], text: v.text ?? "" } : null)
      }
      get.onerror = () => resolve(null)
    }
  })
}

if (typeof window !== "undefined") window.addEventListener("appinstalled", () => track("install"))

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "chrome-extension:") return
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}))
}
