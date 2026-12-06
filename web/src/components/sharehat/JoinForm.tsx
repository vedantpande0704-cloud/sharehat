import { useId, useState } from "react"
import { CircleAlertIcon, ScanLineIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { JoinErrorReason } from "@/session/engine"
import { cn } from "@/lib/utils"

export const joinErrorCopy: Record<JoinErrorReason, { title: string; body: string }> = {
  invalid: { title: "That code doesn’t look right", body: "Codes are 6 letters (A–F) and numbers. Check for a typo." },
  "not-found": { title: "No room has this code", body: "Check it against the other screen. The code changes if they tap New code." },
  expired: { title: "This room has closed", body: "Rooms close 30 minutes after they’re created, and everything in them is gone." },
  ended: { title: "That session has ended", body: "The other device ended it. Ask them for a new code." },
  full: { title: "This room is full", body: "It already has as many devices as it can take. Ask for a fresh code, or start your own session." },
  "own-room": { title: "That’s your own code", body: "Enter the code shown on the other device." },
  "rate-limited": { title: "Too many attempts", body: "Wait a few seconds, then try again." },
  declined: { title: "They didn’t let you in", body: "The other device declined. Check you have the right code, or ask them to try again." },
  timeout: { title: "No answer from the other device", body: "They didn’t tap Allow within a minute. Ask them to keep ShareHat open, then try again." },
  busy: { title: "Someone else is asking to join", body: "The other device is answering another request. Try again in a moment." },
  locked: { title: "This group is locked", body: "The person who made it has stopped new people joining. Ask them to unlock it." },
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
            setCode(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 10))
            onEdit?.()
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
          Not case-sensitive.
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
