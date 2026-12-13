import { useEffect, useRef } from "react"

type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number; a: number }

/** Light snowfall drawn on one canvas. Never blocks clicks; pauses in background tabs; stills for reduced motion. */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let w = 0,
      h = 0,
      raf = 0,
      last = 0
    let flakes: Flake[] = []

    const make = (y?: number): Flake => {
      const r = 1 + Math.random() * 2.6
      return { x: Math.random() * w, y: y ?? Math.random() * h, r, vy: 18 + r * 14, drift: 10 + Math.random() * 18, phase: Math.random() * Math.PI * 2, a: 0.45 + Math.random() * 0.45 }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(110, (w * h) / 16000))
      flakes = Array.from({ length: n }, () => make())
      if (reduced) draw(0)
    }

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h)
      const dark = document.documentElement.classList.contains("theme-dark")
      ctx.fillStyle = dark ? "#ffffff" : "#bcd6ee"
      ctx.shadowColor = dark ? "rgba(0,0,0,0)" : "rgba(60,100,140,0.35)"
      ctx.shadowBlur = dark ? 0 : 2
      for (const f of flakes) {
        f.phase += dt * 0.9
        f.y += f.vy * dt
        f.x += Math.sin(f.phase) * f.drift * dt
        if (f.y - f.r > h) Object.assign(f, make(-f.r * 2))
        if (f.x < -10) f.x = w + 10
        if (f.x > w + 10) f.x = -10
        ctx.globalAlpha = f.a
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    const tick = (t: number) => {
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0
      last = t
      draw(dt)
      raf = requestAnimationFrame(tick)
    }

    const onVis = () => {
      cancelAnimationFrame(raf)
      last = 0
      if (!document.hidden && !reduced) raf = requestAnimationFrame(tick)
    }

    resize()
    window.addEventListener("resize", resize)
    document.addEventListener("visibilitychange", onVis)
    if (!reduced) raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
      document.removeEventListener("visibilitychange", onVis)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[5] h-full w-full" />
}
