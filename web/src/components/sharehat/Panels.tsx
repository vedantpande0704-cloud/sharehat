import { useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeftIcon, CheckIcon, CircleAlertIcon, LinkIcon, QrCodeIcon, RefreshCwIcon, PencilIcon, ScanLineIcon, UsersIcon, WifiOffIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Avatar } from "./Avatar"
import { myProfile } from "@/lib/identity"
import { deviceTitle } from "@/lib/devices"
import { CodeTiles } from "./CodeTiles"
import { QrCode } from "./QrCode"
import { JoinForm, joinErrorCopy } from "./JoinForm"
import { Composer } from "./Composer"
import type { SessionState, ShareHatSession, TextItem } from "@/session/engine"
import { copyText } from "@/lib/clipboard"
import { shareLink } from "./ShareSheet"
import { cn } from "@/lib/utils"
import { IS_STATIC } from "@/lib/config"
import { Link } from "react-router-dom"

export async function shareInvite(engine: ShareHatSession) {
  const url = engine.inviteUrl()
  if (!url) return
  await shareLink(url, `Join my ShareHat session: ${engine.state.roomCode}`)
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
        <Button variant="outline" size="lg" onClick={onScan} className="h-12">
          <ScanLineIcon /> Scan QR
        </Button>
      </div>
    </div>
  )
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div>
        {/* The page's H1 is the "About ShareHat" heading below, so search engines read what the page is about. */}
        <h2 className="text-2xl font-semibold tracking-tight">Connect a device</h2>
        <p className="text-sm text-muted-foreground">Open ShareHat on the other device. No app needed.</p>
      </div>
      {state.devices.length > 0 && !group && state.role === "host" && <MyDevices state={state} engine={engine} />}
      <section aria-label="Pair a device" className="flex flex-wrap items-center gap-x-10 gap-y-5 rounded-3xl border p-5 md:p-7">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          {group ? (
            share
          ) : (
            <>
              {share}
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              {join}
            </>
          )}
        </div>
        {!mobile && <QrCode value={engine.inviteUrl()} className="w-full max-w-[200px] flex-[0_0_200px] max-md:mx-auto" />}
      </section>
      <p className="text-center text-xs text-muted-foreground">Encrypted in transit · Nothing stored · Room closes in 30 minutes</p>
      {!IS_STATIC && <AboutShareHat />}
    </div>
  )
}

const FACTS = [
  ["Direct when possible", "Files go straight between your devices when the network allows, encrypted in transit.", "bg-mint text-mint-foreground"],
  ["Up to 2 GB per file", "Send photos, videos, documents and text, from any phone, tablet or computer.", "bg-lavender text-lavender-foreground"],
  ["Gone in 30 minutes", "Rooms close on their own. Nothing is stored on a server.", "bg-peach text-peach-foreground"],
] as const

/** A short, plain explanation under the app, for people who scroll and for search engines. */
function AboutShareHat() {
  return (
    <section aria-labelledby="about-sharehat" className="mt-10 border-t pt-8 pb-4">
      <h1 id="about-sharehat" className="text-xl font-semibold tracking-tight md:text-2xl">
        Free file sharing between any devices
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-[15px]">
        ShareHat sends files, photos, links and text between your phone, laptop and tablet, right in the browser. Open sharehat.in on both devices, scan the QR or type the
        6-character code, and send. No app, no login.
      </p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {FACTS.map(([t, d, c]) => (
          <li key={t} className={cn("rounded-2xl p-4", c)}>
            <p className="text-sm font-semibold">{t}</p>
            <p className="mt-1 text-[13px] leading-snug opacity-80">{d}</p>
          </li>
        ))}
      </ul>
      <nav aria-label="Learn more" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link to="/how-it-works" className="underline-offset-4 hover:underline">How it works</Link>
        <a href="/blog/iphone-to-windows" className="underline-offset-4 hover:underline">iPhone to Windows</a>
        <a href="/blog/android-to-iphone" className="underline-offset-4 hover:underline">Android to iPhone</a>
        <a href="/blog/phone-to-work-computer" className="underline-offset-4 hover:underline">Phone to a work PC</a>
        <a href="/blog/mac-to-windows" className="underline-offset-4 hover:underline">Mac to Windows</a>
        <a href="/blog/" className="underline-offset-4 hover:underline">All guides</a>
        <Link to="/extension" className="underline-offset-4 hover:underline">Chrome extension</Link>
      </nav>
    </section>
  )
}

