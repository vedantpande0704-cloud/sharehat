import { useEffect, useState } from "react"
import { CameraIcon, MicIcon } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { onAsk, requestAccess, type AccessState, type MediaKind } from "@/lib/mediaAccess"

const COPY: Record<MediaKind, { title: string; why: string; allow: string; Icon: typeof CameraIcon }> = {
  camera: { title: "Allow camera to scan", why: "ShareHat uses the camera only while you scan a QR code. Nothing is recorded or saved.", allow: "Allow camera", Icon: CameraIcon },
  microphone: { title: "Allow microphone for voice notes", why: "ShareHat listens only while you record. The voice note goes straight to the other device.", allow: "Allow microphone", Icon: MicIcon },
}

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)

/** Mounted once. Shows the "why we need this" step before the browser's own permission prompt. */
export function MediaAccessHost() {
  const [ask, setAsk] = useState<{ kind: MediaKind; state: AccessState; resolve: (ok: boolean) => void } | null>(null)
  const [denied, setDenied] = useState(false)

  useEffect(() => onAsk((a) => (setAsk(a), setDenied(a?.state === "denied"))), [])

  const close = (ok: boolean) => {
    ask?.resolve(ok)
    setAsk(null)
  }
  const allow = async () => {
    if (!ask) return
    if (await requestAccess(ask.kind)) close(true)
    else setDenied(true)
  }

  if (!ask) return null
  const c = COPY[ask.kind]
  const where = isIos()
    ? `Tap “aA” in Safari’s address bar, then Website Settings, and set ${ask.kind === "camera" ? "Camera" : "Microphone"} to Allow. Then try again.`
    : `Tap the icon to the left of the address bar, open Permissions, and turn on ${ask.kind === "camera" ? "Camera" : "Microphone"}. Then try again.`

  return (
    <Dialog open onOpenChange={(o) => !o && close(false)}>
      <DialogContent>
        <DialogHeader>
          <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-lavender text-lavender-foreground">
            <c.Icon className="size-6" />
          </div>
          <DialogTitle>{denied ? `${ask.kind === "camera" ? "Camera" : "Microphone"} is blocked` : c.title}</DialogTitle>
          <DialogDescription>{denied ? where : c.why}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button onClick={() => void allow()}>{denied ? "Try again" : c.allow}</Button>
          <Button variant="ghost" onClick={() => close(false)}>
            Not now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
