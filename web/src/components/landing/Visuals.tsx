import { useLayoutEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { CheckIcon, FileIcon, KeyRoundIcon, LinkIcon, ImageIcon, TicketIcon, StickyNoteIcon, ServerIcon, LaptopIcon, SmartphoneIcon, LockIcon, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { FileTypeIcon } from "@/components/sharehat/FileTypeIcon"

/** Soft pastel blobs + dot grid behind a section. Decorative. */
export function PastelBackdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute inset-0 [background-image:radial-gradient(#11111114_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="absolute -top-24 -left-24 size-[420px] rounded-full bg-mint opacity-70 blur-3xl" />
      <div className="absolute top-10 right-[-120px] size-[460px] rounded-full bg-lavender opacity-80 blur-3xl" />
      <div className="absolute bottom-[-160px] left-1/3 size-[420px] rounded-full bg-sky opacity-80 blur-3xl" />
    </div>
  )
}

const things: { label: string; icon: LucideIcon; tone: string }[] = [
  { label: "Wi-Fi password", icon: KeyRoundIcon, tone: "bg-mint text-mint-foreground" },
  { label: "OTP 482 913", icon: LockIcon, tone: "bg-lavender text-lavender-foreground" },
  { label: "Boarding-pass.pdf", icon: TicketIcon, tone: "bg-sky text-sky-foreground" },
  { label: "figma.com/file/…", icon: LinkIcon, tone: "bg-peach text-peach-foreground" },
  { label: "Screenshot.png", icon: ImageIcon, tone: "bg-periwinkle text-periwinkle-foreground" },
  { label: "Lecture notes", icon: StickyNoteIcon, tone: "bg-mint text-mint-foreground" },
  { label: "Resume-final.docx", icon: FileIcon, tone: "bg-lavender text-lavender-foreground" },
  { label: "Address for the cab", icon: StickyNoteIcon, tone: "bg-peach text-peach-foreground" },
  { label: "Site-photos.zip", icon: FileIcon, tone: "bg-sky text-sky-foreground" },
  { label: "Meeting link", icon: LinkIcon, tone: "bg-periwinkle text-periwinkle-foreground" },
  { label: "Budget-2026.xlsx", icon: FileIcon, tone: "bg-mint text-mint-foreground" },
  { label: "Pitch-deck.pptx", icon: FileIcon, tone: "bg-peach text-peach-foreground" },
  { label: "Voice-note.m4a", icon: FileIcon, tone: "bg-lavender text-lavender-foreground" },
  { label: "Site-walkthrough.mp4", icon: FileIcon, tone: "bg-sky text-sky-foreground" },
]

/** Endless strip of the kinds of things people move between devices. */
export function ThingsMarquee() {
  const reduce = useReducedMotion()
  const row = (rev: boolean) => (
    <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
      <motion.ul
        className="flex shrink-0 gap-3 pr-3"
        animate={reduce ? undefined : { x: rev ? ["-50%", "0%"] : ["0%", "-50%"] }}
        transition={{ duration: 38, ease: "linear", repeat: Infinity }}
      >
        {[...things, ...things].map((t, i) => (
          <li key={i} aria-hidden={i >= things.length} className={cn("inline-flex h-12 shrink-0 items-center gap-2.5 rounded-full px-5 text-[15px] font-medium", t.tone, /\.[a-z0-9]{2,4}$/i.test(t.label) && "pl-3")}>
            {/\.[a-z0-9]{2,4}$/i.test(t.label) ? <FileTypeIcon name={t.label} size={24} className="ml-1" /> : <t.icon className="size-4" aria-hidden />} {t.label}
          </li>
        ))}
      </motion.ul>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      {row(false)}
      {row(true)}
    </div>
  )
}

/** Draws children at a fixed size and scales them to the available width. */
export function ScaledStage({ width, height, className, children }: { width: number; height: number; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [width])
  return (
    <div ref={ref} className={cn("w-full", className)} style={{ height: height * scale }}>
      <div className="relative origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  )
}

const filesTop = ["Boarding-pass.pdf", "Resume-final.docx", "Site-photos.zip", "Screenshot.png", "Budget-2026.xlsx", "Lecture-notes.pdf", "Offer-letter.pdf"]
const filesBottom = ["Pitch-deck.pptx", "Voice-note.m4a", "Site-walkthrough.mp4", "Invoice-042.pdf", "Moodboard.jpg", "Assignment.docx", "Logo-final.svg"]

/** Monochrome two-row strip, rows sliding in opposite directions (logo-marquee style). */
export function PlatformMarquee() {
  const reduce = useReducedMotion()
  const row = (items: string[], rev: boolean) => (
    <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <motion.ul
        className="flex shrink-0 items-center"
        animate={reduce ? undefined : { x: rev ? ["-50%", "0%"] : ["0%", "-50%"] }}
        transition={{ duration: 45, ease: "linear", repeat: Infinity }}
      >
        {[...items, ...items].map((t, i) => (
          <li key={i} aria-hidden={i >= items.length} className="shrink-0 px-8 text-2xl font-semibold tracking-tight whitespace-nowrap text-[#8b8d93] md:px-12 md:text-[28px]">
            {t}
          </li>
        ))}
      </motion.ul>
    </div>
  )
  return (
    <div className="flex flex-col gap-6">
      <p className="sr-only">For example: {[...filesTop, ...filesBottom].join(", ")}.</p>
      {row(filesTop, false)}
      {row(filesBottom, true)}
    </div>
  )
}

/** Server introduces the devices (dotted), then the direct channel carries the data. */
export function PrivacyDiagram() {
  const reduce = useReducedMotion()
  const loop = reduce ? undefined : { repeat: Infinity, repeatDelay: 1.2 }
  return (
    <div aria-hidden className="overflow-hidden rounded-[28px] bg-white">
    <ScaledStage width={520} height={340}>
      <svg viewBox="0 0 520 340" width={520} height={340} className="absolute inset-0">
        {/* introductions via server */}
        <path d="M 110 230 Q 150 110 260 80" stroke="#C9CBD0" strokeWidth="2" strokeDasharray="3 6" fill="none" />
        <path d="M 410 230 Q 370 110 260 80" stroke="#C9CBD0" strokeWidth="2" strokeDasharray="3 6" fill="none" />
        {/* direct channel */}
        <motion.path d="M 140 250 C 220 290, 300 290, 380 250" stroke="#1F9D55" strokeWidth="4" strokeLinecap="round" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, delay: 0.8, ...loop, repeatDelay: 3 }} />
      </svg>
      {/* signalling dots */}
      {!reduce &&
        ["M 110 230 Q 150 110 260 80", "M 410 230 Q 370 110 260 80"].map((d, i) => (
          <motion.span key={d} className="absolute top-0 left-0 size-2.5 rounded-full bg-muted-foreground/60" style={{ offsetPath: `path("${d}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 1.1, delay: i * 0.2, repeat: Infinity, repeatDelay: 3.3 }} />
        ))}
      {/* data packets on the direct channel */}
      {!reduce &&
        [0, 0.4, 0.8].map((d) => (
          <motion.span
            key={d}
            className="absolute top-0 left-0 flex size-7 items-center justify-center rounded-full bg-mint text-mint-foreground shadow-md"
            style={{ offsetPath: `path("M 140 250 C 220 290, 300 290, 380 250")` }}
            animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.6, delay: 2.2 + d, repeat: Infinity, repeatDelay: 2.8 }}
          >
            <FileIcon className="size-3.5" />
          </motion.span>
        ))}
      <Node className="top-[44px] left-[210px]" icon={ServerIcon} label="Signaling server" sub="Introduces, then steps aside" muted />
      <Node className="top-[200px] left-[40px]" icon={LaptopIcon} label="Your laptop" />
      <Node className="top-[200px] left-[350px]" icon={SmartphoneIcon} label="Your phone" />
      <span className="absolute top-[292px] left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-medium text-mint-foreground">
        <LockIcon className="size-3" /> Direct, encrypted channel
      </span>
    </ScaledStage>
    </div>
  )
}

function Node({ className, icon: Icon, label, sub, muted }: { className: string; icon: LucideIcon; label: string; sub?: string; muted?: boolean }) {
  return (
    <div className={cn("absolute flex w-[130px] flex-col items-center gap-1.5 text-center", className)}>
      <span className={cn("flex size-12 items-center justify-center rounded-2xl shadow-sm", muted ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground")}>
        <Icon className="size-5" />
      </span>
      <span className="text-[13px] font-semibold">{label}</span>
      {sub && <span className="-mt-1 text-[11px] text-muted-foreground">{sub}</span>}
    </div>
  )
}

/* ───────────── Little illustrations for the 3 steps ───────────── */

export function StepArtOpen() {
  return (
    <div aria-hidden className="relative flex h-36 items-center justify-center">
      <div className="w-44 rounded-2xl bg-white p-3 shadow-sm">
        <div className="tabular flex justify-center gap-1">
          {"A3F7B2".split("").map((c, i) => (
            <motion.span key={i} className="flex h-8 w-5 items-center justify-center rounded-md bg-muted text-xs font-semibold" initial={{ y: 8, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.1 + i * 0.07 }}>
              {c}
            </motion.span>
          ))}
        </div>
        <div className="mx-auto mt-2.5 grid size-14 grid-cols-5 gap-0.5 rounded-md bg-white p-1 ring-1 ring-border">
          {Array.from({ length: 25 }, (_, i) => (
            <span key={i} className={cn("rounded-[1px]", [0, 1, 3, 4, 5, 9, 12, 15, 19, 20, 21, 23, 24, 7, 17].includes(i) ? "bg-primary" : "bg-transparent")} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function StepArtScan() {
  const reduce = useReducedMotion()
  return (
    <div aria-hidden className="relative flex h-36 items-center justify-center">
      <div className="relative h-32 w-20 rounded-[18px] bg-primary p-1">
        <div className="relative flex h-full items-center justify-center overflow-hidden rounded-[14px] bg-[#16171a]">
          <div className="grid size-10 grid-cols-5 gap-0.5 opacity-80">
            {Array.from({ length: 25 }, (_, i) => (
              <span key={i} className={cn("rounded-[1px]", [0, 1, 3, 4, 5, 9, 12, 15, 19, 20, 21, 23, 24, 7, 17].includes(i) ? "bg-white" : "bg-transparent")} />
            ))}
          </div>
          {!reduce && <motion.span className="absolute inset-x-3 h-0.5 rounded-full bg-periwinkle shadow-[0_0_10px_2px_rgba(169,182,255,.8)]" animate={{ top: ["25%", "72%", "25%"] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }} />}
        </div>
      </div>
      <span className="absolute right-[18%] bottom-3 inline-flex h-7 items-center gap-1 rounded-full bg-white px-2.5 text-[11px] font-medium shadow-sm">
        <span className="size-1.5 rounded-full bg-mint-strong" /> Connected
      </span>
    </div>
  )
}

export function StepArtSend() {
  const reduce = useReducedMotion()
  return (
    <div aria-hidden className="relative flex h-36 items-center justify-center gap-3">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-white shadow-sm">
        <LaptopIcon className="size-5" />
      </span>
      <div className="relative h-8 w-24">
        <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-mint-foreground/40" />
        {!reduce &&
          [0, 0.6].map((d) => (
            <motion.span key={d} className="absolute top-1/2 -mt-3 flex size-6 items-center justify-center rounded-full bg-white text-mint-foreground shadow-sm" animate={{ left: ["0%", "75%"], opacity: [0, 1, 1, 0] }} transition={{ duration: 1.4, delay: d, repeat: Infinity, repeatDelay: 0.2 }}>
              <FileIcon className="size-3" />
            </motion.span>
          ))}
      </div>
      <span className="flex size-12 items-center justify-center rounded-2xl bg-white shadow-sm">
        <SmartphoneIcon className="size-5" />
      </span>
      <span className="absolute bottom-3 inline-flex h-7 items-center gap-1 rounded-full bg-white px-2.5 text-[11px] font-medium shadow-sm">
        <CheckIcon className="size-3 text-mint-strong" /> Room deleted
      </span>
    </div>
  )
}
