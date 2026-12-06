import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUpIcon, PlusIcon, Trash2Icon, Undo2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { ShareHatSession } from "@/session/engine"
import { cn } from "@/lib/utils"
import { checkMessage } from "@/lib/moderation"

/** Doodle pad and new-poll dialogs: loaded only when someone opens them. */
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

