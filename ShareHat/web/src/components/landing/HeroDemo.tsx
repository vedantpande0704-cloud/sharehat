import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { CheckIcon, DownloadIcon, PauseIcon, PlayIcon } from "lucide-react"
import { FileTypeIcon } from "@/components/sharehat/FileTypeIcon"
import { LogoMark } from "@/components/sharehat/Logo"
import { QrCode } from "@/components/sharehat/QrCode"
import { cn } from "@/lib/utils"

/*
 * Hero story, looping: the phone scans the laptop's code → the devices connect →
 * a message goes phone → laptop → a file goes laptop → phone.
 * Built from the product's real components and colours. Decorative to screen
 * readers (the steps are described in text), pausable (WCAG 2.2.2), and static
 * for people who prefer reduced motion.
 */

type Phase = "scan" | "connect" | "chat" | "file" | "done"
const ORDER: Phase[] = ["scan", "connect", "chat", "file", "done"]
const DURATION: Record<Phase, number> = { scan: 2800, connect: 1900, chat: 2600, file: 3400, done: 2200 }

// Stage is drawn at a fixed size and scaled to fit, so the composition never reflows.
const W = 640
const H = 470
// Curve from the laptop's right edge to the phone screen.
const LINK = "M 400 132 C 438 62, 512 56, 552 104"

