/**
 * Small sound and haptic cues, generated in code so there is nothing to download.
 * Android uses the Vibration API. iPhone Safari has no Vibration API, but toggling a
 * native switch control plays the system haptic (iOS 18+), which only works inside a tap.
 */

let ctx: AudioContext | null = null
function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      ctx = new Ctx()
    }
    if (ctx.state === "suspended") void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

// Browsers keep audio locked until the first tap; unlock it then so later nudges can play.
if (typeof window !== "undefined") {
  const unlock = () => {
    audio()
    window.removeEventListener("pointerdown", unlock)
    window.removeEventListener("keydown", unlock)
  }
  window.addEventListener("pointerdown", unlock)
  window.addEventListener("keydown", unlock)
}

/** One pitch-dropping "boop": a quick sine sweep with a fast fade. */
function boop(c: AudioContext, at: number, from: number, to: number, len: number, vol: number) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = "sine"
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + len)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(g).connect(c.destination)
  o.start(at)
  o.stop(at + len + 0.02)
}

/** Played when someone nudges you: three quick boops, in step with the vibration. */
export function nudgeSound() {
  const c = audio()
  if (!c) return
  const t = c.currentTime + 0.01
  boop(c, t, 740, 420, 0.11, 0.16)
  boop(c, t + 0.14, 740, 420, 0.11, 0.16)
  boop(c, t + 0.28, 880, 360, 0.2, 0.18)
}

/** Played when you send a nudge: one soft tick, so you know it went. */
export function nudgeSentSound() {
  const c = audio()
  if (!c) return
  boop(c, c.currentTime + 0.01, 620, 520, 0.09, 0.08)
}

let iosSwitch: HTMLLabelElement | null = null
function iosHaptic() {
  try {
    if (!iosSwitch) {
      const label = document.createElement("label")
      label.setAttribute("aria-hidden", "true")
      label.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0"
      const input = document.createElement("input")
      input.type = "checkbox"
      input.setAttribute("switch", "")
      input.tabIndex = -1
      label.appendChild(input)
      document.body.appendChild(label)
      iosSwitch = label
    }
    iosSwitch.click()
  } catch {
    /* no haptics */
  }
}

const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches

/** Vibrate on Android; on iPhone fall back to the system haptic (one tick per pulse). */
export function haptic(pattern: number | number[]) {
  if (!coarse()) return
  if ("vibrate" in navigator && navigator.vibrate(pattern)) return
  const pulses = Array.isArray(pattern) ? pattern.filter((_, i) => i % 2 === 0) : [pattern]
  let at = 0
  pulses.forEach((ms, i) => {
    setTimeout(iosHaptic, at)
    at += ms + (Array.isArray(pattern) ? pattern[i * 2 + 1] ?? 0 : 0)
  })
}
