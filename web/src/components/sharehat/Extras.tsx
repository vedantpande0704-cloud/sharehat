import { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUpIcon, BarChart3Icon, CheckIcon, DownloadIcon, PauseIcon, PlayIcon, PlusIcon, Trash2Icon, Undo2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { FileItem, Member, PollItem, ShareHatSession } from "@/session/engine"
import { cn } from "@/lib/utils"
import { checkMessage } from "@/lib/moderation"

const pop = { type: "spring", stiffness: 520, damping: 30, mass: 0.7 } as const
const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

// ───────────────────────────── Voice notes ─────────────────────────────

export const isVoiceNote = (i: Pick<FileItem, "name" | "mime">) => i.mime.startsWith("audio/") && i.name.startsWith("Voice note")
const voiceSeconds = (name: string) => Number(/(\d+)s\./.exec(name)?.[1] ?? 0)

/** Bars that look like a waveform, stable per message. */
function bars(seed: string, n: number) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return Array.from({ length: n }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995)
    const r = ((h >>> 0) % 1000) / 1000
    const env = Math.sin((Math.PI * (i + 1)) / (n + 1))
    return 0.25 + 0.75 * (0.35 + 0.65 * r) * (0.5 + 0.5 * env)
  })
}

/** Telegram-style voice bubble: round play button, waveform that fills as it plays, time left. */
export function VoiceBubble({ item, extra }: { item: FileItem; extra?: React.ReactNode }) {
  const out = item.dir === "out"
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const total = voiceSeconds(item.name) || 1
  const wave = useMemo(() => bars(item.id, 32), [item.id])
  const pct = Math.min(1, at / total)
  const toggle = () => {
    const a = audio.current
    if (!a) return
    if (a.paused) void a.play()
    else a.pause()
  }
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const a = audio.current
    if (!a) return
    const r = e.currentTarget.getBoundingClientRect()
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total
    setAt(a.currentTime)
  }
  return (
    <div className={cn("flex w-[300px] max-w-[92%] items-center gap-3 rounded-[20px] p-2.5 pr-3", out ? "self-end rounded-br-md bg-[#111] text-white" : "self-start rounded-bl-md bg-muted")}>
      <audio
        ref={audio}
        src={item.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => (setPlaying(false), setAt(0))}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause voice note" : `Play voice note, ${clock(total)}`}
        className={cn("flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 focus-visible:ring-[3px] focus-visible:ring-ring/30 outline-none", out ? "bg-white text-[#111]" : "bg-[#111] text-white")}
      >
        {playing ? <PauseIcon className="size-5" fill="currentColor" /> : <PlayIcon className="ml-0.5 size-5" fill="currentColor" />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex h-7 cursor-pointer items-center gap-[2px]" onPointerDown={seek} role="presentation">
          {wave.map((v, i) => (
            <span
              key={i}
              className={cn("w-[3px] flex-1 rounded-full transition-colors", i / wave.length < pct ? (out ? "bg-white" : "bg-[#111]") : out ? "bg-white/35" : "bg-black/20")}
              style={{ height: `${v * 100}%` }}
            />
          ))}
        </div>
        <span className={cn("tabular flex items-center gap-1.5 text-[11px]", out ? "text-white/70" : "text-muted-foreground")}>
          {clock(playing || at ? total - at : total)}
          <span aria-hidden>·</span>
          {time(item.ts)}
        </span>
      </div>
      {item.url && (
        <a href={item.url} download={item.name} aria-label="Save voice note" className={cn("flex size-8 shrink-0 items-center justify-center rounded-full transition pointer-coarse:size-10", out ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-muted-foreground hover:bg-black/5 hover:text-foreground")}>
          <DownloadIcon className="size-4" />
        </a>
      )}
      {extra}
    </div>
  )
}

/** Records from the mic. `level` (0–1) drives the live bars. */
export function useVoiceRecorder(onDone: (file: File) => void) {
  const [rec, setRec] = useState<{ start: number } | null>(null)
  const [level, setLevel] = useState(0)
  const [now, setNow] = useState(Date.now())
  const media = useRef<{ mr: MediaRecorder; stream: MediaStream; ctx: AudioContext; raf: number; chunks: Blob[]; keep: boolean } | null>(null)

  const stop = (keep: boolean) => {
    const m = media.current
    if (!m) return
    m.keep = keep
    if (m.mr.state !== "inactive") m.mr.stop()
  }
  const start = async () => {
    if (media.current) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return void toast("Voice notes aren’t supported in this browser")
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch {
      return void toast("Allow the microphone to record a voice note")
    }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t))
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
    const ctx = new AudioContext()
    const an = ctx.createAnalyser()
    an.fftSize = 256
    ctx.createMediaStreamSource(stream).connect(an)
    const buf = new Uint8Array(an.frequencyBinCount)
    const begin = Date.now()
    const m = { mr, stream, ctx, raf: 0, chunks: [] as Blob[], keep: false }
    const tick = () => {
      an.getByteTimeDomainData(buf)
      let peak = 0
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128))
      setLevel(Math.min(1, peak / 64))
      setNow(Date.now())
      if (Date.now() - begin > 5 * 60_000) stop(true)
      m.raf = requestAnimationFrame(tick)
    }
    mr.ondataavailable = (e) => e.data.size && m.chunks.push(e.data)
    mr.onstop = () => {
      cancelAnimationFrame(m.raf)
      stream.getTracks().forEach((t) => t.stop())
      void ctx.close()
      media.current = null
      setRec(null)
      setLevel(0)
      const secs = Math.round((Date.now() - begin) / 1000)
      if (!m.keep) return
      if (secs < 1) return void toast("Hold on a bit longer to record")
      const mime = (mr.mimeType || "audio/webm").split(";")[0]
      const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm"
      onDone(new File(m.chunks, `Voice note ${secs}s.${ext}`, { type: mime }))
    }
    media.current = m
    mr.start(250)
    tick()
    setRec({ start: begin })
    if ("vibrate" in navigator) navigator.vibrate?.(10)
  }
  useEffect(() => () => stop(false), []) // eslint-disable-line react-hooks/exhaustive-deps
  return { recording: !!rec, seconds: rec ? (now - rec.start) / 1000 : 0, level, start, send: () => stop(true), cancel: () => stop(false) }
}

