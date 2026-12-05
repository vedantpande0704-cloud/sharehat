import { useCallback, useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { ClipboardIcon, LinkIcon, PanelTopIcon, RefreshCwIcon, SettingsIcon } from "lucide-react"
import { toast } from "sonner"
import "@/index.css"
import { ErrorBoundary } from "@/components/sharehat/ErrorBoundary"
import { Toaster } from "@/components/ui/sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Logo } from "@/components/sharehat/Logo"
import { StatusPill } from "@/components/sharehat/StatusPill"
import { CodeTiles } from "@/components/sharehat/CodeTiles"
import { QrCode } from "@/components/sharehat/QrCode"
import { JoinForm } from "@/components/sharehat/JoinForm"
import { SessionTimer } from "@/components/sharehat/SessionTimer"
import { Conversation, type Filter } from "@/components/sharehat/Conversation"
import { Composer, DropZone } from "@/components/sharehat/Composer"
import { EndSessionDialog, HowItWorksDialog } from "@/components/sharehat/Dialogs"
import { FailedPanel, formatCode, shareInvite } from "@/components/sharehat/Panels"
import { useShareHatSession } from "@/session/useSession"
import { copyText } from "@/lib/clipboard"
import { LIVE_SERVER, LOCAL_SERVER, loadSettings, setServer, type ExtSettings } from "./settings"
import { cn } from "@/lib/utils"

type Tab = "connect" | "chat" | "files"

function SidePanel({ initial }: { initial: ExtSettings }) {
  const [settings, setSettings] = useState(initial)
  const [tab, setTab] = useState<Tab>("connect")
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [endOpen, setEndOpen] = useState(false)
  const [howOpen, setHowOpen] = useState(false)
  const tabRef = useRef(tab)
  tabRef.current = tab

  const { engine, state } = useShareHatSession(
    {
      serverUrl: settings.serverUrl,
      autoRestart: true,
      onTextReceived: async (text, item) => {
        if (settings.autoCopy && document.hasFocus() && (await copyText(text))) {
          engine.markCopied(item.id)
          toast("Copied to your clipboard")
        }
        if (settings.notifications && (!document.hasFocus() || tabRef.current !== "chat")) {
          chrome.runtime.sendMessage({ type: "SHAREHAT_NOTIFY", title: "ShareHat · new message", message: text.slice(0, 120) }).catch(() => {})
        }
      },
      onFileReceived: (f) => {
        if (settings.notifications && !document.hasFocus()) chrome.runtime.sendMessage({ type: "SHAREHAT_NOTIFY", title: "ShareHat · file received", message: f.name }).catch(() => {})
      },
    },
    settings.serverUrl
  )

  // Mirror status to the toolbar badge and popup.
  useEffect(() => {
    const status = state.status === "connected" && state.route === "relay" ? "relayed" : state.status
    chrome.runtime.sendMessage({ type: "SHAREHAT_STATUS_UPDATE", status, roomCode: state.roomCode, expiresAt: state.expiresAt, peerName: state.peerName }).catch(() => {})
  }, [state.status, state.route, state.roomCode, state.expiresAt, state.peerName])

  // Tell the popup and badge when the panel closes (the connection closes with it).
  useEffect(() => {
    const bye = () => chrome.runtime.sendMessage({ type: "SHAREHAT_STATUS_UPDATE", status: "closed" }).catch(() => {})
    window.addEventListener("pagehide", bye)
    return () => window.removeEventListener("pagehide", bye)
  }, [])

  // Switch to chat on connect; explain why a session restarted.
  const prev = useRef(state.status)
  useEffect(() => {
    if (state.status === "connected" && prev.current !== "connected") setTab("chat")
    prev.current = state.status
  }, [state.status])
  useEffect(() => {
    if (!state.endReason) return
    const msg = { expired: "The room closed after 30 minutes", "ended-by-peer": "The other device ended the session", "host-left": "The other device closed ShareHat", "you-ended": "Session ended", removed: "You were removed from the group" }[state.endReason]
    toast(msg, { description: "A fresh code is ready." })
    setTab("connect")
  }, [state.endReason])

  // Text queued from the right-click menu or popup.
  const drain = useCallback(() => {
    chrome.storage.local.get(["pendingExtMessages"], (res) => {
      const queue = Array.isArray(res.pendingExtMessages) ? (res.pendingExtMessages as { text: string }[]) : []
      if (!queue.length) return
      chrome.storage.local.set({ pendingExtMessages: [] }, () => {
        queue.forEach((q) => q?.text && engine.sendText(q.text))
        setTab("chat")
      })
    })
  }, [engine])
  useEffect(() => {
    drain()
    const onMsg = (m: { type?: string }) => m?.type === "SHAREHAT_EXT_QUEUE_UPDATED" && drain()
    chrome.runtime.onMessage.addListener(onMsg)
    const onStore = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== "local") return
      setSettings((s) => ({
        serverUrl: c.serverUrl ? (c.serverUrl.newValue as string) : s.serverUrl,
        autoCopy: c.autoCopy ? Boolean(c.autoCopy.newValue) : s.autoCopy,
        notifications: c.notifications ? Boolean(c.notifications.newValue) : s.notifications,
      }))
    }
    chrome.storage.onChanged.addListener(onStore)
    return () => {
      chrome.runtime.onMessage.removeListener(onMsg)
      chrome.storage.onChanged.removeListener(onStore)
    }
  }, [drain])

  const sendTab = () =>
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs?.[0]?.url
      if (!url || url.startsWith("chrome://")) return toast("This tab has no link to send")
      engine.sendText(url)
      setTab("chat")
    })
  const sendClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) return toast("Your clipboard is empty")
      engine.sendText(text)
      setTab("chat")
    } catch {
      toast("Couldn’t read the clipboard. Paste into the message box instead.")
    }
  }

  const connected = state.status === "connected"
  const files = state.items.filter((i) => i.kind === "file").length

  return (
    <div className="flex h-dvh flex-col bg-background text-sm">
      <header className="flex shrink-0 items-center justify-between border-b px-3.5 py-2.5">
        <Logo className="[&_svg]:size-6 [&>span]:text-[15px]" />
        <div className="flex items-center gap-1">
          <StatusPill state={state} compact className="h-7" />
          <Button variant="ghost" size="icon-sm" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
            <SettingsIcon />
          </Button>
        </div>
      </header>

      <div className="flex shrink-0 flex-col gap-2 px-3.5 pt-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList className="w-full flex-nowrap" aria-label="Sections">
            <TabsTrigger value="connect" className="h-8 flex-1">
              Connect
            </TabsTrigger>
            <TabsTrigger value="chat" className="h-8 flex-1">
              Chat
            </TabsTrigger>
            <TabsTrigger value="files" className="h-8 flex-1">
              Files{files ? ` · ${files}` : ""}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {state.roomCode && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="truncate">
              {connected && state.peerName ? `${state.peerName} · ` : ""}
              <span className="tabular">{formatCode(state.roomCode)}</span>
            </span>
            <SessionTimer expiresAt={state.expiresAt} compact className="w-16" />
          </div>
        )}
      </div>

      {state.status === "failed" ? (
        <div className="flex-1 overflow-y-auto px-3.5">
          <FailedPanel engine={engine} />
        </div>
      ) : tab === "connect" ? (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3.5 py-4">
          {state.status === "offline" ? (
            <p role="alert" className="rounded-2xl bg-rose p-4 text-rose-foreground">
              Can’t reach {settings.serverUrl.replace(/^https?:\/\//, "")}. Check your connection or change the server in settings.
            </p>
          ) : connected ? (
            <div className="rounded-2xl bg-mint p-4 text-mint-foreground">
              <p className="font-semibold">Connected to {state.peerName ?? "your other device"}</p>
              <p className="mt-1 opacity-90">{state.route === "relay" ? "Via a relay that can’t read your data." : "Direct and encrypted."}</p>
            </div>
          ) : (
            <section aria-label="Your code" className="flex flex-col gap-3 rounded-2xl border p-4">
              {state.peerLeft && <p className="rounded-xl bg-peach px-3 py-2 text-peach-foreground">{state.peerLeft} disconnected. They can rejoin with this code.</p>}
              <p className="text-muted-foreground">Scan with your phone, or enter this code on the other device.</p>
              <CodeTiles code={state.roomCode} size="md" />
              <QrCode value={engine.inviteUrl()} className="mx-auto w-44 p-3" />
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => shareInvite(engine)} disabled={!state.roomCode}>
                  <LinkIcon /> Copy invite link
                </Button>
                <Button variant="secondary" size="icon" aria-label="New code" onClick={() => engine.newCode()} disabled={state.status !== "waiting"}>
                  <RefreshCwIcon />
                </Button>
              </div>
            </section>
          )}
          {!connected && state.status !== "offline" && (
            <section aria-label="Join another device" className="rounded-2xl border p-4">
              <JoinForm compact onJoin={(c) => engine.join(c)} error={state.joinError?.reason} onEdit={() => engine.clearJoinError()} busy={state.status === "joining"} />
            </section>
          )}
          <Button variant="outline" onClick={sendTab}>
            <PanelTopIcon /> {connected ? "Send this tab" : "Queue this tab’s link"}
          </Button>
        </div>
      ) : (
        <DropZone engine={engine} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4">
            <Conversation
              dense
              items={state.items}
              engine={engine}
              filter={(tab === "files" ? "files" : "all") as Filter}
              empty={
                <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-muted-foreground">
                  <p className="font-medium text-foreground">{tab === "files" ? "No files yet" : connected ? "Say hello" : "Not connected yet"}</p>
                  <p>{tab === "files" ? "Drop a file here to send it." : connected ? "Right-click any text or link on a page to send it." : "Anything you send now is queued."}</p>
                </div>
              }
            />
          </div>
          <div className="flex shrink-0 gap-2 px-3.5">
            <Button variant="outline" size="sm" className="h-9 flex-1" onClick={sendTab}>
              <PanelTopIcon /> Send this tab
            </Button>
            <Button variant="outline" size="sm" className="h-9 flex-1" onClick={sendClipboard}>
              <ClipboardIcon /> Send clipboard
            </Button>
          </div>
          <Composer engine={engine} connected={connected} compact className="m-3.5 mt-2.5 shrink-0" />
        </DropZone>
      )}

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent side="right" className="w-[300px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Settings</SheetTitle>
            <SheetDescription>Saved in this browser only.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-5 pb-6">
            <div className="flex flex-col gap-1 rounded-2xl bg-white/70 p-4">
              <SettingRow id="auto" label="Copy incoming text automatically" checked={settings.autoCopy} onChange={(v) => chrome.storage.local.set({ autoCopy: v })} />
              <Separator />
              <SettingRow id="notif" label="Notify me when something arrives" checked={settings.notifications} onChange={(v) => chrome.storage.local.set({ notifications: v })} />
            </div>
            <ServerSetting current={settings.serverUrl} />
            <div className="flex flex-col gap-1">
              <Button variant="ghost" className="justify-start" onClick={() => (setSettingsOpen(false), setHowOpen(true))}>
                How it works
              </Button>
              <Button variant="ghost" className="justify-start" asChild>
                <a href={`${settings.serverUrl}/privacy`} target="_blank" rel="noreferrer">
                  Privacy &amp; security
                </a>
              </Button>
            </div>
            {state.roomCode && (
              <Button variant="destructive-soft" onClick={() => (setSettingsOpen(false), setEndOpen(true))}>
                End session
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <EndSessionDialog open={endOpen} onOpenChange={setEndOpen} onConfirm={() => engine.endSession()} unsaved={engine.unsavedFiles()} connected={connected} />
      <HowItWorksDialog open={howOpen} onOpenChange={setHowOpen} guideHref={`${settings.serverUrl}/how-it-works`} />
      <Toaster position="bottom-center" />
    </div>
  )
}

function SettingRow({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Label htmlFor={id} className="leading-snug font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function ServerSetting({ current }: { current: string }) {
  const [value, setValue] = useState(current)
  useEffect(() => {
    setValue(current)
  }, [current])
  const save = async (url: string) => {
    if (await setServer(url)) toast("Server updated", { description: "Reconnecting with a new code." })
    else toast("Permission needed to use that server")
  }
  return (
    <details className="rounded-2xl bg-white/70 p-4">
      <summary className="cursor-pointer font-medium">Server · {current.replace(/^https?:\/\//, "")}</summary>
      <div className="mt-3 flex flex-col gap-2">
        <div className="flex gap-2">
          {[
            ["ShareHat", LIVE_SERVER],
            ["Local :3000", LOCAL_SERVER],
          ].map(([l, u]) => (
            <Button key={u} variant={current === u ? "default" : "secondary"} size="sm" onClick={() => save(u)}>
              {l}
            </Button>
          ))}
        </div>
        <Label htmlFor="server" className="mt-1">
          Custom server
        </Label>
        <div className="flex gap-2">
          <Input id="server" value={value} onChange={(e) => setValue(e.target.value)} className={cn("h-9 text-sm")} />
          <Button size="sm" className="h-9" onClick={() => save(value)}>
            Save
          </Button>
        </div>
      </div>
    </details>
  )
}

loadSettings().then((s) => createRoot(document.getElementById("root")!).render(<ErrorBoundary><SidePanel initial={s} /></ErrorBoundary>))
