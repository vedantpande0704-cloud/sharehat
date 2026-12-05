import { useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { CheckIcon, CircleAlertIcon, LinkIcon, QrCodeIcon, RefreshCwIcon, ScanLineIcon, UserIcon, UsersIcon, WifiOffIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Avatar } from "./Avatar"
import { myProfile } from "@/lib/identity"
import { CodeTiles } from "./CodeTiles"
import { QrCode } from "./QrCode"
import { JoinForm, joinErrorCopy } from "./JoinForm"
import { Composer } from "./Composer"
import type { SessionState, ShareHatSession, TextItem } from "@/session/engine"
import { copyText } from "@/lib/clipboard"
import { cn } from "@/lib/utils"

export async function shareInvite(engine: ShareHatSession) {
  const url = engine.inviteUrl()
  if (!url) return
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: "ShareHat", text: `Join my ShareHat session: ${engine.state.roomCode}`, url })
      return
    } catch {
      /* dismissed */
    }
  }
  if (await copyText(url)) toast("Invite link copied", { description: url })
}

/** Before pairing: one screen. Your code + QR on top, "have a code?" right under it. No switching. */
export function PairingPanel({ state, engine, onScan, mobile }: { state: SessionState; engine: ShareHatSession; onScan: () => void; mobile?: boolean }) {
  const joining = state.status === "joining"
  const me = myProfile()
  const [showQr, setShowQr] = useState(false)
  const group = state.group
  const joined = state.members.filter((m) => m.profile)
  const title = group
    ? `Group room · ${joined.length + 1} of 5`
    : state.status === "connecting"
      ? "Found it. Connecting…"
      : state.peerLeft
        ? `${state.peerLeft} left`
        : "Looking for your other device"
  // Room type: switch freely until someone joins.
  const canSwitch = state.role === "host" && (group ? joined.length === 0 && state.members.length === 0 : state.status === "waiting")
  const roomType = canSwitch && (
    <div role="radiogroup" aria-label="Room type" className="grid w-full max-w-sm grid-cols-2 rounded-full bg-muted p-1">
      {[
        { on: !group, label: "1-to-1", icon: <UserIcon />, act: () => engine.unmakeGroup() },
        { on: group, label: "Group · up to 5", icon: <UsersIcon />, act: () => engine.makeGroup() },
      ].map((o) => (
        <button
          key={o.label}
          type="button"
          role="radio"
          aria-checked={o.on}
          onClick={() => !o.on && o.act()}
          className={cn("relative flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors pointer-coarse:h-11 [&_svg]:size-4", o.on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {o.on && <motion.span layoutId="room-type" transition={{ type: "spring", stiffness: 450, damping: 34 }} className="absolute inset-0 rounded-full bg-background shadow-[0_1px_3px_rgba(0,0,0,.12)]" />}
          <span className="relative flex items-center gap-1.5">
            {o.icon}
            {o.label}
          </span>
        </button>
      ))}
    </div>
  )
  const share = (
    <div className="flex min-w-0 flex-col gap-4">
      {roomType}
      <div className="flex items-center gap-3">
        <Avatar profile={me} size={mobile ? 44 : 52} />
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight md:text-lg">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {group ? (
              <>Share this code with up to {Math.max(0, 4 - joined.length)} more {4 - joined.length === 1 ? "person" : "people"}.</>
            ) : (
              <>
                You’re <span className="font-medium text-foreground">{me.name}</span>. Type this code on the other device.
              </>
            )}
          </p>
        </div>
      </div>
      {group && (
        <div className="flex items-center gap-2" aria-label="People in this group">
          <div className="flex -space-x-2">
            <Avatar profile={me} size={32} ring />
            {joined.map((m) => (
              <motion.span key={m.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                <Avatar profile={m.profile!} size={32} ring />
              </motion.span>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">{joined.length ? joined.map((m) => m.profile!.name.split(" ")[1]).join(", ") + " joined" : "Waiting for people to join"}</span>
        </div>
      )}
      <CodeTiles key={state.roomCode} code={state.roomCode} size={mobile ? "md" : "lg"} />
      <div className="flex flex-wrap gap-2">
        <CopyInviteButton engine={engine} disabled={!state.roomCode} mobile={mobile} />
        {!group && (
          <Button variant="secondary" onClick={() => engine.newCode()} disabled={state.status !== "waiting"}>
            <RefreshCwIcon /> New code
          </Button>
        )}

        {mobile && (
          <Button variant="secondary" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}>
            <QrCodeIcon /> {showQr ? "Hide QR" : "Show QR"}
          </Button>
        )}
      </div>
      {mobile && showQr && <QrCode value={engine.inviteUrl()} className="mx-auto w-full max-w-[200px]" />}
    </div>
  )
  const join = (
    <div className="flex min-w-0 flex-col gap-3">
      <h2 className="text-base font-semibold tracking-tight md:text-lg">Have a code from another device?</h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <JoinForm bare onJoin={(c) => engine.join(c)} error={state.joinError?.reason} onEdit={() => engine.clearJoinError()} busy={joining} />
        </div>
        <Button variant={mobile ? "default" : "outline"} size="lg" onClick={onScan} className="h-12">
          <ScanLineIcon /> Scan QR
        </Button>
      </div>
    </div>
  )
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Connect a device</h1>
        <p className="text-sm text-muted-foreground">Open ShareHat on the other device. No app needed.</p>
      </div>
      <section aria-label="Pair a device" className="flex flex-wrap items-center gap-x-10 gap-y-5 rounded-3xl border p-5 md:p-7">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          {group ? (
            share
          ) : (
            <>
              {mobile ? join : share}
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              {mobile ? share : join}
            </>
          )}
        </div>
        {!mobile && <QrCode value={engine.inviteUrl()} className="w-full max-w-[200px] flex-[0_0_200px] max-md:mx-auto" />}
      </section>
      <p className="text-center text-xs text-muted-foreground">Encrypted in transit · Nothing stored · Room closes in 30 minutes</p>
    </div>
  )
}

/** Copy (or share on phones) the invite link, then confirm in place. */
function CopyInviteButton({ engine, disabled, mobile }: { engine: ShareHatSession; disabled?: boolean; mobile?: boolean }) {
  const [done, setDone] = useState(false)
  const timer = useRef<number>(undefined)
  const go = async () => {
    const url = engine.inviteUrl()
    if (!url) return
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "ShareHat", text: `Join my ShareHat: ${engine.state.roomCode}`, url })
        return
      } catch {
        /* dismissed */
      }
    }
    if (await copyText(url)) {
      setDone(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setDone(false), 1600)
    } else toast("Couldn’t copy. Share the code instead.")
  }
  return (
    <Button onClick={go} disabled={disabled} className="min-w-36">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={done ? "d" : "c"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} className="flex items-center gap-2">
          {done ? <CheckIcon /> : <LinkIcon />}
          {done ? "Link copied" : mobile ? "Share link" : "Copy invite link"}
        </motion.span>
      </AnimatePresence>
    </Button>
  )
}