/** The composer row while recording: red dot, timer, live bars, cancel and send. */
export function RecordBar({ seconds, level, onCancel, onSend, compact }: { seconds: number; level: number; onCancel: () => void; onSend: () => void; compact?: boolean }) {
  const [hist, setHist] = useState<number[]>(() => Array(28).fill(0.1))
  useEffect(() => setHist((h) => [...h.slice(1), Math.max(0.1, level)]), [level])
  return (
    <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="flex min-w-0 flex-1 items-center gap-2" role="status" aria-label={`Recording voice note, ${clock(seconds)}`}>
      <Button type="button" variant="ghost" size={compact ? "icon-sm" : "icon"} className="text-rose-foreground hover:bg-rose pointer-coarse:size-11" onClick={onCancel} aria-label="Delete recording">
        <Trash2Icon />
      </Button>
      <span className="relative flex size-2.5 shrink-0" aria-hidden>
        <span className="absolute inset-0 animate-ping rounded-full bg-rose-foreground/60" />
        <span className="relative size-2.5 rounded-full bg-rose-foreground" />
      </span>
      <span className="tabular w-10 shrink-0 text-sm font-semibold">{clock(seconds)}</span>
      <span className="flex h-6 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden>
        {hist.map((v, i) => (
          <span key={i} className="w-[3px] shrink-0 rounded-full bg-foreground/70" style={{ height: `${Math.round(v * 100)}%` }} />
        ))}
      </span>
      <Button type="button" size={compact ? "icon-sm" : "icon"} className="pointer-coarse:size-11" onClick={onSend} aria-label="Send voice note">
        <ArrowUpIcon className="size-5" strokeWidth={2.4} />
      </Button>
    </motion.div>
  )
}

// ───────────────────────────── Doodle pad ─────────────────────────────

const INKS = ["#111111", "#3e3480", "#1e4e73", "#1f9d55", "#c98a1a", "#d63a32"]
const SIZES = [3, 7, 14]
type Stroke = { color: string; size: number; pts: [number, number, number][] }

