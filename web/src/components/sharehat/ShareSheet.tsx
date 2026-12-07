import { useEffect, useState } from "react"
import { CopyIcon, MailIcon, MessageCircleIcon, SendIcon, SmartphoneIcon } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { copyText } from "@/lib/clipboard"

type Ask = { url: string; text: string }
let listener: ((a: Ask | null) => void) | null = null

/**
 * Share an invite: the phone's own share sheet when the browser has one,
 * otherwise ShareHat's share menu (WhatsApp, Telegram, SMS, email, copy). Never just "copied".
 */
export async function shareLink(url: string, text: string): Promise<void> {
  const touch = window.matchMedia("(pointer: coarse)").matches
  if (touch && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "ShareHat", text, url })
      return
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return // they closed the sheet: do nothing
      /* share sheet unavailable here: fall through to our menu */
    }
  }
  if (touch && listener) {
    listener({ url, text })
    return
  }
  if (await copyText(url)) toast("Invite link copied", { description: url })
  else toast("Couldn’t copy. Share the code instead.")
}

/** Mounted once in the app. The fallback share menu for browsers without a share sheet. */
export function ShareSheetHost() {
  const [ask, setAsk] = useState<Ask | null>(null)
  useEffect(() => {
    listener = setAsk
    return () => {
      if (listener === setAsk) listener = null
    }
  }, [])
  if (!ask) return null
  const msg = `${ask.text} ${ask.url}`
  const enc = encodeURIComponent(msg)
  const opts = [
    { label: "WhatsApp", Icon: MessageCircleIcon, href: `https://wa.me/?text=${enc}` },
    { label: "Telegram", Icon: SendIcon, href: `https://t.me/share/url?url=${encodeURIComponent(ask.url)}&text=${encodeURIComponent(ask.text)}` },
    { label: "Messages", Icon: SmartphoneIcon, href: `sms:?&body=${enc}` },
    { label: "Email", Icon: MailIcon, href: `mailto:?subject=${encodeURIComponent("Join my ShareHat")}&body=${enc}` },
  ]
  const close = () => setAsk(null)
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share invite link</DialogTitle>
          <DialogDescription className="break-all">{ask.url}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2">
          {opts.map((o) => (
            <a key={o.label} href={o.href} target="_blank" rel="noopener noreferrer" onClick={close} className="flex flex-col items-center gap-2 rounded-2xl p-3 text-xs font-medium hover:bg-muted active:bg-muted">
              <span className="flex size-12 items-center justify-center rounded-full bg-muted">
                <o.Icon className="size-5" />
              </span>
              {o.label}
            </a>
          ))}
        </div>
        <button
          type="button"
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
          onClick={async () => {
            if (await copyText(ask.url)) toast("Invite link copied")
            close()
          }}
        >
          <CopyIcon className="size-4" /> Copy link
        </button>
      </DialogContent>
    </Dialog>
  )
}
