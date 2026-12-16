import type { ReactNode } from "react"
import { cn } from "../lib/utils"

/** A chat message. Mine is primary (right), theirs is secondary (left). Time and ticks sit inside, after the text. */
export function Bubble({ mine, time, read, children, className }: { mine?: boolean; time?: string; read?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex w-full", mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-5", mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-secondary text-secondary-foreground", className)}>
        {children}
        {time && (
          <span className={cn("ml-2 inline-block translate-y-px text-[11px] tabular", mine ? "text-primary-foreground/60" : "text-muted-foreground")}>
            {time}
            {mine && read !== undefined && <span aria-label={read ? "Read" : "Sent"}> {read ? "✓✓" : "✓"}</span>}
          </span>
        )}
      </div>
    </div>
  )
}
