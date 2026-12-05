import { CheckIcon, CircleAlertIcon, LinkIcon, RefreshCwIcon, ScanLineIcon, WifiOffIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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

const ActiveCheck = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-4">
    <circle cx="8" cy="8" r="7" fill="currentColor" className="text-white" />
    <path d="M5 8.2l2 2 4-4" stroke="#111" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Before pairing: show my code / join theirs, plus the "type now" queue. */
export function PairingPanel({ state, engine, onScan, tab, onTabChange, mobile }: { state: SessionState; engine: ShareHatSession; onScan: () => void; tab: string; onTabChange: (t: string) => void; mobile?: boolean }) {
  const queued = state.items.filter((i): i is TextItem => i.kind === "text" && i.state === "queued")
  const joining = state.status === "joining"
  return (
    <Tabs value={tab} onValueChange={onTabChange} className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{mobile ? "Connect a device" : "Connect your other device"}</h1>
        <TabsList aria-label="Pairing method">
          <TabsTrigger value="show">{tab === "show" && <ActiveCheck />}Show my code</TabsTrigger>
          <TabsTrigger value="join">{tab === "join" && <ActiveCheck />}Join theirs</TabsTrigger>
        </TabsList>
      </div>

      <div className="flex flex-wrap gap-5">
        <TabsContent value="show" className="flex min-w-0 flex-[3_1_440px] flex-wrap items-center gap-8 rounded-3xl border p-6 md:p-8">
          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-5">
            <p className="text-sm text-muted-foreground">Scan the QR with the other device’s camera, or type this code on it.</p>
            <CodeTiles code={state.roomCode} size={mobile ? "md" : "lg"} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => shareInvite(engine)} disabled={!state.roomCode}>
                <LinkIcon /> {mobile ? "Share link" : "Copy invite link"}
              </Button>
              <Button variant="secondary" onClick={() => engine.newCode()} disabled={state.status !== "waiting"}>
                <RefreshCwIcon /> New code
              </Button>
            </div>
          </div>
          <QrCode value={engine.inviteUrl()} className="w-full max-w-[200px] flex-[0_0_200px]" />
        </TabsContent>

        <TabsContent value="join" className="flex min-w-0 flex-[3_1_440px] flex-col gap-5 rounded-3xl border p-6 md:p-8">
          {mobile && (
            <Button size="lg" className="h-auto justify-start gap-4 rounded-3xl p-4 text-left" onClick={onScan}>
              <span className="flex size-12 items-center justify-center rounded-2xl bg-periwinkle text-periwinkle-foreground">
                <ScanLineIcon className="size-6" />
              </span>
              <span>
                <span className="block text-base font-semibold">Scan a QR code</span>
                <span className="block text-sm font-normal text-white/75">Point at the code on the other screen</span>
              </span>
            </Button>
          )}
          <p className="text-sm text-muted-foreground">{mobile ? "Or type the code shown on the other device." : "Enter the code shown on the other device’s screen."}</p>
          <div className="max-w-md">
            <JoinForm onJoin={(c) => engine.join(c)} onScan={mobile ? undefined : onScan} error={state.joinError?.reason} onEdit={() => engine.clearJoinError()} busy={joining} />
          </div>
        </TabsContent>

        <section aria-labelledby="queue-title" className="flex min-w-0 flex-[2_1_280px] flex-col gap-3 rounded-3xl bg-sky p-6 text-sky-foreground">
          <h2 id="queue-title" className="font-semibold">
            Start typing now
          </h2>
          <p className="text-sm opacity-90">Anything you write waits here and sends the moment a device joins.</p>
          {queued.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {queued.slice(-3).map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm text-foreground">
                  <span className="truncate">{q.text}</span>
                  <span className="shrink-0 text-xs text-sky-foreground">Queued</span>
                </li>
              ))}
            </ul>
          )}
          <Composer engine={engine} connected={false} compact className="mt-auto bg-white" />
        </section>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Fact tone="lavender" title="Direct" body="Data goes device to device, never through our server." />
        <Fact tone="mint" title="Encrypted" body="The channel is encrypted in transit with DTLS." />
        <Fact tone="peach" title="Temporary" body="The room deletes itself after 30 minutes or when you end it." />
      </div>
    </Tabs>
  )
}

function Fact({ tone, title, body }: { tone: "lavender" | "mint" | "peach"; title: string; body: string }) {
  const c = { lavender: "bg-lavender text-lavender-foreground", mint: "bg-mint text-mint-foreground", peach: "bg-peach text-peach-foreground" }[tone]
  return (
    <div className={cn("rounded-2xl p-4 text-sm", c)}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 leading-snug opacity-90">{body}</p>
    </div>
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
    <CenteredNotice tone="rose" icon={<WifiOffIcon className="size-5" />} title="Couldn’t connect the devices" body="They found each other but couldn’t open a channel. This usually means a strict office or school network. Try again, or switch one device to mobile data.">
      <Button onClick={() => engine.retry()}>Try again</Button>
      <Button variant="secondary" onClick={() => engine.startNewSession()}>
        Start over with a new code
      </Button>
    </CenteredNotice>
  )
}

export function EndedPanel({ state, engine }: { state: SessionState; engine: ShareHatSession }) {
  const r = state.endReason
  const title = r === "expired" ? "This room has closed" : r === "you-ended" ? "Session ended" : "The other device ended the session"
  const body =
    r === "expired" ? "Rooms close 30 minutes after they’re created, and everything in them is gone." : r === "you-ended" ? "The room was deleted on both devices." : "The room has been deleted on both sides."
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
    <CenteredNotice tone="rose" icon={<WifiOffIcon className="size-5" />} title="Can’t reach ShareHat" body="Check your internet connection. This page will reconnect by itself when you’re back online.">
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
