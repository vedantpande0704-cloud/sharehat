import { useId, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUpIcon, PaperclipIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { ShareHatSession } from "@/session/engine"
import { cn } from "@/lib/utils"

export function Composer({ engine, connected, compact, className }: { engine: ShareHatSession; connected: boolean; compact?: boolean; className?: string }) {
  const [text, setText] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const has = !!text.trim()
  // Grow with the text, Telegram-style, up to ~5 lines.
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [text])
  const send = () => {
    if (!has) return
    engine.sendText(text)
    setText("")
    engine.setActivity(null)
    if ("vibrate" in navigator && matchMedia("(pointer: coarse)").matches) navigator.vibrate(6)
    area.current?.focus()
  }
  const sendFiles = (files: FileList | null) => {
    engine.setActivity(null)
    if (!files) return
    for (const f of Array.from(files)) {
      const err = engine.sendFile(f)
      if (err) toast(err)
    }
  }
  return (
    <form
      className={cn("flex items-end gap-2 rounded-[26px] bg-muted p-1.5 transition-shadow focus-within:shadow-[0_0_0_3px_rgba(17,17,17,.08)]", className)}
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <Button type="button" variant="white" size={compact ? "icon-sm" : "icon"} className="pointer-coarse:size-11" onClick={() => {
          engine.setActivity("choosing")
          // The picker gives no "cancelled" event; the window regaining focus means it closed.
          window.addEventListener("focus", () => setTimeout(() => engine.setActivity(null), 300), { once: true })
          fileRef.current?.click()
        }} aria-label="Attach files" title={connected ? "Attach files" : "Files send once connected"}>
        <PaperclipIcon />
      </Button>
      <input ref={fileRef} type="file" multiple hidden onChange={(e) => (sendFiles(e.target.files), (e.target.value = ""))} />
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
            sendFiles(e.clipboardData.files)
          }
        }}
        placeholder={connected ? "Message" : "Type a message"}
        className={cn("min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base leading-5 outline-none placeholder:text-muted-foreground md:text-sm", compact ? "min-h-8 py-1.5" : "min-h-10")}
        autoComplete="off"
        enterKeyHint="send"
      />
      <AnimatePresence initial={false}>
        {has && (
          <motion.span key="send" initial={{ scale: 0.4, opacity: 0, rotate: -60 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0, rotate: 60 }} transition={{ type: "spring", stiffness: 600, damping: 28 }} className="flex">
            <Button type="submit" size={compact ? "icon-sm" : "icon"} className="pointer-coarse:size-11" aria-label={connected ? "Send" : "Queue message"}>
              <ArrowUpIcon className="size-5" strokeWidth={2.4} />
            </Button>
          </motion.span>
        )}
      </AnimatePresence>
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
        for (const f of Array.from(e.dataTransfer.files)) {
          const err = engine.sendFile(f)
          if (err) toast(err)
        }
      }}
    >
      {children}
      {over && (
        <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-3xl border-2 border-dashed border-lavender-foreground/40 bg-lavender/80 text-sm font-medium text-lavender-foreground">
          Drop to send
        </div>
      )}
    </div>
  )
}
