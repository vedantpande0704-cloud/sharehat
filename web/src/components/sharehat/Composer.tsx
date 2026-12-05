import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUpIcon, PaperclipIcon, XIcon } from "lucide-react"
import { FileTypeIcon } from "./FileTypeIcon"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { formatBytes, type ShareHatSession } from "@/session/engine"
import { cn } from "@/lib/utils"

export function Composer({ engine, connected, compact, className }: { engine: ShareHatSession; connected: boolean; compact?: boolean; className?: string }) {
  const { drafts } = useSyncExternalStore(engine.subscribe, engine.getSnapshot)
  const [text, setText] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const has = !!text.trim() || drafts.length > 0
  // Grow with the text, Telegram-style, up to ~5 lines.
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [text])
  const attach = (files: FileList | File[] | null) => {
    engine.setActivity(null)
    if (!files || !files.length) return
    const err = engine.addDrafts(Array.from(files))
    if (err) toast(err)
    area.current?.focus()
  }
  const send = () => {
    if (!has) return
    if (text.trim()) engine.sendText(text)
    setText("")
    engine.setActivity(null)
    const err = engine.sendDrafts()
    if (err) toast(err)
    if ("vibrate" in navigator && matchMedia("(pointer: coarse)").matches) navigator.vibrate(6)
    area.current?.focus()
  }
  return (
    <form
      className={cn("flex flex-col gap-1.5 rounded-[26px] bg-muted p-1.5 transition-shadow focus-within:shadow-[0_0_0_3px_rgba(17,17,17,.08)]", className)}
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <AnimatePresence initial={false}>
        {drafts.length > 0 && (
          <motion.ul
            key="drafts"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="flex min-w-0 gap-2 overflow-x-auto overflow-y-hidden px-1 pt-1 pb-0.5"
            aria-label="Attached files"
          >
            <AnimatePresence initial={false}>
              {drafts.map((d) => (
                <motion.li
                  key={d.id}
                  layout
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  className="relative flex w-56 max-w-[75vw] shrink-0 items-center gap-2.5 rounded-2xl bg-background p-2 pr-9 shadow-xs"
                >
                  {d.preview ? (
                    <img src={d.preview} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <FileTypeIcon name={d.file.name} mime={d.file.type} size={40} />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium" title={d.file.name}>
                      {d.file.name}
                    </span>
                    <span className="tabular block text-xs text-muted-foreground">{formatBytes(d.file.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => engine.removeDraft(d.id)}
                    aria-label={`Remove ${d.file.name}`}
                    className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-90 pointer-coarse:size-10"
                  >
                    <XIcon className="size-4" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
      <div className="flex items-end gap-2">
        <Button
          type="button"
          variant="white"
          size={compact ? "icon-sm" : "icon"}
          className="pointer-coarse:size-11"
          onClick={() => {
            engine.setActivity("choosing")
            // The picker gives no "cancelled" event; the window regaining focus means it closed.
            window.addEventListener("focus", () => setTimeout(() => engine.setActivity(null), 300), { once: true })
            fileRef.current?.click()
          }}
          aria-label="Attach files"
        >
          <PaperclipIcon />
        </Button>
        <input ref={fileRef} type="file" multiple hidden onChange={(e) => (attach(e.target.files), (e.target.value = ""))} />
        <label htmlFor={id} className="sr-only">
          Message
        </label>
        <textarea
          ref={area}
          id={id}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            engine.setActivity(e.target.value.trim() ? "typing" : null)
          }}
          onBlur={() => engine.setActivity(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault()
              attach(e.clipboardData.files)
            }
          }}
          placeholder={drafts.length ? "Add a message (optional)" : connected ? "Message" : "Type a message"}
          className={cn("min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base leading-5 outline-none placeholder:text-muted-foreground md:text-sm", compact ? "min-h-8 py-1.5" : "min-h-10")}
          autoComplete="off"
          enterKeyHint="send"
        />
        <AnimatePresence initial={false}>
          {has && (
            <motion.span key="send" initial={{ scale: 0.4, opacity: 0, rotate: -60 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0, rotate: 60 }} transition={{ type: "spring", stiffness: 600, damping: 28 }} className="flex">
              <Button type="submit" size={compact ? "icon-sm" : "icon"} className="pointer-coarse:size-11" aria-label={drafts.length ? `Send ${drafts.length} file${drafts.length > 1 ? "s" : ""}${text.trim() ? " and message" : ""}` : connected ? "Send" : "Queue message"}>
                <ArrowUpIcon className="size-5" strokeWidth={2.4} />
              </Button>
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </form>
  )
}

/** Wraps an area so files dropped anywhere on it are sent. */
export function DropZone({ engine, children, className }: { engine: ShareHatSession; children: React.ReactNode; className?: string }) {
  const [over, setOver] = useState(false)
  return (
    <div
      className={cn("relative", className)}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault()
          setOver(true)
          engine.setActivity("dragging")
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setOver(false)
          engine.setActivity(null)
        }
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        engine.setActivity(null)
        const err = engine.addDrafts(Array.from(e.dataTransfer.files))
        if (err) toast(err)
      }}
    >
      {children}
      {over && (
        <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-3xl border-2 border-dashed border-lavender-foreground/40 bg-lavender/80 text-sm font-medium text-lavender-foreground">
          Drop to attach
        </div>
      )}
    </div>
  )
}