export function DoodleDialog({ open, onOpenChange, onSend }: { open: boolean; onOpenChange: (o: boolean) => void; onSend: (f: File) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [ink, setInk] = useState(INKS[0])
  const [size, setSize] = useState(SIZES[1])
  const live = useRef<Stroke | null>(null)

  const draw = (list: Stroke[]) => {
    const c = canvas.current
    const ctx = c?.getContext("2d")
    if (!c || !ctx) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, c.width, c.height)
    const k = c.width / 1000
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    for (const s of list) {
      ctx.strokeStyle = s.color
      ctx.fillStyle = s.color
      const p = s.pts
      if (p.length === 1) {
        ctx.beginPath()
        ctx.arc(p[0][0] * k, p[0][1] * k, (s.size * k) / 2, 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      // Smooth: midpoints as anchors, real points as control points; pressure varies width.
      for (let i = 1; i < p.length; i++) {
        const [x0, y0] = i > 1 ? [(p[i - 2][0] + p[i - 1][0]) / 2, (p[i - 2][1] + p[i - 1][1]) / 2] : p[0]
        const [mx, my] = [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2]
        ctx.lineWidth = s.size * k * (0.6 + 0.8 * p[i][2])
        ctx.beginPath()
        ctx.moveTo(x0 * k, y0 * k)
        ctx.quadraticCurveTo(p[i - 1][0] * k, p[i - 1][1] * k, mx * k, my * k)
        ctx.stroke()
      }
    }
  }
  useEffect(() => {
    if (!open) return
    const id = requestAnimationFrame(() => {
      const c = canvas.current
      if (!c) return
      const w = c.clientWidth * Math.min(2, devicePixelRatio || 1)
      c.width = w
      c.height = w * 0.75
      draw(strokes)
    })
    return () => cancelAnimationFrame(id)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => draw(strokes), [strokes])

  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.height) * 750, e.pointerType === "pen" ? e.pressure || 0.5 : 0.5]
  }
  const send = () => {
    canvas.current?.toBlob((b) => {
      if (!b) return
      onSend(new File([b], `Doodle ${new Date().toTimeString().slice(0, 8).replace(/:/g, "-")}.png`, { type: "image/png" }))
      setStrokes([])
      onOpenChange(false)
    }, "image/png")
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Doodle</DialogTitle>
          <DialogDescription>Draw something and send it as a picture.</DialogDescription>
        </DialogHeader>
        <canvas
          ref={canvas}
          aria-label="Drawing area"
          className="keep-white aspect-[4/3] w-full touch-none rounded-2xl bg-white shadow-[inset_0_0_0_1px_rgba(17,17,17,.12)]"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            live.current = { color: ink, size, pts: [at(e)] }
            setStrokes((s) => [...s, live.current!])
          }}
          onPointerMove={(e) => {
            const s = live.current
            if (!s) return
            const evs = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]
            for (const ev of evs) s.pts.push(at({ ...e, clientX: ev.clientX, clientY: ev.clientY, pressure: ev.pressure } as React.PointerEvent<HTMLCanvasElement>))
            setStrokes((list) => [...list.slice(0, -1), { ...s }])
          }}
          onPointerUp={() => (live.current = null)}
          onPointerCancel={() => (live.current = null)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Colour" className="flex gap-1.5">
            {INKS.map((c, i) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={ink === c}
                aria-label={["Black", "Purple", "Blue", "Green", "Orange", "Red"][i]}
                onClick={() => setInk(c)}
                className={cn("size-8 rounded-full transition active:scale-90 pointer-coarse:size-10", ink === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "")}
                style={{ background: c }}
              />
            ))}
          </div>
          <div role="radiogroup" aria-label="Brush size" className="flex rounded-full bg-muted p-0.5">
            {SIZES.map((s, i) => (
              <button key={s} type="button" role="radio" aria-checked={size === s} aria-label={["Thin", "Medium", "Thick"][i]} onClick={() => setSize(s)} className={cn("flex size-8 items-center justify-center rounded-full transition pointer-coarse:size-10", size === s && "bg-background shadow-xs")}>
                <span className="rounded-full bg-foreground" style={{ width: s + 2, height: s + 2 }} />
              </button>
            ))}
          </div>
          <span className="ml-auto flex gap-1">
            <Button type="button" variant="ghost" size="icon" onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={!strokes.length} aria-label="Undo">
              <Undo2Icon />
            </Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => setStrokes([])} disabled={!strokes.length} aria-label="Clear">
              <Trash2Icon />
            </Button>
          </span>
        </div>
        <DialogFooter>
          <Button type="button" onClick={send} disabled={!strokes.length}>
            <ArrowUpIcon /> Send doodle
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ───────────────────────────── Polls ─────────────────────────────

