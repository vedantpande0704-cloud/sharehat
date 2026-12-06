import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

export function QrCode({ value, className }: { value: string; className?: string }) {
  const [svg, setSvg] = useState("")
  useEffect(() => {
    let live = true
    if (!value) setSvg("")
    else import("qrcode").then(({ default: QRCode }) => QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } })).then((s) => live && setSvg(s))
    return () => {
      live = false
    }
  }, [value])
  return (
    <div className={cn("rounded-3xl bg-periwinkle p-4", className)}>
      <div
        role="img"
        aria-label="QR code for the invite link"
        className={cn("keep-white aspect-square rounded-xl bg-white p-3 [&>svg]:size-full", !svg && "animate-pulse")}
        // qrcode's own SVG output for our invite URL, not user HTML
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  )
}
