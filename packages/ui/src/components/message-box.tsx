import type { ReactNode } from "react"
import { cn } from "../lib/utils"

/** The rounded message box: tools on the left, a growing text area, send or mic on the right. */
export function MessageBox({ leading, trailing, children, className }: { leading?: ReactNode; trailing?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative flex items-end gap-1 rounded-[26px] bg-muted p-1.5 transition-shadow duration-300 focus-within:shadow-[0_0_0_3px_rgba(17,17,17,.08)]", className)}>
      {leading && <div className="flex items-center gap-1">{leading}</div>}
      <div className="min-w-0 flex-1 self-center">{children}</div>
      {trailing && <div className="flex items-center gap-1">{trailing}</div>}
    </div>
  )
}
