import { cn } from "@/lib/utils"

/** Black hexagon with two devices joined by a dashed, fading link. */
export function LogoMark({ className, title = "ShareHat" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("logo-mark size-8", className)} role="img" aria-label={title}>
      <path d="M16 1.5l12.5 7.2v14.6L16 30.5 3.5 23.3V8.7z" fill="#111111" />
      <path d="M11 19.5C11 14 14.5 12 20.5 12" stroke="#fff" strokeWidth="1.8" strokeDasharray="2.2 2.8" fill="none" strokeLinecap="round" />
      <circle cx="11" cy="19.5" r="2.6" fill="#fff" />
      <circle cx="20.5" cy="12" r="2.6" fill="#A9B6FF" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight">ShareHat</span>
    </span>
  )
}