/** Copy (or share on phones) the invite link, then confirm in place. */
function CopyInviteButton({ engine, disabled, mobile }: { engine: ShareHatSession; disabled?: boolean; mobile?: boolean }) {
  const [done, setDone] = useState(false)
  const timer = useRef<number>(undefined)
  const go = async () => {
    const url = engine.inviteUrl()
    if (!url) return
    if (window.matchMedia("(pointer: coarse)").matches) {
      await shareLink(url, `Join my ShareHat: ${engine.state.roomCode}`)
      return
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
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const save = (pairId: string) => {
    engine.renameDevice(pairId, draft)
    setEditing(null)
  }
  return (
    <section aria-labelledby="my-devices" className="flex flex-col gap-2.5">
      <h2 id="my-devices" className="text-sm font-semibold text-muted-foreground">Your devices</h2>
      <ul className="flex gap-2.5 overflow-x-auto pb-1">
        {sorted.map((d) => {
          const title = deviceTitle(d)
          const isEditing = editing === d.pairId
          return (
            <motion.li key={d.pairId} layout className={cn("flex shrink-0 items-center gap-3 rounded-2xl border p-2.5 pr-3", d.online ? "bg-mint/60" : "bg-background")}>
              <span className="relative">
                <Avatar profile={{ name: d.name, animal: d.animal, bg: d.bg }} size={40} className={cn(!d.online && "opacity-60 grayscale")} />
                <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-white", d.online ? "bg-mint-strong" : "bg-muted-foreground/50")} aria-hidden />
              </span>
              {isEditing ? (
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault()
                    save(d.pairId)
                  }}
                >
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                    onBlur={() => save(d.pairId)}
                    maxLength={30}
                    placeholder={d.name}
                    aria-label={`Name for ${d.name}`}
                    className="h-9 w-40 rounded-xl bg-background px-3 text-base shadow-[inset_0_0_0_1.5px_rgba(17,17,17,.25)] outline-none focus:shadow-[inset_0_0_0_2px_#111] md:text-sm"
                  />
                  <Button type="submit" size="icon-sm" aria-label="Save name" onMouseDown={(e) => e.preventDefault()}>
                    <CheckIcon />
                  </Button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => (setDraft(d.label ?? ""), setEditing(d.pairId))}
                  aria-label={`Rename ${title}`}
                  title="Rename"
                  className="group min-w-0 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
                >
                  <span className="flex max-w-44 items-center gap-1.5 text-sm font-semibold">
                    <span translate="no" className="truncate">{title}</span>
                    <PencilIcon className="size-3 shrink-0 text-muted-foreground opacity-60 transition group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="block max-w-44 truncate text-xs text-muted-foreground">
                    {d.online ? "Online now" : d.device}
                    {d.label ? <span translate="no">{` · ${d.name}`}</span> : null}
                  </span>
                </button>
              )}
              {!isEditing &&
                (d.online ? (
                  <Button size="sm" className="h-8 pointer-coarse:h-10" onClick={() => engine.connectTo(d.pairId)} disabled={!idle} aria-label={`Connect to ${title}`}>
                    Connect
                  </Button>
                ) : (
                  <button type="button" onClick={() => engine.forgetDevice(d.pairId)} aria-label={`Forget ${title}`} title="Forget" className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted pointer-coarse:size-10">
                    <XIcon className="size-3.5" />
                  </button>
                ))}
            </motion.li>
          )
        })}
      </ul>
    </section>
  )
}
