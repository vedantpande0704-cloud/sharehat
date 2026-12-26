import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { haptic, nudgeSound, nudgeSentSound } from "@/lib/feedback"
import { getLang, setLang, startTranslating, stopTranslating, subscribeLang } from "@/lib/i18n"
import { Link, useSearchParams } from "react-router-dom"
import {
  CircleHelpIcon,
  FolderIcon,
  LinkIcon,
  MenuIcon,
  MessageSquareIcon,
  PanelLeftIcon,
  BellRingIcon,
  Settings2Icon,
  UsersIcon,
  DownloadIcon,
  PuzzleIcon,
  RefreshCwIcon,
  ShieldIcon,
  LanguagesIcon,
  XIcon,
  SnowflakeIcon,
  type LucideIcon,
 BookOpenIcon } from "lucide-react"
import { AnimatePresence, animate, motion } from "motion/react"
import { Avatar } from "@/components/sharehat/Avatar"
import { myProfile } from "@/lib/identity"
import { askNotifications, useAttention } from "@/lib/attention"
import { takeSharedItems } from "@/lib/shareInbox"
import { saveAllAsZip } from "@/lib/zip"
import { track } from "@/lib/track"
import { HOME_TITLE } from "@/lib/seo"
import { useWakeLock } from "@/lib/wakeLock"
import { toast } from "sonner"
import { Shape } from "@/components/sharehat/Shapes"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Logo, LogoMark } from "@/components/sharehat/Logo"
import { StatusPill } from "@/components/sharehat/StatusPill"
import { Snowfall } from "@/components/sharehat/Snowfall"
import { isWinter, setWinter, subscribeWinter } from "@/lib/winter"
import { SessionTimer } from "@/components/sharehat/SessionTimer"
import { QrScanner } from "@/components/sharehat/QrScanner"
import { MediaAccessHost } from "@/components/sharehat/MediaAccessHost"
import { ShareSheetHost } from "@/components/sharehat/ShareSheet"
import { useKeyboardOpen } from "@/lib/useKeyboardOpen"
import { ensureMediaAccess } from "@/lib/mediaAccess"
import { Conversation, type Filter } from "@/components/sharehat/Conversation"
import { Composer, DropZone } from "@/components/sharehat/Composer"
import { EndSessionDialog, HowItWorksDialog } from "@/components/sharehat/Dialogs"
import { EndedPanel, FailedPanel, JoiningPanel, LinkErrorPanel, OfflinePanel, PairingPanel, formatCode, shareInvite } from "@/components/sharehat/Panels"
import { useShareHatSession } from "@/session/useSession"
import type { FileItem, SessionState, ShareHatSession } from "@/session/engine"
import { isTouchDevice } from "@/lib/device"
import { cn } from "@/lib/utils"
import { SERVER_URL } from "@/lib/config"

type View = "connect" | "chat"

function LangChoice() {
  const lang = useSyncExternalStore(subscribeLang, getLang, () => "en" as const)
  return (
    <div role="radiogroup" aria-label="Language" className="flex shrink-0 gap-1" translate="no">
      {([["en", "English"], ["hi", "हिन्दी"]] as const).map(([v, label]) => (
        <Button key={v} type="button" size="sm" role="radio" aria-checked={lang === v} variant={lang === v ? "default" : "white"} className="h-8 px-3 pointer-coarse:h-10" onClick={() => setLang(v)}>
          {label}
        </Button>
      ))}
    </div>
  )
}

/** Switches the app between English and Hindi (shows the other language's own name). */
function LangToggle({ className }: { className?: string }) {
  const lang = useSyncExternalStore(subscribeLang, getLang, () => "en" as const)
  return (
    <button type="button" translate="no" className={className} onClick={() => setLang(lang === "hi" ? "en" : "hi")} aria-label={lang === "hi" ? "Switch to English" : "हिन्दी में बदलें"}>
      <LanguagesIcon className="size-4" /> {lang === "hi" ? "English" : "हिन्दी"}
    </button>
  )
}

