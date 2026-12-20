import { useEffect } from "react"

/**
 * Keep the screen on while files are moving. Phones dim and lock after a minute or so, and a
 * locked phone pauses the tab, which drops the connection mid-transfer.
 * The browser releases the lock whenever the tab is hidden, so take it again when it comes back.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock
    if (!active || !wl) return
    let lock: { release(): Promise<void> } | null = null
    let stopped = false
    const take = () => {
      if (stopped || document.visibilityState !== "visible") return
      wl.request("screen").then(
        (l) => {
          if (stopped) void l.release().catch(() => {})
          else lock = l
        },
        () => {
          /* not allowed here (e.g. low battery mode); the transfer still works */
        },
      )
    }
    take()
    document.addEventListener("visibilitychange", take)
    return () => {
      stopped = true
      document.removeEventListener("visibilitychange", take)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
