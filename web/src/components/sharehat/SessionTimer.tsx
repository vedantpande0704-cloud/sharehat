import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { useCountdown, formatClock } from "@/session/useSession"
import { cn } from "@/lib/utils"

const ROOM_SECS = 30 * 60

/** Makes "temporary" visible: time left before the room deletes itself. Amber under 5 minutes. */
export function SessionTimer({ expiresAt, className, compact }: { expiresAt: number | null; className?: string; compact?: boolean }) {
  const secs = useCountdown(expiresAt)
  const warned = useRef(false)
  const low = secs !== null && secs <= 300
  useEffect(() => {
    if (low && !warned.current && secs! > 0) {
      warned.current = true
      toast("This room closes in 5 minutes", { description: "Save any files you need before it does." })
    }
    if (!low) warned.current = false
  }, [low, secs])
  if (secs === null) return null
  const pct = Math.min(100, (secs / ROOM_SECS) * 100)
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {!compact && (
        <div className={cn("flex justify-between text-xs", low ? "text-peach-foreground" : "text-muted-foreground")}>
          <span>Room closes in</span>
          <span className="tabular font-semibold text-foreground" aria-live={low ? "polite" : "off"}>
            {formatClock(secs)}
          </span>
        </div>
      )}
      <div className="h-1 overflow-hidden rounded-full bg-input" role="progressbar" aria-label="Time left in this room" aria-valuemin={0} aria-valuemax={ROOM_SECS} aria-valuenow={secs}>
        <div className={cn("h-full rounded-full transition-[width] duration-1000", low ? "bg-peach-strong" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
