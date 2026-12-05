import type { Animal, Profile } from "@/lib/identity"
import { cn } from "@/lib/utils"

// Bundled by Vite so the avatars work on the site, the static build and the extension alike.
const files = import.meta.glob<string>("../../assets/avatars/*.webp", { eager: true, import: "default", query: "?url" })
const SRC = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split("/").pop()!.replace(".webp", ""), url])) as Record<Animal, string>

export function Avatar({ profile, size = 32, className, ring }: { profile: Profile; size?: number; className?: string; ring?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 overflow-hidden rounded-full", ring && "ring-2 ring-white", className)} style={{ width: size, height: size, background: profile.bg }}>
      <img src={SRC[profile.animal]} alt={profile.name} width={size} height={size} className="size-full object-cover" draggable={false} decoding="async" />
    </span>
  )
}
