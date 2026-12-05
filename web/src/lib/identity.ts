/**
 * Fun, temporary identities: "Mango Raccoon" with the raccoon avatar.
 * One per browser tab, kept for the tab's life so a reconnect keeps the same name.
 */
export const ANIMALS = ["shiba", "raccoon", "ibex", "buffalo", "llama", "lion", "labrador", "fox", "bear", "pug", "gazelle", "panda"] as const
export type Animal = (typeof ANIMALS)[number]

export const FRUITS = [
  { name: "Mango", bg: "#FFD98A" },
  { name: "Kiwi", bg: "#CFE9A8" },
  { name: "Peach", bg: "#FFD5C2" },
  { name: "Berry", bg: "#E2D3FF" },
  { name: "Lime", bg: "#DDF3B8" },
  { name: "Plum", bg: "#EBCDF2" },
  { name: "Cherry", bg: "#FFCDD3" },
  { name: "Papaya", bg: "#FFDFB5" },
  { name: "Lychee", bg: "#FCE1E8" },
  { name: "Melon", bg: "#CFF0DA" },
  { name: "Coconut", bg: "#EDE0CF" },
  { name: "Blueberry", bg: "#D3E3FF" },
] as const

export interface Profile {
  name: string
  animal: Animal
  bg: string
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

function fromSeed(seed: number): Profile {
  const f = FRUITS[seed % FRUITS.length]
  const a = ANIMALS[Math.floor(seed / FRUITS.length) % ANIMALS.length]
  return { name: `${f.name} ${cap(a)}`, animal: a, bg: f.bg }
}

/** Stable profile for any string (used when the other side runs an older version). */
export function profileFromString(s: string): Profile {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return fromSeed(Math.abs(h))
}

let mine: Profile | null = null
export function myProfile(): Profile {
  if (mine) return mine
  try {
    const saved = sessionStorage.getItem("sharehat.profile")
    if (saved) {
      const p = JSON.parse(saved) as Profile
      if (ANIMALS.includes(p.animal) && p.name && p.bg) return (mine = p)
    }
  } catch {
    /* storage blocked */
  }
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  mine = fromSeed(seed)
  try {
    sessionStorage.setItem("sharehat.profile", JSON.stringify(mine))
  } catch {
    /* ignore */
  }
  return mine
}

/** Accept a profile from the network only if it is well-formed. */
export function sanitizeProfile(p: unknown): Profile | null {
  if (!p || typeof p !== "object") return null
  const o = p as Record<string, unknown>
  if (typeof o.name !== "string" || typeof o.animal !== "string" || typeof o.bg !== "string") return null
  if (!ANIMALS.includes(o.animal as Animal)) return null
  if (!/^#[0-9a-f]{6}$/i.test(o.bg)) return null
  return { name: o.name.replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, 32) || "Friend", animal: o.animal as Animal, bg: o.bg }
}
