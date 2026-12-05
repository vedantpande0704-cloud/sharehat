import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  CircleHelpIcon,
  FolderIcon,
  LinkIcon,
  MenuIcon,
  MessageSquareIcon,
  MonitorIcon,
  PanelLeftIcon,
  PuzzleIcon,
  ShieldIcon,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Logo, LogoMark } from "@/components/sharehat/Logo"
import { StatusPill } from "@/components/sharehat/StatusPill"
import { SessionTimer } from "@/components/sharehat/SessionTimer"
import { QrScanner } from "@/components/sharehat/QrScanner"
import { Conversation, type Filter } from "@/components/sharehat/Conversation"
import { Composer, DropZone } from "@/components/sharehat/Composer"
import { EndSessionDialog, HowItWorksDialog } from "@/components/sharehat/Dialogs"
import { EndedPanel, FailedPanel, JoiningPanel, LinkErrorPanel, OfflinePanel, PairingPanel, formatCode, shareInvite } from "@/components/sharehat/Panels"
import { useShareHatSession } from "@/session/useSession"
import type { SessionState, ShareHatSession } from "@/session/engine"
import { isTouchDevice } from "@/lib/device"
import { cn } from "@/lib/utils"
import { SERVER_URL } from "@/lib/config"

type View = "connect" | "chat"

export default function AppPage() {
  const [params, setParams] = useSearchParams()
  const initialRoom = useMemo(() => params.get("room"), []) // eslint-disable-line react-hooks/exhaustive-deps
  const { engine, state } = useShareHatSession({ serverUrl: SERVER_URL, initialRoom })

  const [view, setView] = useState<View>("connect")
  const [filter, setFilter] = useState<Filter>("all")
  const [pairTab, setPairTab] = useState(() => (isTouchDevice() ? "join" : "show"))
  const [scanOpen, setScanOpen] = useState(false)
  const [endOpen, setEndOpen] = useState(false)
  const [howOpen, setHowOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  // Drop ?room= once used, so a refresh doesn't retry an old link.
  useEffect(() => {
    if (initialRoom) setParams({}, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Jump to the conversation when a device connects.
  const wasConnected = useRef(false)
  useEffect(() => {
    const now = state.status === "connected"
    if (now && !wasConnected.current) setView("chat")
    if ((state.status === "waiting" && wasConnected.current) || state.status === "ended") setView("connect")
    wasConnected.current = now
  }, [state.status])

  useEffect(() => {
    document.title = state.status === "connected" ? `Connected · ShareHat` : state.roomCode ? `${formatCode(state.roomCode)} · ShareHat` : "ShareHat"
  }, [state.status, state.roomCode])

  const fileCount = state.status === "ended" ? 0 : state.items.filter((i) => i.kind === "file").length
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
    <div className="min-h-dvh bg-page lg:p-6">
      <div className="mx-auto flex h-dvh max-w-[1392px] bg-shell lg:h-[calc(100dvh-3rem)] lg:rounded-[28px] lg:p-2 lg:shadow-[0_30px_60px_-30px_rgba(17,17,17,.25)]">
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

        <main className="flex min-w-0 flex-1 flex-col bg-background lg:rounded-[22px]">
          {/* Top bar */}
          <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 lg:m-4 lg:mx-7 lg:mb-0 lg:h-12 lg:rounded-2xl lg:border lg:px-4 lg:py-0 lg:pr-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to="/" className="lg:hidden" aria-label="ShareHat home">
                <LogoMark className="size-7" />
              </Link>
              <span className="hidden lg:inline">Session</span>
              <span aria-hidden className="hidden lg:inline">
                ›
              </span>
              <span className="hidden font-medium text-foreground lg:inline">{view === "connect" ? "Connect" : "Chat & files"}</span>
            </div>
            <div className="flex items-center gap-1">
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
              pairTab={pairTab}
              setPairTab={setPairTab}
              onScan={() => setScanOpen(true)}
              onGoConnect={() => go("connect")}
            />
          </DropZone>

          {/* Mobile tab bar */}
          <nav aria-label="Sections" className="pb-safe flex shrink-0 border-t bg-background px-2 pt-1.5 md:hidden">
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
                className={cn("relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px]", t.on ? "font-semibold text-foreground" : "text-muted-foreground")}
              >
                <t.i className={cn("size-5", t.on && "fill-foreground/10")} strokeWidth={t.on ? 2.2 : 1.8} />
                {t.l}
                {!!t.n && <span className="tabular absolute top-1 left-[calc(50%+6px)] flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">{t.n}</span>}
              </button>
            ))}
          </nav>
        </main>
      </div>

      <QrScanner open={scanOpen} onOpenChange={setScanOpen} onCode={(c) => engine.join(c)} onTypeInstead={() => (setView("connect"), setPairTab("join"))} />
      <EndSessionDialog open={endOpen} onOpenChange={setEndOpen} onConfirm={() => engine.endSession()} unsaved={engine.unsavedFiles()} connected={state.status === "connected"} />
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
  pairTab: string
  setPairTab: (t: string) => void
  onScan: () => void
  onGoConnect: () => void
}) {
  const { state, engine, view, filter, setFilter } = props
  const scroll = "flex-1 overflow-y-auto px-4 py-6 md:px-7"

  if (state.status === "offline" && !state.roomCode) return <div className={scroll}><OfflinePanel /></div>
  if (state.status === "ended" && state.joinError) return <div className={scroll}><LinkErrorPanel state={state} engine={engine} onTypeCode={() => (engine.startNewSession(), props.setPairTab("join"))} /></div>
  if (state.status === "ended") return <div className={scroll}><EndedPanel state={state} engine={engine} /></div>
  if (state.status === "failed") return <div className={scroll}><FailedPanel engine={engine} /></div>
  const guestConnecting = (state.role === "guest" && state.status === "connecting") || (state.joinedFromLink && (state.status === "joining" || state.status === "starting"))
  if (guestConnecting) return <div className={scroll}><JoiningPanel state={state} engine={engine} /></div>

  if (view === "connect") {
    return (
      <div className={scroll}>
        {state.peerLeft && (
          <p role="status" className="mb-5 rounded-2xl bg-peach px-4 py-3 text-sm text-peach-foreground">
            <strong className="font-semibold">{state.peerLeft} disconnected.</strong> Keep this tab open: they can rejoin with the same code until the room closes.
          </p>
        )}
        {state.status === "connected" ? (
          <ConnectedSummary state={state} />
        ) : (
          <PairingPanel state={state} engine={engine} onScan={props.onScan} tab={props.pairTab} onTabChange={props.setPairTab} mobile={typeof window !== "undefined" && window.innerWidth < 768} />
        )}
      </div>
    )
  }

  const connected = state.status === "connected"
  const files = state.items.filter((i) => i.kind === "file").length
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pt-5 pb-4 md:px-7">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight md:text-[28px]">{connected ? state.peerName ?? "Connected device" : "Not connected yet"}</h1>
          <p className="text-sm text-muted-foreground">
            {connected ? (state.route === "relay" ? "Connected via a relay. It forwards encrypted data it can’t read." : "Connected directly. Nothing passes through our server.") : (
              <>
                Messages you write now are queued.{" "}
                <button type="button" className="font-medium text-foreground underline underline-offset-2" onClick={props.onGoConnect}>
                  Connect a device
                </button>
              </>
            )}
          </p>
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="max-md:hidden">
          <TabsList aria-label="Show">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="files">Files{files ? ` · ${files}` : ""}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <section className="min-h-0 flex-1 overflow-y-auto border-t pt-5" aria-label="Messages and files">
        <Conversation
          items={state.items}
          engine={engine}
          filter={filter}
          empty={
            <div className="flex h-full min-h-48 flex-col items-center justify-center gap-1 text-center text-sm text-muted-foreground">
              <p className="font-medium text-foreground">{filter === "files" ? "No files yet" : "Nothing here yet"}</p>
              <p>{filter === "files" ? "Attach or drop a file to send it." : "Type a message or drop a file to send it."}</p>
            </div>
          }
        />
      </section>
      <Composer engine={engine} connected={connected} className="shrink-0" />
      {connected && files > 0 && (
        <p className="-mt-2 shrink-0 text-center text-xs text-muted-foreground">Files live only in this tab’s memory. Save the ones you need before you end the session.</p>
      )}
    </div>
  )
}

