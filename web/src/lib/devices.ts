import { upgradeAnimal } from "@/lib/identity"
import type { Profile } from "@/lib/identity"

/** A device you chose to remember, for one-tap connect next time. Kept only on this device. */
export interface KnownDevice {
  pairId: string
  name: string
  animal: Profile["animal"]
  bg: string
  device: string
  savedAt: number
  /** Your own name for it ("My laptop", "Mom's phone"). Kept only on this device. */
  label?: string
}

/** What to call a remembered device: your name for it, or its fun name. */
export const deviceTitle = (d: Pick<KnownDevice, "name" | "label">) => d.label?.trim() || d.name

const ID_KEY = "sharehat.deviceId"
const LIST_KEY = "sharehat.devices"
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")

/** A random id for this browser, never sent anywhere except to devices you connect with. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(ID_KEY)
    if (!id || !/^[a-f0-9]{32}$/.test(id)) {
      id = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
      localStorage.setItem(ID_KEY, id)
    }
    return id
  } catch {
    return "0".repeat(32)
  }
}

async function sha(text: string) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
}
/** Both devices compute the same id from their two device ids; the server only ever sees this hash. */
export async function pairIdFor(a: string, b: string) {
  return (await sha([a, b].sort().join(":") + ":sharehat-pair")).slice(0, 32)
}
/** Which side of a pair this browser is (so two tabs of one device don't "find" each other). */
export async function mySide() {
  return (await sha(deviceId() + ":side")).slice(0, 8)
}

export function loadDevices(): KnownDevice[] {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY) || "[]")
    return Array.isArray(list) ? list.filter((d) => d && typeof d.pairId === "string" && /^[a-f0-9]{32}$/.test(d.pairId)).map((d) => (typeof d.animal === "string" && typeof d.name === "string" ? upgradeAnimal(d) : d)).slice(0, 20) : []
  } catch {
    return []
  }
}
export function saveDevices(list: KnownDevice[]) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(list.slice(0, 20)))
  } catch {
    /* ignore */
  }
}
