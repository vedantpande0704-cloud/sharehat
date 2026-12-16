import { motion, useReducedMotion } from "motion/react"
import { cn } from "../lib/utils"

/**
 * Material 3–style expressive shapes (cookie, flower, clover, sunny, burst…), generated from one polar
 * formula with the same number of points, so any shape can morph smoothly into any other.
 */
export type ShapeName = "circle" | "cookie" | "flower" | "clover" | "sunny" | "burst" | "gem" | "puffy"

const SPEC: Record<ShapeName, { n: number; a: number; sharp?: number }> = {
  circle: { n: 1, a: 0 },
  cookie: { n: 7, a: 0.08 },
  flower: { n: 6, a: 0.17 },
  clover: { n: 4, a: 0.22 },
  sunny: { n: 8, a: 0.1, sharp: 0.6 },
  burst: { n: 12, a: 0.07, sharp: 0.5 },
  gem: { n: 4, a: 0.06 },
  puffy: { n: 3, a: 0.12 },
}

const POINTS = 96
const cache = new Map<ShapeName, string>()
export function shapePath(name: ShapeName, size = 24) {
  const key = name
  if (size === 24 && cache.has(key)) return cache.get(key)!
  const { n, a, sharp } = SPEC[name]
  const c = size / 2
  const R = size / 2 / (1 + a)
  let d = ""
  for (let i = 0; i < POINTS; i++) {
    const t = (i / POINTS) * Math.PI * 2
    let w = Math.cos(n * t)
    if (sharp) w = Math.sign(w) * Math.pow(Math.abs(w), sharp)
    const r = R * (1 + a * w)
    const x = c + r * Math.cos(t - Math.PI / 2)
    const y = c + r * Math.sin(t - Math.PI / 2)
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`
  }
  d += "Z"
  if (size === 24) cache.set(key, d)
  return d
}

/** A shape that morphs when `shape` changes and can spin slowly while something is happening. */
export function Shape({ shape, spin, size = 14, className, fill = "currentColor" }: { shape: ShapeName; spin?: "slow" | "fast"; size?: number; className?: string; fill?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden
      className={cn("shrink-0", className)}
      animate={spin && !reduce ? { rotate: 360 } : { rotate: 0 }}
      transition={spin && !reduce ? { repeat: Infinity, ease: "linear", duration: spin === "fast" ? 2.2 : 7 } : { duration: 0.3 }}
    >
      <motion.path initial={false} animate={{ d: shapePath(shape) }} transition={{ type: "spring", stiffness: 260, damping: 22 }} fill={fill} />
    </motion.svg>
  )
}