export function HeroDemo({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<Phase>(reduce ? "done" : "scan")
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(true)
  const [scale, setScale] = useState(1)
  const wrap = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / W)))
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 })
    io.observe(el)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  useEffect(() => {
    if (reduce) setPhase("done")
  }, [reduce])

  useEffect(() => {
    if (reduce || paused || !visible) return
    const t = setTimeout(() => setPhase((p) => ORDER[(ORDER.indexOf(p) + 1) % ORDER.length]), DURATION[phase])
    return () => clearTimeout(t)
  }, [phase, paused, visible, reduce])

  const at = (p: Phase) => ORDER.indexOf(phase) >= ORDER.indexOf(p)
  const connected = at("chat")

  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-5", className)}>
      <div className="relative w-full">
      {!reduce && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="absolute bottom-1 left-1 z-30 inline-flex size-8 items-center justify-center rounded-full bg-white/80 text-muted-foreground shadow-xs backdrop-blur transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
          aria-label={paused ? "Play animation" : "Pause animation"}
        >
          {paused ? <PlayIcon className="size-3.5" /> : <PauseIcon className="size-3.5" />}
        </button>
      )}
      <div ref={wrap} className="w-full" style={{ height: H * scale }} aria-hidden>
        <div className="relative origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
          {/* ───────── Laptop ───────── */}
          <div className="bg-shell absolute top-6 left-0 flex h-[340px] w-[400px] gap-2 rounded-[26px] p-1.5 shadow-[0_40px_80px_-40px_rgba(17,17,17,.45)]">
            <div className="flex w-[72px] flex-col items-center gap-2.5 py-3">
              <LogoMark className="size-6" />
              <span className="mt-3 h-6 w-12 rounded-lg bg-white shadow-xs" />
              <span className="h-6 w-12 rounded-lg bg-white/40" />
              <div className="mt-auto w-14 rounded-xl bg-white/70 p-1.5">
                <span className="tabular block text-center text-[9px] font-semibold">A3F 7B2</span>
                <div className="mt-1 h-0.5 rounded-full bg-input">
                  <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: connected ? "70%" : "96%" }} transition={{ duration: 1 }} />
                </div>
              </div>
            </div>
            <div className="relative flex flex-1 flex-col overflow-hidden rounded-[20px] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold">{connected ? "Pixel 8" : "Connect your other device"}</span>
                <Pill phase={phase} />
              </div>
              <AnimatePresence mode="wait" initial={false}>
                {!connected ? (
                  <motion.div key="pair" className="mt-4 flex flex-1 items-center gap-3" exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
                    <div className="flex flex-1 flex-col gap-3">
                      <span className="text-[10px] text-muted-foreground">Scan or type this code</span>
                      <div className="tabular flex gap-1">
                        {"A3F7B2".split("").map((c, i) => (
                          <span key={i} className={cn("flex h-9 w-[22px] items-center justify-center rounded-md bg-muted text-sm font-semibold", i === 3 && "ml-1")}>
                            {c}
                          </span>
                        ))}
                      </div>
                      <span className="h-7 w-28 rounded-full bg-primary" />
                    </div>
                    <div className="relative">
                      <QrCode value="https://clipboard.e204.store/app?room=A3F7B2" className="w-[104px] rounded-2xl p-2 [&>div]:rounded-lg [&>div]:p-1.5" />
                      {phase === "scan" && <motion.span className="absolute inset-0 rounded-2xl ring-2 ring-periwinkle-foreground/60" animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.4, repeat: Infinity }} />}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="chat" className="mt-3 flex flex-1 flex-col justify-end gap-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                    <span className="mx-auto mb-auto inline-flex h-6 items-center gap-1.5 rounded-full bg-muted px-2.5 text-[10px] text-muted-foreground">
                      <span className="size-1.5 rounded-full bg-mint-strong" /> Pixel 8 joined
                    </span>
                    <Appear show={at("chat")} delay={phase === "chat" ? 1.15 : 0} className="self-start">
                      <span className="block rounded-2xl rounded-bl-md bg-muted px-3 py-2 text-[11px]">Wi-Fi: studio-guest-204</span>
                      <span className="mt-1 inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[9px]">
                        <CheckIcon className="size-2.5 text-mint-strong" /> Copied
                      </span>
                    </Appear>
                    <Appear show={at("file")} className="w-52 self-end">
                      <FileCard side="out" done={phase === "done"} animating={phase === "file"} />
                    </Appear>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ───────── Link between devices ───────── */}
          <svg className="pointer-events-none absolute inset-0 z-10" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <motion.path
              d={LINK}
              fill="none"
              stroke={connected ? "#1F9D55" : "#3540A0"}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray="4 7"
              initial={false}
              animate={{ pathLength: at("connect") ? 1 : 0, opacity: at("connect") ? 1 : 0 }}
              transition={{ duration: phase === "connect" ? 1.2 : 0.3, ease: "easeInOut" }}
            />
            {connected && (
              <>
                <circle cx="400" cy="132" r="5" fill="#1F9D55" />
                <circle cx="552" cy="104" r="5" fill="#1F9D55" />
              </>
            )}
          </svg>
          {/* Packets travelling the link (CSS offset-path) */}
          {phase === "chat" && <Packet key="msg" from="end" delay={0.25} className="bg-sky text-sky-foreground">Wi-Fi…</Packet>}
          {phase === "file" &&
            [0, 0.55, 1.1, 1.65].map((d) => (
              <Packet key={d} from="start" delay={d} className="bg-[#C8312B] text-white">
                PDF
              </Packet>
            ))}

          {/* ───────── Phone ───────── */}
          <div className="absolute top-[108px] left-[464px] h-[352px] w-[176px] rounded-[34px] bg-primary p-[7px] shadow-[0_40px_70px_-30px_rgba(17,17,17,.55)]">
            <div className="relative flex h-full flex-col overflow-hidden rounded-[28px] bg-white">
              <div className="flex h-9 shrink-0 items-center justify-between px-3.5 pt-1">
                <LogoMark className="size-4" />
                <Pill phase={phase} compact />
              </div>
              <AnimatePresence mode="wait" initial={false}>
                {phase === "scan" && (
                  <motion.div key="cam" className="relative m-2 flex flex-1 flex-col items-center justify-center rounded-[22px] bg-[#16171a]" exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <div className="relative size-24 opacity-70 blur-[0.6px]">
                      <QrCode value="https://clipboard.e204.store/app?room=A3F7B2" className="bg-transparent p-0 [&>div]:p-1.5" />
                      {(["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "right-0 bottom-0 border-r-2 border-b-2"] as const).map((c) => (
                        <span key={c} className={cn("absolute -m-2 size-5 rounded-[4px] border-white", c)} />
                      ))}
                      <motion.span className="absolute inset-x-0 h-0.5 rounded-full bg-periwinkle shadow-[0_0_12px_2px_rgba(169,182,255,.8)]" animate={{ top: ["4%", "94%", "4%"] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }} />
                    </div>
                    <span className="absolute bottom-4 text-[10px] text-white/80">Point at the code</span>
                  </motion.div>
                )}
                {phase === "connect" && (
                  <motion.div key="join" className="flex flex-1 flex-col gap-3 px-3.5 pt-3" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                    <span className="text-[13px] leading-tight font-semibold">
                      Joining room <span className="tabular">A3F 7B2</span>
                    </span>
                    <div className="overflow-hidden rounded-2xl border text-[10px]">
                      <span className="flex items-center gap-2 border-b px-2.5 py-2">
                        <span className="flex size-4 items-center justify-center rounded-full bg-mint-strong text-white">
                          <CheckIcon className="size-2.5" strokeWidth={3} />
                        </span>
                        Found the room
                      </span>
                      <span className="flex items-center gap-2 px-2.5 py-2 font-medium">
                        <span className="size-4 animate-spin rounded-full border-2 border-primary border-r-input" />
                        Opening channel
                      </span>
                    </div>
                  </motion.div>
                )}
                {connected && (
                  <motion.div key="chat" className="flex flex-1 flex-col justify-end gap-2 px-2.5 pb-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                    <Appear show className="self-end text-right">
                      <span className="block rounded-2xl rounded-br-md bg-primary px-2.5 py-1.5 text-left text-[10px] text-white">Wi-Fi: studio-guest-204</span>
                      <DeliveryLabel live={phase === "chat"} />
                    </Appear>
                    <Appear show={at("file")} className="self-start">
                      <FileCard side="in" done={phase === "done"} animating={phase === "file"} small />
                    </Appear>
                    <span className="mt-1 h-7 shrink-0 rounded-full bg-muted" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      </div>

      <p className="sr-only">Animation: a phone scans the code on a laptop, the two connect, a message goes from the phone to the laptop, then a PDF goes from the laptop to the phone.</p>
    </div>
  )
}

