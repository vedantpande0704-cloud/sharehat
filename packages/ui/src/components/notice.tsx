import type { ReactNode } from "react"
import { cn } from "../lib/utils"

type Tone = "success" | "info" | "progress" | "warning" | "danger" | "neutral"
const TONES: Record<Tone, string> = {
  success: "bg-mint text-mint-foreground",
  info: "bg-sky text-sky-foreground",
  progress: "bg-lavender text-lavender-foreground",
  warning: "bg-peach text-peach-foreground",
  danger: "bg-rose text-rose-foreground",
  neutral: "bg-secondary text-secondary-foreground",
}

/** An inline banner: one sentence, one action, one dismiss (e.g. "Remember this device?"). */
export function Notice({ tone = "neutral", icon, action, onDismiss, children, className }: { tone?: Tone; icon?: ReactNode; action?: ReactNode; onDismiss?: () => void; children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center gap-3 rounded-2xl px-3 py-2 text-sm", TONES[tone], className)}>
      {icon}
      <div className="min-w-0 flex-1">{children}</div>
      {action}
      {onDismiss && (
        <button type="button" aria-label="Dismiss" onClick={onDismiss} className="grid size-8 place-items-center rounded-full hover:bg-black/5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      )}
    </div>
  )
}
