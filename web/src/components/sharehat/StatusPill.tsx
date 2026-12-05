import { Badge } from "@/components/ui/badge"
import type { SessionState } from "@/session/engine"
import { cn } from "@/lib/utils"
import { Shape, type ShapeName } from "./Shapes"

type Look = { variant: "periwinkle" | "mint" | "destructive" | "secondary" | "lavender"; label: string; short: string; shape: ShapeName; spin?: "slow" | "fast" }

/** Every status is a word plus its own shape, so it never relies on colour alone. */
export function statusLook(s: Pick<SessionState, "status" | "route">): Look {
  switch (s.status) {
    case "connected":
      return s.route === "relay"
        ? { variant: "mint", label: "Connected · via relay", short: "Relayed", shape: "burst" }
        : { variant: "mint", label: "Connected · direct", short: "Connected", shape: "clover" }
    case "connecting":
    case "joining":
      return { variant: "periwinkle", label: "Connecting…", short: "Connecting", shape: "flower", spin: "fast" }
    case "failed":
      return { variant: "destructive", label: "Couldn’t connect", short: "Failed", shape: "gem" }
    case "ended":
      return { variant: "secondary", label: "Session ended", short: "Ended", shape: "circle" }
    case "offline":
      return { variant: "destructive", label: "Can’t reach ShareHat", short: "Offline", shape: "gem" }
    case "starting":
      return { variant: "secondary", label: "Starting…", short: "Starting", shape: "puffy", spin: "fast" }
    default:
      return { variant: "lavender", label: "Looking for a device", short: "Looking", shape: "cookie", spin: "slow" }
  }
}

export function StatusPill({ state, compact, className }: { state: Pick<SessionState, "status" | "route">; compact?: boolean; className?: string }) {
  const look = statusLook(state)
  return (
    <Badge variant={look.variant} className={cn("h-8 gap-1.5 px-3 text-xs transition-colors duration-300", className)} role="status" aria-live="polite">
      <Shape shape={look.shape} spin={look.spin} size={14} />
      {compact ? look.short : look.label}
    </Badge>
  )
}
