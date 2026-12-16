import { cn } from "../lib/utils"

/** A short code shown as tiles, split in half so it is easy to read aloud. */
export function CodeTiles({ code, length = 6, size = "lg", className }: { code: string; length?: number; size?: "sm" | "md" | "lg"; className?: string }) {
  const chars = (code || "").padEnd(length, "·").slice(0, length).split("")
  const tile = { sm: "h-10 w-8 text-lg rounded-lg", md: "h-13 flex-1 text-2xl rounded-xl", lg: "h-15 w-12 text-[28px] rounded-2xl" }[size]
  const half = Math.ceil(length / 2)
  return (
    <div className={cn("tabular flex items-center gap-1.5", className)} aria-label={code ? `Code ${code.split("").join(" ")}` : "Creating a code"} role="img">
      {chars.map((c, i) => (
        <span key={i} aria-hidden className={cn("flex items-center justify-center bg-muted font-semibold", tile, i === half && "ml-2", !code && "animate-pulse text-muted-foreground")}>
          {c}
        </span>
      ))}
    </div>
  )
}
