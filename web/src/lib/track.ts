/**
 * Anonymous step counts: each call adds 1 to a daily total on the server. No IDs, no cookies,
 * nothing about what is typed or sent. Only names on this list are accepted (the server checks too).
 */
const ALLOWED = new Set([
  "connect-failed", "route-direct", "route-relay", "first-text", "first-file", "otp", "secret",
  "voice-note", "doodle", "poll", "vote", "reaction", "nudge", "folder", "resume", "remember-device",
  "install", "share-in", "hindi", "dark-mode", "winter-theme", "zip-all", "landing-cta", "msg-blocked", "msg-warned", "file-done",
])
const once = new Set<string>()

export function track(name: string, opts?: { once?: boolean }) {
  if (!ALLOWED.has(name) || typeof window === "undefined" || !/^https?:$/.test(location.protocol)) return
  if (opts?.once) {
    if (once.has(name)) return
    once.add(name)
  }
  try {
    const body = JSON.stringify({ e: name })
    if (!navigator.sendBeacon?.("/api/e", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/e", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {})
    }
  } catch {
    /* counting never gets in the way */
  }
}