/** Guest arriving from a link or QR: show progress instead of the pairing screen. */
export function JoiningPanel({ state, engine }: { state: SessionState; engine: ShareHatSession }) {
  const found = state.status === "connecting" || state.status === "connected"
  const steps = [
    { label: "Found the room", done: found, active: !found },
    { label: "Opening a direct, encrypted channel", done: state.status === "connected", active: found },
    { label: "Ready to share", done: false, active: false },
  ]
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 py-6">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">
          Joining room <span className="tabular tracking-wider">{formatCode(state.role === "guest" ? state.roomCode : state.joiningCode || state.roomCode)}</span>
        </h1>
        <p className="mt-2 text-muted-foreground">Keep this screen open. You can start typing; messages send as soon as the channel opens.</p>
      </div>
      <ol aria-label="Connection progress" className="overflow-hidden rounded-3xl border">
        {steps.map((s) => (
          <li key={s.label} className={cn("flex items-center gap-3.5 border-b px-5 py-4 last:border-b-0", !s.done && !s.active && "text-muted-foreground")}>
            {s.done ? (
              <span className="flex size-6 items-center justify-center rounded-full bg-mint-strong text-white">
                <CheckIcon className="size-3.5" strokeWidth={3} />
              </span>
            ) : s.active ? (
              <span className="size-6 animate-spin rounded-full border-[2.5px] border-primary border-r-input" aria-hidden />
            ) : (
              <span className="size-6 rounded-full border-[1.5px] border-input" aria-hidden />
            )}
            <span className={cn("flex-1", s.active && "font-medium")}>{s.label}</span>
            <span className="sr-only">{s.done ? "done" : s.active ? "in progress" : "not started"}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">If this takes longer than 30 seconds, we’ll tell you why and what to try.</p>
      <Composer engine={engine} connected={false} />
    </div>
  )
}

export const formatCode = (c: string) => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c)

export function FailedPanel({ engine }: { engine: ShareHatSession }) {
  return (
    <CenteredNotice tone="rose" icon={<WifiOffIcon className="size-5" />} title="Couldn’t connect" body="The network may be blocking it. Try again, or switch one device to mobile data.">
      <Button onClick={() => engine.retry()}>Try again</Button>
      <Button variant="secondary" onClick={() => engine.startNewSession()}>
        New code
      </Button>
    </CenteredNotice>
  )
}

export function EndedPanel({ state, engine }: { state: SessionState; engine: ShareHatSession }) {
  const r = state.endReason
  const title = r === "expired" ? "This room has closed" : r === "you-ended" ? "Session ended" : r === "removed" ? "You were removed from the group" : "The other device ended the session"
  const body =
    r === "expired" ? "Rooms close after 30 minutes. Nothing is kept." : "Deleted on both devices. Nothing is kept."
  const unsaved = engine.unsavedFiles()
  return (
    <CenteredNotice tone="muted" title={title} body={body}>
      {unsaved.length > 0 && (
        <div className="mb-2 w-full rounded-2xl bg-peach p-4 text-left text-sm text-peach-foreground">
          <p className="font-medium">You haven’t saved {unsaved.length === 1 ? "this file" : "these files"} yet. {unsaved.length === 1 ? "It’s" : "They’re"} only in this tab and will be gone when you start a new session.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {unsaved.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-foreground">
                <span className="truncate">{f.name}</span>
                <Button asChild size="sm" variant="secondary" onClick={() => engine.markSaved(f.id)}>
                  <a href={f.url} download={f.name}>
                    Save
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Button onClick={() => engine.startNewSession()}>Start a new session</Button>
    </CenteredNotice>
  )
}

/** Arrived from a link but the room isn't joinable. */
export function LinkErrorPanel({ state, engine, onTypeCode }: { state: SessionState; engine: ShareHatSession; onTypeCode: () => void }) {
  const reason = state.joinError!.reason
  const copy = joinErrorCopy[reason]
  const title = reason === "expired" ? "This link has expired" : copy.title
  return (
    <CenteredNotice tone="rose" icon={<CircleAlertIcon className="size-5" />} title={title} body={copy.body}>
      <Button onClick={() => engine.startNewSession()}>Start my own session</Button>
      <Button variant="secondary" onClick={onTypeCode}>
        Enter a code
      </Button>
    </CenteredNotice>
  )
}

export function OfflinePanel() {
  return (
    <CenteredNotice tone="rose" icon={<WifiOffIcon className="size-5" />} title="You’re offline" body="We’ll reconnect as soon as you’re back online.">
      <Button variant="secondary" onClick={() => location.reload()}>
        Reload
      </Button>
    </CenteredNotice>
  )
}

function CenteredNotice({ tone, icon, title, body, children }: { tone: "rose" | "muted"; icon?: React.ReactNode; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 py-16 text-center" role="status">
      {icon && <span className={cn("flex size-11 items-center justify-center rounded-full", tone === "rose" ? "bg-rose text-rose-foreground" : "bg-muted text-muted-foreground")}>{icon}</span>}
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  )
}
