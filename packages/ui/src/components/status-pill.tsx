import { Badge } from "./badge"
import { Shape, type ShapeName } from "./shapes"
import { cn } from "../lib/utils"

/** The connection states every product in the family shares. */
export type Status = "looking" | "connecting" | "connected" | "relayed" | "failed" | "offline" | "ended" | "starting"

type Look = { variant: "periwinkle" | "mint" | "destructive" | "secondary" | "lavender"; label: string; short: string; shape: ShapeName; spin?: "slow" | "fast" }

const LOOKS: Record<Status, Look> = {
  connected: { variant: "mint", label: "Connected · direct", short: "Connected", shape: "clover" },
  relayed: { variant: "mint", label: "Connected · via relay", short: "Relayed", shape: "burst" },
  connecting: { variant: "periwinkle", label: "Connecting…", short: "Connecting", shape: "flower", spin: "fast" },
  failed: { variant: "destructive", label: "Couldn’t connect", short: "Failed", shape: "gem" },
  offline: { variant: "destructive", label: "Can’t reach the server", short: "Offline", shape: "gem" },
  ended: { variant: "secondary", label: "Session ended", short: "Ended", shape: "circle" },
  starting: { variant: "secondary", label: "Starting…", short: "Starting", shape: "puffy", spin: "fast" },
  looking: { variant: "lavender", label: "Looking for a device", short: "Looking", shape: "cookie", spin: "slow" },
}

/** A status is always a word plus its own shape, so it never relies on colour alone. */
export function StatusPill({ status, compact, label, className }: { status: Status; compact?: boolean; label?: string; className?: string }) {
  const look = LOOKS[status]
  return (
    <Badge variant={look.variant} className={cn("h-8 gap-1.5 px-3 text-xs transition-colors duration-300", className)} role="status" aria-live="polite">
      <Shape shape={look.shape} spin={look.spin} size={14} />
      {label ?? (compact ? look.short : look.label)}
    </Badge>
  )
}
