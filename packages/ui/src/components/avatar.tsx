import { cn } from "../lib/utils"

/** A round character avatar on its own pastel backdrop (Hat Squad in ShareHat). */
export function Avatar({ src, name, bg = "var(--muted)", size = 32, ring, className }: { src?: string; name: string; bg?: string; size?: number; ring?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold", ring && "ring-2 ring-background", className)} style={{ width: size, height: size, background: bg }}>
      {src ? <img src={src} alt={name} width={size} height={size} className="size-full object-cover" draggable={false} decoding="async" /> : <span aria-label={name}>{name.slice(0, 1).toUpperCase()}</span>}
    </span>
  )
}
