import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { ExternalLinkIcon, PanelRightOpenIcon, PanelTopIcon } from "lucide-react"
import "@/index.css"
import { ErrorBoundary } from "@/components/sharehat/ErrorBoundary"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Logo } from "@/components/sharehat/Logo"
import { StatusPill } from "@/components/sharehat/StatusPill"
import { SessionTimer } from "@/components/sharehat/SessionTimer"
import { formatCode } from "@/components/sharehat/Panels"
import type { Status } from "@/session/engine"
import { loadSettings, type ExtSettings } from "./settings"

interface ExtState {
  status: Status | "relayed" | "closed"
  roomCode: string
  expiresAt: number | null
  peerName: string
}

/** Quick launcher. The side panel holds the connection, so this only reads its status. */
function Popup({ initial, session }: { initial: ExtSettings; session: ExtState | null }) {
  const [s, setS] = useState(initial)
  const [raw, setSt] = useState(session)
  const st = raw && raw.status !== "closed" ? raw : null
  const [win, setWin] = useState<number | null>(null)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => setWin(tabs?.[0]?.windowId ?? null))
    const onStore = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== "local") return
      if (c.extSessionState) setSt(c.extSessionState.newValue as ExtState)
      if (c.autoCopy || c.notifications) setS((p) => ({ ...p, autoCopy: c.autoCopy ? Boolean(c.autoCopy.newValue) : p.autoCopy, notifications: c.notifications ? Boolean(c.notifications.newValue) : p.notifications }))
    }
    chrome.storage.onChanged.addListener(onStore)
    return () => chrome.storage.onChanged.removeListener(onStore)
  }, [])

  // sidePanel.open must be called directly inside the click.
  const openPanel = (then?: () => void) => {
    if (win !== null) chrome.sidePanel.open({ windowId: win }).then(() => (then ? then() : window.close())).catch(() => {})
  }
  const sendTab = () =>
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs?.[0]?.url
      openPanel(() => {
        if (url) chrome.runtime.sendMessage({ type: "SHAREHAT_ENQUEUE_TEXT", text: url }, () => window.close())
        else window.close()
      })
    })

  const status: Status = st?.status === "relayed" ? "connected" : ((st?.status as Status) ?? "starting")

  return (
    <div className="flex flex-col gap-3 bg-[#eef0f1] p-3.5 text-sm">
      <div className="flex items-center justify-between">
        <Logo className="[&_svg]:size-6 [&>span]:text-[15px]" />
        {st && <StatusPill state={{ status, route: st.status === "relayed" ? "relay" : "direct" }} compact className="h-7" />}
      </div>

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4">
        {st?.roomCode ? (
          <>
            <div className="flex items-baseline justify-between text-xs text-muted-foreground">
              <span>{status === "connected" ? `Connected to ${st.peerName || "a device"}` : "Your code"}</span>
            </div>
            <span className="tabular text-[28px] font-semibold tracking-[0.14em]">{formatCode(st.roomCode)}</span>
            <SessionTimer expiresAt={st.expiresAt} />
          </>
        ) : (
          <p className="text-muted-foreground">Open the side panel to get a pairing code.</p>
        )}
        <Button onClick={() => openPanel()}>
          <PanelRightOpenIcon /> Open side panel
        </Button>
        <p className="text-xs text-muted-foreground">The side panel keeps the connection alive while you browse.</p>
      </section>

      <section className="flex flex-col rounded-2xl bg-white p-1.5">
        <Button variant="ghost" className="justify-start rounded-xl" onClick={sendTab}>
          <PanelTopIcon /> Send this tab’s link
        </Button>
        <Button variant="ghost" className="justify-start rounded-xl" onClick={() => (chrome.tabs.create({ url: `${s.serverUrl}/app` }), window.close())}>
          <ExternalLinkIcon /> Open the web app
        </Button>
      </section>

      <section className="flex flex-col rounded-2xl bg-white px-4 py-1.5">
        <Row id="p-auto" label="Copy incoming text automatically" checked={s.autoCopy} onChange={(v) => chrome.storage.local.set({ autoCopy: v })} />
        <Separator />
        <Row id="p-notif" label="Notify me when something arrives" checked={s.notifications} onChange={(v) => chrome.storage.local.set({ notifications: v })} />
      </section>
    </div>
  )
}

function Row({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Label htmlFor={id} className="leading-snug font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

Promise.all([loadSettings(), chrome.storage.local.get(["extSessionState"])]).then(([s, r]) => {
  createRoot(document.getElementById("root")!).render(<ErrorBoundary><Popup initial={s} session={(r.extSessionState as ExtState) ?? null} /></ErrorBoundary>)
})
