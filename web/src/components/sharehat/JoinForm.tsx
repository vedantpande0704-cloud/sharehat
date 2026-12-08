import { useId, useState } from "react"
import { CircleAlertIcon, ScanLineIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { JoinErrorReason } from "@/session/engine"
import { cn } from "@/lib/utils"

export const joinErrorCopy: Record<JoinErrorReason, { title: string; body: string }> = {
  invalid: { title: "That code doesn’t look right", body: "Codes are 6 characters: numbers and the letters A to F. Check for a typo." },
  "not-found": { title: "No room has this code", body: "Check each character against the other screen. If they tapped New code or refreshed, the code changed." },
  away: { title: "The other device isn’t connected", body: "Ask them to open ShareHat and keep it on screen, then try again." },
  expired: { title: "This room has closed", body: "Rooms close 30 minutes after they’re created, and everything in them is gone." },
  ended: { title: "That session has ended", body: "The other device ended it. Ask them for a new code." },
  full: { title: "This room is full", body: "It already has as many devices as it can take. Ask for a fresh code, or start your own session." },
  "own-room": { title: "That’s your own code", body: "Enter the code shown on the other device." },
  "rate-limited": { title: "Too many attempts", body: "Wait a few seconds, then try again." },
  locked: { title: "This group is locked", body: "The person who made it has stopped new people joining. Ask them to unlock it." },
}

/** Codes are hex (0-9, A-F). Turn look-alike letters into the digit they resemble and drop anything else. */
export function normalizeCode(raw: string) {
  const fromLink = raw.match(/[?&]room=([A-Za-z0-9]+)/) // a pasted invite link
  return (fromLink ? fromLink[1] : raw)
    .toUpperCase()
    .replace(/[OQ]/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/Z/g, "2")
    .replace(/S/g, "5")
    .replace(/G/g, "6")
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 6)
}

export function JoinForm({
  onJoin,
  onScan,
  error,
  onEdit,
  busy,
  compact,
  bare,
}: {
  onJoin: (code: string) => void
  onScan?: () => void
  error?: JoinErrorReason | null
  onEdit?: () => void
  busy?: boolean
  compact?: boolean
  /** Label for screen readers only and no hint line (used inside a titled section). */
  bare?: boolean
}) {
  const [code, setCode] = useState("")
  const id = useId()
  const msg = error ? joinErrorCopy[error] : null
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        onJoin(code)
      }}
    >
      <Label htmlFor={id} className={cn(bare && "sr-only")}>Their code</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={code}
          onChange={(e) => {
            const next = normalizeCode(e.target.value)
            setCode(next)
            onEdit?.()
            // Six characters is a whole code: join straight away, no extra tap.
            if (next.length === 6 && code.length < 6 && !busy) onJoin(next)
          }}
          placeholder="••••••"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          aria-invalid={!!msg}
          aria-describedby={msg ? `${id}-err` : `${id}-hint`}
          className={cn("tabular text-lg tracking-[0.24em] uppercase placeholder:tracking-[0.24em]", compact ? "h-10" : "h-12")}
        />
        <Button type="submit" variant="secondary" disabled={busy || code.length < 3} className={cn("bg-periwinkle text-periwinkle-foreground hover:bg-periwinkle/70", compact ? "h-10" : "h-12")}>
          {busy ? "Joining…" : "Join"}
        </Button>
      </div>
      {msg ? (
        <p id={`${id}-err`} role="alert" className="flex gap-2 text-sm text-rose-foreground">
          <CircleAlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-medium">{msg.title}.</strong> {msg.body}
          </span>
        </p>
      ) : bare ? null : (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          Not case-sensitive. It joins as soon as all 6 characters are in.
        </p>
      )}
      {onScan && (
        <Button type="button" variant="outline" onClick={onScan} className={cn("mt-1", compact ? "h-10" : "h-11")}>
          <ScanLineIcon /> Scan their QR
        </Button>
      )}
    </form>
  )
}
