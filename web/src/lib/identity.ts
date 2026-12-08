/**
 * Fun, temporary identities: "Mango Pim" with Pim from the Hat Squad as the avatar.
 * One per browser tab, kept for the tab's life so a reconnect keeps the same name.
 */
// The Hat Squad. (The field is still called "animal" so older saved data keeps working.)
export const ANIMALS = ["bop", "nubbin", "ollo", "fen", "pip", "zuzu", "wobb", "kiko", "sumo", "plim", "zib", "pim"] as const
export type Animal = (typeof ANIMALS)[number]

/** The animals ShareHat used before the Hat Squad, mapped to their new character. */
const LEGACY: Record<string, Animal> = { shiba: "nubbin", raccoon: "bop", ibex: "fen", buffalo: "zuzu", llama: "sumo", lion: "pip", labrador: "plim", fox: "wobb", bear: "zib", pug: "kiko", gazelle: "ollo", panda: "pim", yumi: "kiko" }
const cap0 = (s: string) => s[0].toUpperCase() + s.slice(1)
/** Upgrade a saved or received profile from an animal to its Hat Squad character, renaming "Kiwi Fox" to "Kiwi Wobb". */
export function upgradeAnimal<T extends { name: string; animal: string }>(p: T): T {
  const next = LEGACY[p.animal]
  if (!next) return p
  return { ...p, animal: next, name: p.name.replace(new RegExp(`\\b${p.animal}\\b`, "i"), cap0(next)) }
}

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
      const p = upgradeAnimal(JSON.parse(saved) as Profile)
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
  const up = upgradeAnimal({ name: o.name, animal: o.animal })
  if (!ANIMALS.includes(up.animal as Animal)) return null
  if (!/^#[0-9a-f]{6}$/i.test(o.bg)) return null
  return { name: up.name.replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, 32) || "Friend", animal: up.animal as Animal, bg: o.bg }
}
