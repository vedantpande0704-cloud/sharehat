import { cn } from "@/lib/utils"

/** The pairing code as tiles, split 3·3 so it's easy to read aloud. */
export function CodeTiles({ code, size = "lg", className }: { code: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const chars = (code || "······").padEnd(6, "·").split("")
  const tile = {
    sm: "h-10 w-8 text-lg rounded-lg",
    md: "h-13 flex-1 text-2xl rounded-xl",
    lg: "h-15 w-12 text-[28px] rounded-2xl",
  }[size]
  return (
    <div className={cn("tabular flex items-center gap-1.5", className)} aria-label={code ? `Pairing code ${code.split("").join(" ")}` : "Creating a code"} role="img">
      {chars.map((c, i) => (
        <span key={i} className={cn("flex items-center justify-center bg-muted font-semibold", tile, i === 3 && "ml-2", !code && "text-muted-foreground animate-pulse")} aria-hidden>
          {c}
        </span>
      ))}
    </div>
  )
}
