import { useEffect, useRef } from "react"
import type { SessionState, TimelineItem } from "@/session/engine"

/** A soft two-note ping, generated so there's no audio file to load. */
function ping() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const g = ctx.createGain()
    g.connect(ctx.destination)
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    for (const [f, t] of [[880, 0], [1320, 0.09]] as const) {
      const o = ctx.createOscillator()
      o.type = "sine"
      o.frequency.value = f
      o.connect(g)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.25)
    }
    setTimeout(() => ctx.close(), 600)
  } catch {
    /* no audio */
  }
}

function describe(i: TimelineItem, fallback: string): { who: string; body: string } | null {
  const who = ("fromProfile" in i && i.fromProfile?.name) || fallback
  if (i.kind === "text") return { who, body: i.otp ? "Sent you a one-time code" : i.text.slice(0, 120) }
  if (i.kind === "file") return { who, body: i.name.startsWith("Voice note") ? "Sent a voice note" : `Sent ${i.name}` }
  if (i.kind === "poll") return { who, body: `Poll: ${i.question.slice(0, 100)}` }
  if (i.kind === "secret") return { who, body: "Sent you a secret" }
  if (i.kind === "system" && /nudged you/.test(i.text)) return { who, body: "Nudged you" }
  return null
}

/**
 * While ShareHat is in the background: flash the tab title with a count, play a soft ping,
 * and (if allowed) show a system notification. Nothing about secrets or codes is shown.
 */
export function useAttention(state: SessionState) {
  const seen = useRef(new Set(state.items.map((i) => i.id)))
  const unread = useRef(0)
  const flash = useRef<ReturnType<typeof setInterval> | null>(null)
  const base = useRef(document.title)

  useEffect(() => {
    const fresh = state.items.filter((i) => !seen.current.has(i.id))
    fresh.forEach((i) => seen.current.add(i.id))
    if (document.visibilityState === "visible") return
    const incoming = fresh.filter((i) => (i.kind === "system" ? /nudged you/.test(i.text) : i.dir === "in"))
    if (!incoming.length) return
    unread.current += incoming.length
    // Nudges have their own sound (played by the app page), so only ping for other items.
    if (state.prefs.sound && incoming.some((i) => !(i.kind === "system" && /nudged you/.test(i.text)))) ping()
    const last = describe(incoming[incoming.length - 1], state.peerProfile?.name ?? "ShareHat")
    if (last && state.prefs.notify && "Notification" in window && Notification.permission === "granted") {
      try {
        const n = new Notification(last.who, { body: last.body, icon: "/logo/icon-192.png", tag: "sharehat", silent: true })
        n.onclick = () => (window.focus(), n.close())
      } catch {
        /* some browsers only allow notifications from a service worker */
      }
    }
    if (!flash.current) {
      base.current = document.title
      let on = false
      flash.current = setInterval(() => {
        on = !on
        document.title = on ? `(${unread.current}) New in ShareHat` : base.current
      }, 1100)
    }
  }, [state.items, state.prefs.sound, state.prefs.notify, state.peerProfile])

  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible") return
      unread.current = 0
      if (flash.current) clearInterval(flash.current)
      flash.current = null
      document.title = base.current
    }
    document.addEventListener("visibilitychange", back)
    return () => document.removeEventListener("visibilitychange", back)
  }, [])
}

/** Ask once, from a click. Returns whether notifications are now allowed. */
export async function askNotifications(): Promise<boolean> {
  if (!("Notification" in window)) return false
  if (Notification.permission === "granted") return true
  if (Notification.permission === "denied") return false
  return (await Notification.requestPermission()) === "granted"
}
