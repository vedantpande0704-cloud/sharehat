import { useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeftIcon, CheckIcon, CircleAlertIcon, LinkIcon, QrCodeIcon, RefreshCwIcon, ScanLineIcon, UserPlusIcon, UsersIcon, WifiOffIcon, XIcon } from "lucide-react"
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
  const share = (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center gap-3">
        <Avatar profile={me} size={mobile ? 44 : 52} />
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight md:text-lg">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {group ? (
              <>{`Share this code with up to ${Math.max(0, 4 - joined.length)} more ${4 - joined.length === 1 ? "person" : "people"}.`}</>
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
        {canSwitch && !group && (
          <Button onClick={() => engine.makeGroup()} className="bg-lavender text-lavender-foreground shadow-[inset_0_0_0_1.5px_rgba(62,52,128,.25)] hover:bg-lavender/70">
            <UsersIcon /> Create group
          </Button>
        )}
        {canSwitch && group && (
          <Button variant="secondary" onClick={() => engine.unmakeGroup()}>
            <ArrowLeftIcon /> Back to 1-to-1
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
      {state.devices.length > 0 && !group && state.role === "host" && <MyDevices state={state} engine={engine} />}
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
    { label: state.awaitingApproval ? "Waiting for them to let you in" : "Found the room", done: found, active: !found },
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
          <p className="font-medium">{`You haven’t saved ${unsaved.length === 1 ? "this file" : "these files"} yet. ${unsaved.length === 1 ? "It’s" : "They’re"} only in this tab and will be gone when you start a new session.`}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {unsaved.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-foreground">
                <span translate="no" className="truncate">{f.name}</span>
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

/** Remembered devices: online ones connect with one tap, no code. */
function MyDevices({ state, engine }: { state: SessionState; engine: ShareHatSession }) {
  const sorted = [...state.devices].sort((a, b) => Number(b.online) - Number(a.online))
  const idle = state.status === "waiting"
  return (
    <section aria-labelledby="my-devices" className="flex flex-col gap-2.5">
      <h2 id="my-devices" className="text-sm font-semibold text-muted-foreground">Your devices</h2>
      <ul className="flex gap-2.5 overflow-x-auto pb-1">
        {sorted.map((d) => (
          <motion.li key={d.pairId} layout className={cn("flex shrink-0 items-center gap-3 rounded-2xl border p-2.5 pr-3", d.online ? "bg-mint/60" : "bg-background")}>
            <span className="relative">
              <Avatar profile={{ name: d.name, animal: d.animal, bg: d.bg }} size={40} className={cn(!d.online && "opacity-60 grayscale")} />
              <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-white", d.online ? "bg-mint-strong" : "bg-muted-foreground/50")} aria-hidden />
            </span>
            <span className="min-w-0">
              <span translate="no" className="block max-w-40 truncate text-sm font-semibold">{d.name}</span>
              <span className="block max-w-40 truncate text-xs text-muted-foreground">{d.online ? "Online now" : d.device}</span>
            </span>
            {d.online ? (
              <Button size="sm" className="h-8 pointer-coarse:h-10" onClick={() => engine.connectTo(d.pairId)} disabled={!idle} aria-label={`Connect to ${d.name}`}>
                Connect
              </Button>
            ) : (
              <button type="button" onClick={() => engine.forgetDevice(d.pairId)} aria-label={`Forget ${d.name}`} title="Forget" className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted pointer-coarse:size-10">
                <XIcon className="size-3.5" />
              </button>
            )}
          </motion.li>
        ))}
      </ul>
    </section>
  )
}

/** Host: "Mango Fox · Chrome on Windows wants to join" with Allow / Decline. Shown on every view. */
export function JoinRequests({ state, engine }: { state: SessionState; engine: ShareHatSession }) {
  const reqs = state.joinRequests
  return (
    <div className="pointer-events-none fixed inset-x-3 top-3 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end">
      <AnimatePresence>
        {reqs.map((r) => (
          <motion.div
            key={r.id}
            role="alertdialog"
            aria-labelledby={`jr-${r.id}`}
            aria-describedby={`jr-d-${r.id}`}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
            className="pointer-events-auto w-full max-w-sm rounded-3xl bg-background p-4 shadow-[0_18px_50px_-12px_rgba(0,0,0,.35),0_0_0_1px_rgba(17,17,17,.06)]"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lavender text-lavender-foreground" aria-hidden>
                <UserPlusIcon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p id={`jr-${r.id}`} className="font-semibold">
                  <span translate="no">{r.name}</span> wants to join
                </p>
                <p id={`jr-d-${r.id}`} className="text-sm text-muted-foreground">
                  <span translate="no">{r.device || "Unknown device"}</span>. Only allow it if it’s you or someone you’re expecting.
                </p>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button type="button" variant="white" className="pointer-coarse:h-11" onClick={() => engine.answerJoin(r.id, false)}>
                Decline
              </Button>
              <Button type="button" className="pointer-coarse:h-11" onClick={() => engine.answerJoin(r.id, true)}>
                Allow
              </Button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Guest: waiting for the host to tap Allow. */
export function AwaitingApproval({ engine }: { engine: ShareHatSession }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-lavender px-4 py-3 text-lavender-foreground">
      <span className="size-5 shrink-0 animate-spin rounded-full border-[2.5px] border-lavender-foreground border-r-transparent" aria-hidden />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">Waiting for the other device to let you in</span>
        <span className="block opacity-80">
          They’ll see <span translate="no">{myProfile().name}</span> asking to join.
        </span>
      </span>
      <Button type="button" variant="white" size="sm" className="pointer-coarse:h-10" onClick={() => engine.cancelJoin()}>
        Cancel
      </Button>
    </motion.div>
  )
}