function Pill({ phase, compact }: { phase: Phase; compact?: boolean }) {
  const look =
    phase === "scan"
      ? { c: "bg-peach text-peach-foreground", t: "Waiting", dot: <span className="size-1.5 rounded-full border-[1.5px] border-peach-strong" /> }
      : phase === "connect"
        ? { c: "bg-periwinkle text-periwinkle-foreground", t: "Connecting", dot: <span className="size-1.5 animate-spin rounded-full border-[1.5px] border-periwinkle-foreground border-r-transparent" /> }
        : { c: "bg-mint text-mint-foreground", t: compact ? "Connected" : "Connected · direct", dot: <span className="size-1.5 rounded-full bg-mint-strong" /> }
  return (
    <motion.span layout className={cn("inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap transition-colors duration-300", compact ? "h-5 px-1.5 text-[8px]" : "h-6 px-2 text-[10px]", look.c)}>
      {look.dot}
      {look.t}
    </motion.span>
  )
}

function Appear({ show, delay = 0, className, children }: { show: boolean; delay?: number; className?: string; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div className={className} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ delay, type: "spring", stiffness: 380, damping: 26 }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function FileCard({ side, done, animating, small }: { side: "in" | "out"; done: boolean; animating: boolean; small?: boolean }) {
  const tone = done ? (side === "in" ? "bg-mint text-mint-foreground" : "bg-sky text-sky-foreground") : "bg-lavender text-lavender-foreground"
  return (
    <div className={cn("rounded-2xl transition-colors duration-500", small ? "w-[138px] p-2" : "p-3", tone)}>
      <div className="flex items-center gap-2">
        <FileTypeIcon name="Portfolio-v3.pdf" size={small ? 22 : 28} className="ml-0.5" />
        <div className="min-w-0">
          <p className={cn("font-semibold", small ? "text-[9px]" : "text-[11px]")}>Portfolio-v3.pdf</p>
          <p className={cn("tabular opacity-90", small ? "text-[8px]" : "text-[10px]")}>{done ? (side === "in" ? "Received · 4.6 MB" : "Sent · 4.6 MB") : side === "in" ? "Receiving · direct" : "Sending · direct"}</p>
        </div>
      </div>
      {done ? (
        side === "in" && (
          <span className="mt-1.5 inline-flex h-5 items-center gap-1 rounded-full bg-white px-2 text-[8px] font-medium text-foreground">
            <DownloadIcon className="size-2.5" /> Save
          </span>
        )
      ) : (
        <div className={cn("mt-1.5 overflow-hidden rounded-full bg-white", small ? "h-1" : "h-1.5")}>
          <motion.div className="h-full rounded-full bg-lavender-foreground" initial={{ width: "4%" }} animate={{ width: animating ? "100%" : "4%" }} transition={{ duration: 2.9, ease: "easeInOut" }} />
        </div>
      )}
    </div>
  )
}

function Packet({ from, delay, className, children }: { from: "start" | "end"; delay: number; className?: string; children: React.ReactNode }) {
  return (
    <motion.span
      className={cn("absolute top-0 left-0 z-20 inline-flex h-6 items-center justify-center rounded-full px-2 text-[10px] font-semibold shadow-md", className)}
      style={{ offsetPath: `path("${LINK}")`, offsetRotate: "0deg" }}
      initial={{ offsetDistance: from === "start" ? "0%" : "100%", opacity: 0 }}
      animate={{ offsetDistance: from === "start" ? "100%" : "0%", opacity: [0, 1, 1, 0] }}
      transition={{ delay, duration: 0.95, ease: "easeInOut" }}
    >
      {children}
    </motion.span>
  )
}

/** "Sending…" until the bubble lands on the laptop (~1.15 s), then "Delivered". */
function DeliveryLabel({ live }: { live: boolean }) {
  const [delivered, setDelivered] = useState(!live)
  useEffect(() => {
    if (!live) {
      setDelivered(true)
      return
    }
    setDelivered(false)
    const t = setTimeout(() => setDelivered(true), 1150)
    return () => clearTimeout(t)
  }, [live])
  return <span className="text-[8px] text-muted-foreground">{delivered ? "Delivered" : "Sending…"}</span>
}
