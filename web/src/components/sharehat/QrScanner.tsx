import { useEffect, useId, useRef, useState } from "react"
import { CameraOffIcon } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

/** Camera QR scanner. Reads ShareHat invite links or bare codes. */
export function QrScanner({ open, onOpenChange, onCode, onTypeInstead }: { open: boolean; onOpenChange: (o: boolean) => void; onCode: (code: string) => void; onTypeInstead?: () => void }) {
  const id = useId().replace(/:/g, "")
  const [blocked, setBlocked] = useState(false)
  const scanner = useRef<{ stop: () => Promise<void> } | null>(null)

  useEffect(() => {
    if (!open) return
    setBlocked(false)
    let cancelled = false
    ;(async () => {
      const { Html5Qrcode } = await import("html5-qrcode")
      await new Promise((r) => requestAnimationFrame(r))
      if (cancelled) return
      const qr = new Html5Qrcode(`qr-${id}`)
      scanner.current = qr
      try {
        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (text) => {
            let code = text
            try {
              const u = new URL(text)
              code = u.searchParams.get("room") || text
            } catch {
              /* plain code */
            }
            qr.stop().catch(() => {})
            onOpenChange(false)
            onCode(code)
          },
          () => {}
        )
      } catch {
        if (!cancelled) setBlocked(true)
      }
    })()
    return () => {
      cancelled = true
      scanner.current?.stop().catch(() => {})
      scanner.current = null
    }
  }, [open, id, onCode, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Scan their QR code</DialogTitle>
          <DialogDescription>Point your camera at the code on the other screen.</DialogDescription>
        </DialogHeader>
        {blocked ? (
          <div className="flex flex-col gap-4">
            <div className="flex h-44 items-center justify-center gap-2 rounded-2xl bg-[#1d1e22] text-sm text-white/80">
              <CameraOffIcon className="size-5" /> Camera access is off
            </div>
            <p className="text-sm text-muted-foreground">Allow camera access in your browser’s site settings, or type the code instead.</p>
            <Button
              variant="secondary"
              onClick={() => {
                onOpenChange(false)
                onTypeInstead?.()
              }}
            >
              Type the code instead
            </Button>
          </div>
        ) : (
          <div id={`qr-${id}`} className="aspect-square w-full overflow-hidden rounded-2xl bg-black" />
        )}
      </DialogContent>
    </Dialog>
  )
}