function ConnectedSummary({ state }: { state: SessionState }) {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <h1 className="text-[28px] font-semibold tracking-tight">You’re connected</h1>
      <div className="rounded-3xl bg-mint p-6 text-mint-foreground">
        <p className="text-lg font-semibold">{state.peerName ?? "The other device"}</p>
        <p className="mt-1 opacity-90">{state.route === "relay" ? "Via a relay that forwards encrypted data it can’t read." : "Direct, encrypted connection. Nothing passes through our server."}</p>
        <p className="tabular mt-4 text-sm">Room {formatCode(state.roomCode)}</p>
      </div>
      <p className="text-sm text-muted-foreground">A room connects exactly two devices. To pair a different device, end this session first.</p>
    </div>
  )
}

type NavItem = { label: string; icon: LucideIcon; active: boolean; onClick: () => void; count?: number }

function Sidebar({ state, engine, nav, canEnd, onEnd, onHow, onCollapse }: { state: SessionState; engine: ShareHatSession; nav: NavItem[]; canEnd: boolean; onEnd: () => void; onHow: () => void; onCollapse: () => void }) {
  const item = "flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium transition-colors hover:bg-white/60"
  return (
    <div className="flex h-full w-full flex-col gap-1 px-3.5 py-5">
      <div className="flex items-center justify-between px-1.5 pb-5">
        <Link to="/" aria-label="ShareHat home">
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
          {!!n.count && <span className="tabular ml-auto flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">{n.count}</span>}
        </button>
      ))}
      <p className="px-1.5 pt-6 pb-1.5 text-xs text-muted-foreground">Help</p>
      <button type="button" className={item} onClick={onHow}>
        <CircleHelpIcon className="size-4" /> How it works
      </button>
      <Link to="/privacy" className={item}>
        <ShieldIcon className="size-4" /> Privacy &amp; security
      </Link>
      <p className="px-1.5 pt-6 pb-1.5 text-xs text-muted-foreground">Get ShareHat</p>
      <Link to="/extension" className={item}>
        <PuzzleIcon className="size-4" /> Chrome extension
      </Link>
      <Link to="/?s=everywhere" className={item}>
        <MonitorIcon className="size-4" /> Windows app
      </Link>

      {state.roomCode && state.status !== "ended" && (
        <div className="mt-auto flex flex-col gap-3 rounded-2xl bg-white/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="tabular text-[15px] font-semibold tracking-wider">{formatCode(state.roomCode)}</span>
            <Button variant="white" size="sm" className="h-7 text-[11px]" onClick={() => shareInvite(engine)}>
              Copy link
            </Button>
          </div>
          <SessionTimer expiresAt={state.expiresAt} />
          {canEnd && (
            <Button variant="destructive-soft" size="sm" className="h-9 rounded-xl text-[13px]" onClick={onEnd}>
              End session
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