export function PollDialog({ open, onOpenChange, engine }: { open: boolean; onOpenChange: (o: boolean) => void; engine: ShareHatSession }) {
  const [q, setQ] = useState("")
  const [opts, setOpts] = useState(["", ""])
  const ready = q.trim() && opts.filter((o) => o.trim()).length >= 2
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation() // the dialog is portalled out of the composer form, but React events still bubble to it
    if ([q, ...opts].some((t) => checkMessage(t).verdict === "block")) return void toast("This poll breaks ShareHat’s guidelines. Please edit it.")
    const err = engine.sendPoll(q, opts)
    if (err) return void toast(err)
    setQ("")
    setOpts(["", ""])
    onOpenChange(false)
  }
  const field = "h-11 w-full rounded-xl bg-muted px-3.5 text-base outline-none transition focus:shadow-[0_0_0_3px_rgba(17,17,17,.08)] md:text-sm"
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>New poll</DialogTitle>
            <DialogDescription>Everyone taps an answer. Results update live.</DialogDescription>
          </DialogHeader>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Question
            <input className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Where should we eat?" maxLength={200} autoFocus />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Options</legend>
            <AnimatePresence initial={false}>
              {opts.map((o, i) => (
                <motion.div key={i} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-1.5">
                  <input className={field} value={o} onChange={(e) => setOpts((l) => l.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} maxLength={80} aria-label={`Option ${i + 1}`} />
                  {opts.length > 2 && (
                    <Button type="button" variant="ghost" size="icon" onClick={() => setOpts((l) => l.filter((_, j) => j !== i))} aria-label={`Remove option ${i + 1}`}>
                      <XIcon />
                    </Button>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            {opts.length < 6 && (
              <Button type="button" variant="ghost" size="sm" className="w-fit" onClick={() => setOpts((l) => [...l, ""])}>
                <PlusIcon /> Add option
              </Button>
            )}
          </fieldset>
          <DialogFooter>
            <Button type="submit" disabled={!ready}>
              <ArrowUpIcon /> Send poll
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Poll card: tap an option to vote (again to take it back); bars fill with the live share. */
export function PollCard({ item, engine, members }: { item: PollItem; engine: ShareHatSession; members?: Member[] }) {
  const out = item.dir === "out"
  const votes = Object.values(item.votes)
  const total = votes.length
  const people = members ? members.filter((m) => m.online).length + 1 : 2
  const mine = item.votes.me
  return (
    <div className={cn("flex w-[340px] max-w-[92%] flex-col gap-2.5 rounded-[20px] bg-lavender p-3.5 text-lavender-foreground", out ? "self-end rounded-br-md" : "self-start rounded-bl-md")} role="group" aria-label={`Poll: ${item.question}`}>
      <span className="flex items-center gap-1.5 text-xs font-semibold">
        <BarChart3Icon className="size-3.5" /> Poll
      </span>
      <p translate="no" className="text-[15px] leading-snug font-semibold wrap-anywhere">{item.question}</p>
      <ul className="flex flex-col gap-1.5">
        {item.options.map((o, i) => {
          const n = votes.filter((v) => v === i).length
          const share = total ? n / total : 0
          const picked = mine === i
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => (engine.vote(item.id, i), navigator.vibrate?.(8))}
                aria-pressed={picked}
                aria-label={`${o}, ${n} vote${n === 1 ? "" : "s"}`}
                className={cn("relative flex min-h-11 w-full items-center gap-2 overflow-hidden rounded-xl bg-white/70 px-3 py-2 text-left text-sm transition active:scale-[.98] outline-none focus-visible:ring-[3px] focus-visible:ring-lavender-foreground/30", picked && "font-semibold shadow-[inset_0_0_0_1.5px_currentColor]")}
              >
                <motion.span aria-hidden className="absolute inset-y-0 left-0 bg-lavender-foreground/15" initial={false} animate={{ width: `${share * 100}%` }} transition={pop} />
                <span className={cn("relative flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-current transition", picked && "bg-lavender-foreground text-white")}>
                  <AnimatePresence>{picked && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={pop}><CheckIcon className="size-3" strokeWidth={3} /></motion.span>}</AnimatePresence>
                </span>
                <span translate="no" className="relative min-w-0 flex-1 wrap-anywhere">{o}</span>
                {total > 0 && <span className="tabular relative text-xs font-semibold">{Math.round(share * 100)}%</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <span className="tabular text-[11px] opacity-80">
        {`${total ? `${total} of ${people} voted` : "No votes yet · tap to vote"} · ${time(item.ts)}`}
      </span>
    </div>
  )
}