export default function AppPage() {
  const winter = useSyncExternalStore(subscribeWinter, isWinter, () => false)
  const lang = useSyncExternalStore(subscribeLang, getLang, () => "en" as const)
  useEffect(() => {
    if (lang === "hi") (startTranslating(), track("hindi", { once: true }))
    else stopTranslating()
  }, [lang])
  useEffect(() => () => stopTranslating(), [])
  const [params, setParams] = useSearchParams()
  const initialRoom = useMemo(() => params.get("room"), []) // eslint-disable-line react-hooks/exhaustive-deps
  const { engine, state } = useShareHatSession({ serverUrl: SERVER_URL, initialRoom })

  const [view, setView] = useState<View>("connect")
  const [filter, setFilter] = useState<Filter>("all")
  const [scanOpen, setScanOpen] = useState(false)
  const keyboardOpen = useKeyboardOpen()
  const [endOpen, setEndOpen] = useState(false)
  const [howOpen, setHowOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useAttention(state)
  // Dark mode for the app (not the landing page): follows the system unless chosen in settings.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const dark = state.prefs.theme === "dark" || (state.prefs.theme === "system" && mq.matches)
      document.documentElement.classList.toggle("theme-dark", dark)
      if (dark && engine.state.prefs.theme === "dark") track("dark-mode", { once: true })
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0E0E10" : "#E4E6E8")
    }
    apply()
    mq.addEventListener("change", apply)
    return () => {
      mq.removeEventListener("change", apply)
      document.documentElement.classList.remove("theme-dark")
    }
  }, [state.prefs.theme])
  useEffect(() => {
    if (state.invitedBy) toast(`${state.invitedBy} is connecting…`)
  }, [state.invitedBy])

  // Files and text sent here from the phone's Share menu wait in the message box.
  useEffect(() => {
    if (params.get("shared") !== "1") return
    setParams({}, { replace: true })
    void takeSharedItems().then((got) => {
      if (!got) return
      track("share-in")
      if (got.files.length) engine.addDrafts(got.files)
      if (got.text) engine.setPrefill(got.text)
      const n = got.files.length
      toast(n ? `${n} file${n > 1 ? "s" : ""} ready to send` : "Ready to send", { description: "Connect a device, then tap Send." })
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Drop ?room= once used, so a refresh doesn't retry an old link.
  useEffect(() => {
    if (initialRoom) setParams({}, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Jump to the conversation when a device connects.
  const wasConnected = useRef(false)
  useEffect(() => {
    const now = state.status === "connected"
    if (now && !wasConnected.current) setView("chat")
    // A drop keeps you in the chat with a Reconnect button; only a finished session goes back.
    if (state.status === "ended") setView("connect")
    wasConnected.current = now
  }, [state.status])

  useEffect(() => {
    // The full title stays until a device connects, so search engines that run the app keep it.
    document.title = state.status === "connected" ? `Connected · ShareHat` : HOME_TITLE
  }, [state.status, state.roomCode])

  const fileCount = state.status === "ended" ? 0 : state.items.filter((i) => i.kind === "file").length
  // Keep the phone awake while anything is sending, receiving or waiting to send.
  useWakeLock(state.status !== "ended" && state.items.some((i) => i.kind === "file" && (i.state === "sending" || i.state === "receiving" || i.state === "queued")))
  const canEnd = !!state.roomCode && !["ended", "starting"].includes(state.status)
  const go = (v: View, f: Filter = "all") => {
    setView(v)
    setFilter(f)
    setMenuOpen(false)
  }

  const navItems: NavItem[] = [
    { label: "Connect", icon: LinkIcon, active: view === "connect", onClick: () => go("connect") },
    { label: "Chat & files", icon: MessageSquareIcon, active: view === "chat", onClick: () => go("chat"), count: state.status === "connected" ? fileCount : undefined },
  ]

  const sidebar = (
    <Sidebar
      state={state}
      engine={engine}
      nav={navItems}
      canEnd={canEnd}
      onEnd={() => setEndOpen(true)}
      onHow={() => (setMenuOpen(false), setHowOpen(true))}
      onCollapse={() => setCollapsed(true)}
    />
  )

  return (
    <div className="h-dvh bg-shell">
      {winter && <Snowfall />}
      <div className="flex h-dvh">
        {/* Desktop sidebar */}
        {collapsed ? (
          <div className="hidden w-14 flex-col items-center gap-4 py-4 lg:flex">
            <LogoMark />
            <Button variant="ghost" size="icon-sm" onClick={() => setCollapsed(false)} aria-label="Expand sidebar">
              <PanelLeftIcon />
            </Button>
          </div>
        ) : (
          <aside className="hidden w-[232px] shrink-0 lg:flex">{sidebar}</aside>
        )}

        <main className="flex min-w-0 flex-1 flex-col bg-background lg:border-l lg:border-black/5">
          {/* Top bar */}
          <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 lg:m-4 lg:mx-7 lg:mb-0 lg:h-12 lg:rounded-2xl lg:border lg:px-4 lg:py-0 lg:pr-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/about" className="lg:hidden" aria-label="About ShareHat">
                <LogoMark className="size-7" />
              </Link>
              <span className="hidden lg:inline">Session</span>
              <span aria-hidden className="hidden lg:inline">
                ›
              </span>
              <span className="hidden font-medium text-foreground lg:inline">{view === "connect" ? "Connect" : "Chat & files"}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label={winter ? "Turn off winter theme" : "Turn on winter theme"}
                aria-pressed={winter}
                title={winter ? "Winter theme on" : "Winter theme"}
                onClick={() => {
                  setWinter(!winter)
                  if (!winter) track("winter-theme", { once: true })
                }}
                className={cn("rounded-full", winter && "bg-sky text-sky-foreground hover:bg-sky")}
              >
                <SnowflakeIcon className="size-[18px]" />
              </Button>
              <StatusPill state={state} compact={false} className="max-sm:hidden" />
              <StatusPill state={state} compact className="sm:hidden" />
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu">
                    <MenuIcon className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="p-0">
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <SheetDescription className="sr-only">Session and help</SheetDescription>
                  {sidebar}
                </SheetContent>
              </Sheet>
            </div>
          </header>

          <DropZone engine={engine} className="flex min-h-0 flex-1 flex-col">
            <Content
              state={state}
              engine={engine}
              view={view}
              filter={filter}
              setFilter={setFilter}
              onScan={() => void ensureMediaAccess("camera").then((ok) => ok && setScanOpen(true))}
              onGoConnect={() => go("connect")}
            />
          </DropZone>

          {/* Mobile tab bar */}
          <nav aria-label="Sections" className={cn("pb-safe flex shrink-0 border-t bg-background px-2 pt-1.5 lg:hidden", keyboardOpen && "hidden")}>
            {[
              { l: "Connect", i: LinkIcon, on: view === "connect", f: () => go("connect") },
              { l: "Chat", i: MessageSquareIcon, on: view === "chat" && filter !== "files", f: () => go("chat") },
              { l: "Files", i: FolderIcon, on: view === "chat" && filter === "files", f: () => go("chat", "files"), n: fileCount },
            ].map((t) => (
              <button
                key={t.l}
                type="button"
                onClick={t.f}
                aria-current={t.on ? "page" : undefined}
                className={cn("relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 active:bg-muted", t.on ? "font-semibold text-foreground" : "text-muted-foreground")}
              >
                <motion.span animate={{ scale: t.on ? 1.1 : 1, y: t.on ? -1 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 26 }} className="flex"><t.i className={cn("size-5", t.on && "fill-foreground/10")} strokeWidth={t.on ? 2.2 : 1.8} /></motion.span>
                {t.l}
                {!!t.n && <motion.span key={t.n} initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 22 }} className="tabular absolute top-1 left-[calc(50%+6px)] flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground" aria-label={`${t.n} files`}>{t.n}</motion.span>}
              </button>
            ))}
          </nav>
        </main>
      </div>

      <MediaAccessHost />
      <ShareSheetHost />
      <QrScanner open={scanOpen} onOpenChange={setScanOpen} onCode={(c) => engine.join(c)} onTypeInstead={() => setView("connect")} />
      <EndSessionDialog open={endOpen} onOpenChange={setEndOpen} onConfirm={() => engine.endSession()} unsaved={engine.unsavedFiles()} connected={state.status === "connected"} mode={state.group ? (state.role === "host" ? "group-host" : "group-member") : "pair"} />
      <HowItWorksDialog open={howOpen} onOpenChange={setHowOpen} />
    </div>
  )
}

function Content(props: {
  state: SessionState
  engine: ShareHatSession
  view: View
  filter: Filter
  setFilter: (f: Filter) => void
  onScan: () => void
  onGoConnect: () => void
}) {
  const { state, engine, view, filter, setFilter } = props
  const scroll = "flex-1 overflow-y-auto px-4 py-5 md:px-7"

  if (state.status === "offline" && !state.roomCode) return <div className={scroll}><OfflinePanel /></div>
  if (state.status === "ended" && state.joinError) return <div className={scroll}><LinkErrorPanel state={state} engine={engine} onTypeCode={() => engine.startNewSession()} /></div>
  if (state.status === "ended") return <div className={scroll}><EndedPanel state={state} engine={engine} /></div>
  if (state.status === "failed" && !(view === "chat" && state.everConnected)) return <div className={scroll}><FailedPanel engine={engine} /></div>
  const guestConnecting = (state.role === "guest" && state.status === "connecting") || (state.joinedFromLink && (state.status === "joining" || state.status === "starting"))
  if (guestConnecting) return <div className={scroll}><JoiningPanel state={state} engine={engine} /></div>

  if (view === "connect") {
    return (
      <div className={scroll}>
        {state.status === "connected" && !state.group ? (
          <ConnectedSummary state={state} />
        ) : (
          <PairingPanel state={state} engine={engine} onScan={props.onScan} mobile={typeof window !== "undefined" && window.innerWidth < 768} />
        )}
      </div>
    )
  }

  const connected = state.status === "connected"
  const files = state.items.filter((i) => i.kind === "file").length
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const shell = useRef<HTMLDivElement>(null)
  const bell = useRef<HTMLButtonElement>(null)
  // Nudged: shake the chat (or just flash it when motion is reduced).
  useEffect(() => {
    if (!state.nudgedAt || !shell.current) return
    haptic([90, 50, 90, 50, 140])
    if (state.prefs.sound) nudgeSound()
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) animate(shell.current, { backgroundColor: ["rgba(185,168,245,.35)", "rgba(185,168,245,0)"] }, { duration: 0.8 })
    else animate(shell.current, { x: [0, -14, 14, -10, 10, -6, 6, -2, 0], rotate: [0, -0.6, 0.6, -0.4, 0.4, 0] }, { duration: 0.6, ease: "easeInOut" })
  }, [state.nudgedAt])
  const sendNudge = () => {
    if (!engine.nudge()) return
    haptic(12)
    if (state.prefs.sound) nudgeSentSound()
    if (bell.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) animate(bell.current, { rotate: [0, -22, 20, -14, 10, 0] }, { duration: 0.55 })
  }
  const incoming = state.items.find((i): i is FileItem => i.kind === "file" && i.dir === "in" && i.state === "receiving")
  const group = state.group
  const joined = state.members.filter((m) => m.profile)
  const activeMember = group ? state.members.find((m) => m.activity && m.profile) : undefined
  const ACT = { typing: "is typing…", choosing: "is choosing a file…", dragging: "is dropping files…" } as const
  const [membersOpen, setMembersOpen] = useState(false)
  const savable = state.items.filter((i): i is FileItem => i.kind === "file" && i.state === "done" && !!i.url)
  const live = group
    ? incoming
      ? `${incoming.fromProfile?.name.split(" ")[1] ?? "Someone"} is sending ${incoming.name}`
      : activeMember
        ? `${activeMember.profile!.name.split(" ")[1]} ${ACT[activeMember.activity!]}`
        : ""
    : incoming
    ? `sending ${incoming.name} · ${incoming.size ? Math.min(100, Math.round((incoming.bytes / incoming.size) * 100)) : 0}%`
    : state.peerActivity === "typing"
      ? "typing…"
      : state.peerActivity === "choosing"
        ? "choosing a file…"
        : state.peerActivity === "dragging"
          ? "dropping files…"
          : state.peerAway
            ? "away"
            : ""
  return (
    <div ref={shell} className="flex min-h-0 flex-1 flex-col gap-4 rounded-3xl px-4 pt-5 pb-4 md:px-7">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {group ? (
            <button type="button" onClick={() => setMembersOpen(true)} className="flex shrink-0 -space-x-3 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30" aria-label="People in this group">
              {joined.slice(0, 4).map((m) => (
                <span key={m.id} className="relative">
                  <Avatar profile={m.profile!} size={40} ring className={cn(!m.online && "opacity-50 grayscale")} />
                  {m.activity && <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-lavender-foreground ring-2 ring-white" aria-hidden />}
                </span>
              ))}
              {!joined.length && <span className="flex size-10 items-center justify-center rounded-full bg-muted ring-2 ring-white"><UsersIcon className="size-5 text-muted-foreground" /></span>}
            </button>
          ) : (
            state.everConnected && state.peerProfile && <Avatar profile={state.peerProfile} size={44} className={cn(!connected && "opacity-50 grayscale")} />
          )}
          <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight md:text-[28px]">{group ? `Group · ${joined.length + 1}` : state.everConnected ? state.peerProfile?.name ?? "Other device" : "Not connected yet"}</h1>
          <p className="truncate text-sm text-muted-foreground" aria-live="polite">
            {connected && live ? (
              <motion.span key={incoming ? "sending" : live} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-medium text-lavender-foreground">
                {live}
              </motion.span>
            ) : group ? (
              joined.length ? `You, ${joined.map((m) => m.profile!.name).join(", ")}` : "Waiting for people to join"
            ) : connected ? `${state.peerName ? `${state.peerName} · ` : ""}${state.route === "relay" ? "via relay · encrypted" : "direct · encrypted"}` : state.everConnected ? `${state.peerName ? `${state.peerName} · ` : ""}not connected` : (
              <>
                Not connected.{" "}
                <button type="button" className="font-medium text-foreground underline underline-offset-2" onClick={props.onGoConnect}>
                  Connect a device
                </button>
              </>
            )}
          </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
        {filter === "files" && savable.length >= 2 && (
          <Button variant="secondary" className="pointer-coarse:h-11" onClick={() => (track("zip-all"), void saveAllAsZip(savable, `ShareHat-files-${savable.length}.zip`).then(() => savable.forEach((f) => f.dir === "in" && engine.markSaved(f.id))))}>
            <DownloadIcon /> Save all · {savable.length}
          </Button>
        )}
        {group && (
          <Button variant="secondary" size="icon" className="pointer-coarse:size-11" onClick={() => setMembersOpen(true)} aria-label="Group members" title="Members">
            <UsersIcon />
          </Button>
        )}
        {connected && (
          <Button ref={bell} variant="secondary" size="icon" className="pointer-coarse:size-11" onClick={sendNudge} aria-label={group ? "Nudge everyone" : `Nudge ${state.peerProfile?.name ?? "them"}`} title="Nudge">
            <BellRingIcon />
          </Button>
        )}
        <Button variant="secondary" size="icon" className="pointer-coarse:size-11" onClick={() => setPrivacyOpen(true)} aria-label="Chat settings">
          <Settings2Icon />
        </Button>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="max-lg:hidden">
          <TabsList aria-label="Show">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="files">Files{files ? ` · ${files}` : ""}</TabsTrigger>
          </TabsList>
        </Tabs>
        </div>
        <PrivacyDialog open={privacyOpen} onOpenChange={setPrivacyOpen} state={state} engine={engine} />
        {group && <MembersDialog open={membersOpen} onOpenChange={setMembersOpen} state={state} engine={engine} />}
      </div>
      <section className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto border-t pt-5" aria-label="Messages and files">
        <Conversation
          me={myProfile()}
          peer={group ? activeMember?.profile ?? null : state.peerProfile}
          activity={connected ? (group ? activeMember?.activity ?? null : state.peerActivity) : null}
          members={group ? state.members : undefined}
          receipts={state.prefs.receipts}
          items={state.items}
          engine={engine}
          filter={filter}
          empty={
            <div className="flex h-full min-h-48 flex-col items-center justify-center gap-1 text-center text-sm text-muted-foreground">
              <p className="font-medium text-foreground">{filter === "files" ? "No files yet" : "Nothing here yet"}</p>
              <p>{filter === "files" ? "Drop a file here to send it." : "Type a message, or drop a file."}</p>
            </div>
          }
        />
      </section>
      {state.everConnected && !connected && <ReconnectBar state={state} engine={engine} />}
      <AnimatePresence>
        {connected && !group && state.pairOffer && state.peerProfile && (
          <motion.div key="remember" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="flex shrink-0 items-center gap-2.5 rounded-full bg-mint py-1.5 pr-1.5 pl-2 text-mint-foreground">
            <Avatar profile={state.peerProfile} size={28} />
            <p className="min-w-0 flex-1 truncate text-[13px] sm:text-sm" title="Next time, connect with one tap, no code.">
              <strong className="font-semibold">{`Remember ${state.peerProfile.name}?`}</strong>
              <span className="max-sm:hidden"> Next time, connect with one tap, no code.</span>
            </p>
            <Button size="sm" className="h-8 shrink-0 rounded-full pointer-coarse:h-10" onClick={() => engine.rememberPeer()}>
              Remember
            </Button>
            <Button size="icon-sm" variant="ghost" className="shrink-0 rounded-full text-mint-foreground hover:bg-white/50 pointer-coarse:size-10" onClick={() => engine.dismissPairOffer()} aria-label="Not now">
              <XIcon />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
      <Composer engine={engine} connected={connected} className="shrink-0" />
      {connected && files > 0 && (
        <p className="-mt-2 shrink-0 text-center text-xs text-muted-foreground">Files stay only in this tab. Save them before you end.</p>
      )}
    </div>
  )
}

function ConnectedSummary({ state }: { state: SessionState }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="text-[28px] font-semibold tracking-tight">You’re connected</h1>
      <div className="rounded-3xl bg-mint p-6 text-mint-foreground">
        <div className="flex items-center gap-3">
          {state.peerProfile && <Avatar profile={state.peerProfile} size={48} ring />}
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{state.peerProfile?.name ?? "The other device"}</p>
            <p className="truncate text-sm opacity-90">{state.peerName ? `${state.peerName} · ` : ""}{state.route === "relay" ? "via relay · encrypted" : "direct · encrypted"}</p>
          </div>
        </div>
        <p className="tabular mt-4 text-sm">Room {formatCode(state.roomCode)}</p>
      </div>
      <p className="text-sm text-muted-foreground">One room, two devices. End this session to pair another.</p>
    </div>
  )
}

type NavItem = { label: string; icon: LucideIcon; active: boolean; onClick: () => void; count?: number }

function Sidebar({ state, engine, nav, canEnd, onEnd, onHow, onCollapse }: { state: SessionState; engine: ShareHatSession; nav: NavItem[]; canEnd: boolean; onEnd: () => void; onHow: () => void; onCollapse: () => void }) {
  const item = "flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium transition-colors outline-none hover:bg-white/60 focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-[0.98] pointer-coarse:h-12"
  return (
    <div className="flex h-full w-full flex-col gap-1 px-3.5 py-5">
      <div className="flex items-center justify-between px-1.5 pb-5">
        <Link to="/about" aria-label="About ShareHat">
          <Logo />
        </Link>
        <Button variant="ghost" size="icon-sm" onClick={onCollapse} aria-label="Collapse sidebar" className="max-lg:hidden">
          <PanelLeftIcon />
        </Button>
      </div>
      <p className="px-1.5 pb-1.5 text-xs text-muted-foreground">Session</p>
      {nav.map((n) => (
        <button key={n.label} type="button" onClick={n.onClick} aria-current={n.active ? "page" : undefined} className={cn(item, n.active && "bg-white shadow-xs hover:bg-white")}>
          <n.icon className="size-4" />
          {n.label}
          {!!n.count && <motion.span key={n.count} initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 22 }} className="tabular ml-auto flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">{n.count}</motion.span>}
        </button>
      ))}
      <p className="px-1.5 pt-6 pb-1.5 text-xs text-muted-foreground">Help</p>
      <button type="button" className={item} onClick={onHow}>
        <CircleHelpIcon className="size-4" /> How it works
      </button>
      <a href="/blog/" className={item}>
        <BookOpenIcon className="size-4" /> Guides
      </a>
      <Link to="/privacy" className={item}>
        <ShieldIcon className="size-4" /> Privacy
      </Link>
      <Link to="/extension" className={item}>
        <PuzzleIcon className="size-4" /> Chrome extension
      </Link>
      <LangToggle className={item} />

      {state.roomCode && state.status !== "ended" && (
        <div className="mt-auto flex flex-col gap-3 rounded-2xl bg-white/70 p-3.5">
          <div className="flex items-center gap-2.5">
            <Avatar profile={myProfile()} size={32} />
            <div className="min-w-0 leading-tight">
              <p className="text-[11px] text-muted-foreground">You’re</p>
              <p className="truncate text-[13px] font-semibold">{myProfile().name}</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="tabular text-[15px] font-semibold tracking-wider">{formatCode(state.roomCode)}</span>
            <Button variant="white" size="sm" className="h-7 text-[11px] pointer-coarse:h-10" onClick={() => shareInvite(engine)}>
              Copy link
            </Button>
          </div>
          <SessionTimer expiresAt={state.expiresAt} />
          {canEnd && (
            <Button variant="destructive-soft" size="sm" className="h-9 rounded-xl text-[13px]" onClick={onEnd}>
              {state.group && state.role !== "host" ? "Leave group" : "End session"}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Shown in the chat when the link drops: who it was, what's happening, and one button to fix it. */
function ReconnectBar({ state, engine }: { state: SessionState; engine: ShareHatSession }) {
  const trying = state.status === "connecting" || state.status === "joining"
  const name = state.peerProfile?.name ?? state.peerLeft ?? "the other device"
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex shrink-0 flex-wrap items-center gap-3 rounded-2xl bg-lavender px-4 py-3 text-lavender-foreground"
      role="status"
      aria-live="polite"
    >
      <Shape shape={trying ? "flower" : "gem"} spin={trying ? "fast" : undefined} size={18} />
      <p className="min-w-0 flex-1 text-sm">
        {trying ? (
          <>
            <strong className="font-semibold">Reconnecting to {name}…</strong> Keep ShareHat open on both devices.
          </>
        ) : (
          <>
            <strong className="font-semibold">Lost connection to {name}.</strong> Your chat is still here. Messages you type will send once you’re back.
          </>
        )}
      </p>
      <Button size="sm" className="h-9 px-4 pointer-coarse:h-11" onClick={() => engine.reconnect()} disabled={trying}>
        <RefreshCwIcon className={cn(trying && "animate-spin")} /> {trying ? "Reconnecting" : "Reconnect"}
      </Button>
    </motion.div>
  )
}

/** Two switches, like WhatsApp: share live activity; send and see read receipts (both ways). */
function PrivacyDialog({ open, onOpenChange, state, engine }: { open: boolean; onOpenChange: (o: boolean) => void; state: SessionState; engine: ShareHatSession }) {
  const row = "flex items-start justify-between gap-4 rounded-2xl bg-muted p-4"
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Chat settings</DialogTitle>
          <DialogDescription>Only activity is shared, never what you type. Alerts stay on this device.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <label className={row}>
            <span>
              <span className="block font-medium">Show my activity</span>
              <span className="block text-sm text-muted-foreground">Typing, choosing or dropping files, away, copied and saved.</span>
            </span>
            <Switch checked={state.prefs.activity} onCheckedChange={(v) => engine.setPrefs({ activity: v })} aria-label="Show my activity" />
          </label>
          <label className={row}>
            <span>
              <span className="block font-medium">Read receipts</span>
              <span className="block text-sm text-muted-foreground">Turn off and you won’t send or see “seen” ticks.</span>
            </span>
            <Switch checked={state.prefs.receipts} onCheckedChange={(v) => engine.setPrefs({ receipts: v })} aria-label="Read receipts" />
          </label>
          <label className={row}>
            <span>
              <span className="block font-medium">Notifications</span>
              <span className="block text-sm text-muted-foreground">Alert me when something arrives while ShareHat is in the background. Secrets and codes are never shown.</span>
            </span>
            <Switch
              checked={state.prefs.notify}
              onCheckedChange={async (v) => {
                if (!v) return engine.setPrefs({ notify: false })
                const ok = await askNotifications()
                engine.setPrefs({ notify: ok })
                if (!ok) toast("Notifications are blocked", { description: "Allow them for this site in your browser settings." })
              }}
              aria-label="Notifications"
            />
          </label>
          <div className={row}>
            <span>
              <span className="block font-medium">Appearance</span>
              <span className="block text-sm text-muted-foreground">Light, dark, or match this device.</span>
            </span>
            <div role="radiogroup" aria-label="Appearance" className="flex shrink-0 gap-1">
              {(["system", "light", "dark"] as const).map((t) => (
                <Button key={t} type="button" size="sm" role="radio" aria-checked={state.prefs.theme === t} variant={state.prefs.theme === t ? "default" : "white"} className="h-8 px-3 capitalize pointer-coarse:h-10" onClick={() => engine.setPrefs({ theme: t })}>
                  {t === "system" ? "Auto" : t}
                </Button>
              ))}
            </div>
          </div>
          <div className={row}>
            <span>
              <span className="block font-medium">Language</span>
              <span className="block text-sm text-muted-foreground">English or Hindi.</span>
            </span>
            <LangChoice />
          </div>
          <label className={row}>
            <span>
              <span className="block font-medium">Sounds</span>
              <span className="block text-sm text-muted-foreground">A soft ping for new messages and files in the background.</span>
            </span>
            <Switch checked={state.prefs.sound} onCheckedChange={(v) => engine.setPrefs({ sound: v })} aria-label="Sounds" />
          </label>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Who's in the group; the creator can lock it or remove people. */
function MembersDialog({ open, onOpenChange, state, engine }: { open: boolean; onOpenChange: (o: boolean) => void; state: SessionState; engine: ShareHatSession }) {
  const host = state.role === "host"
  const me = myProfile()
  const people = state.members.filter((m) => m.profile)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Group · {people.length + 1} of 5</DialogTitle>
          <DialogDescription>Code {formatCode(state.roomCode)}. Everyone here sees every message and file.</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          <li className="flex items-center gap-3 rounded-2xl bg-muted p-3">
            <Avatar profile={me} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{me.name} (you)</span>
              <span className="block text-xs text-muted-foreground">{host ? "Created this group" : "Member"}</span>
            </span>
          </li>
          {people.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-muted p-3">
              <Avatar profile={m.profile!} size={40} className={cn(!m.online && "opacity-50 grayscale")} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{m.profile!.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {m.device ?? "Device"} · {m.online ? (m.away ? "away" : m.activity ? "typing…" : "online") : "reconnecting…"}
                </span>
              </span>
              {host && (
                <Button size="sm" variant="destructive-soft" className="h-8 pointer-coarse:h-10" onClick={() => engine.removeMember(m.id)} aria-label={`Remove ${m.profile!.name}`}>
                  Remove
                </Button>
              )}
            </li>
          ))}
          {!people.length && <li className="rounded-2xl border border-dashed p-4 text-center text-sm text-muted-foreground">No one has joined yet. Share the code.</li>}
        </ul>
        {host && (
          <label className="flex items-start justify-between gap-4 rounded-2xl border p-4">
            <span>
              <span className="block font-medium">Lock group</span>
              <span className="block text-sm text-muted-foreground">Stop anyone new from joining.</span>
            </span>
            <Switch checked={state.locked} onCheckedChange={(v) => engine.lockRoom(v)} aria-label="Lock group" />
          </label>
        )}
        <Button variant="secondary" onClick={() => shareInvite(engine)} disabled={state.locked || people.length >= 4}>
          <LinkIcon /> {state.locked ? "Group is locked" : people.length >= 4 ? "Group is full" : "Copy invite link"}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
