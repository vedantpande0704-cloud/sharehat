import { useEffect, useId, useRef, useState } from "react"
import { CameraOffIcon } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

/** Camera QR scanner. Reads ShareHat invite links or bare codes. */
export function QrScanner({ open, onOpenChange, onCode, onTypeInstead }: { open: boolean; onOpenChange: (o: boolean) => void; onCode: (code: string) => void; onTypeInstead?: () => void }) {
  const id = useId().replace(/:/g, "")
  const [blocked, setBlocked] = useState(false)
  const scanner = useRef<{ stop: () => Promise<void>; isScanning: boolean } | null>(null)
  // Keep the latest callbacks in refs: the app re-renders every second (room timer), and restarting
  // the camera on each render meant it never stayed on long enough to read a code.
  const onCodeRef = useRef(onCode)
  const onOpenChangeRef = useRef(onOpenChange)
  onCodeRef.current = onCode
  onOpenChangeRef.current = onOpenChange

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
            if (cancelled) return
            cancelled = true
            if (qr.isScanning) qr.stop().catch(() => {})
            onOpenChangeRef.current(false)
            onCodeRef.current(code)
          },
          () => {}
        )
        if (cancelled && qr.isScanning) qr.stop().catch(() => {}) // closed while the camera was starting
      } catch {
        if (!cancelled) setBlocked(true)
      }
    })()
    return () => {
      cancelled = true
      const qr = scanner.current
      scanner.current = null
      if (qr?.isScanning) qr.stop().catch(() => {})
      else if (qr) setTimeout(() => qr.isScanning && qr.stop().catch(() => {}), 800) // still starting: stop once it's up
    }
  }, [open, id])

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
