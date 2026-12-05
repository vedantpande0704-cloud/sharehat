import { XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { SessionState } from "@/session/engine"
import { cn } from "@/lib/utils"

type Look = { variant: "peach" | "periwinkle" | "mint" | "destructive" | "secondary"; label: string; short: string; dot: React.ReactNode }

const ring = (c: string) => <span aria-hidden className={cn("size-2 rounded-full border-2", c)} />

/** Status always pairs a word with a colour and a distinct shape. */
export function statusLook(s: Pick<SessionState, "status" | "route">): Look {
  switch (s.status) {
    case "connected":
      return s.route === "relay"
        ? { variant: "mint", label: "Connected · via relay", short: "Relayed", dot: <span aria-hidden className="size-2 rounded-full bg-mint-strong outline-2 outline-offset-2 outline-mint-strong" /> }
        : { variant: "mint", label: "Connected · direct", short: "Connected", dot: <span aria-hidden className="size-2 rounded-full bg-mint-strong" /> }
    case "connecting":
    case "joining":
      return { variant: "periwinkle", label: "Connecting…", short: "Connecting", dot: <span aria-hidden className="size-2 animate-spin rounded-full border-2 border-periwinkle-foreground border-r-transparent" /> }
    case "failed":
      return { variant: "destructive", label: "Couldn’t connect", short: "Failed", dot: <XIcon aria-hidden className="size-3" /> }
    case "ended":
      return { variant: "secondary", label: "Session ended", short: "Ended", dot: <span aria-hidden className="size-2 rounded-[2px] bg-muted-foreground" /> }
    case "offline":
      return { variant: "destructive", label: "Can’t reach ShareHat", short: "Offline", dot: <XIcon aria-hidden className="size-3" /> }
    case "starting":
      return { variant: "secondary", label: "Starting…", short: "Starting", dot: ring("border-muted-foreground border-r-transparent animate-spin") }
    default:
      return { variant: "peach", label: "Waiting for a device", short: "Waiting", dot: ring("border-peach-strong") }
  }
}

export function StatusPill({ state, compact, className }: { state: Pick<SessionState, "status" | "route">; compact?: boolean; className?: string }) {
  const look = statusLook(state)
  return (
    <Badge variant={look.variant} className={cn("h-8 px-3 text-xs", className)} role="status" aria-live="polite">
      {look.dot}
      {compact ? look.short : look.label}
    </Badge>
  )
}
