import { useId, useRef, useState } from "react"
import { ArrowUpIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { ShareHatSession } from "@/session/engine"
import { cn } from "@/lib/utils"

export function Composer({ engine, connected, compact, className }: { engine: ShareHatSession; connected: boolean; compact?: boolean; className?: string }) {
  const [text, setText] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)
  const id = useId()
  const send = () => {
    if (!text.trim()) return
    engine.sendText(text)
    setText("")
  }
  const sendFiles = (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) {
      const err = engine.sendFile(f)
      if (err) toast(err)
    }
  }
  return (
    <form
      className={cn("flex items-center gap-2 rounded-full bg-muted p-1.5", className)}
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <Button type="button" variant="white" size={compact ? "icon-sm" : "icon"} onClick={() => fileRef.current?.click()} aria-label="Attach files" title={connected ? "Attach files" : "Files send once connected"}>
        <PlusIcon />
      </Button>
      <input ref={fileRef} type="file" multiple hidden onChange={(e) => (sendFiles(e.target.files), (e.target.value = ""))} />
      <label htmlFor={id} className="sr-only">
        Message
      </label>
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          if (e.clipboardData.files.length) {
            e.preventDefault()
            sendFiles(e.clipboardData.files)
          }
        }}
        placeholder={connected ? (compact ? "Type or paste" : "Type or paste a message") : "Type a message"}
        className="h-10 min-w-0 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
        autoComplete="off"
      />
      <Button type="submit" size={compact ? "icon-sm" : "default"} disabled={!text.trim()} aria-label={connected ? "Send" : "Queue message"}>
        {compact ? <ArrowUpIcon /> : connected ? "Send" : "Queue"}
      </Button>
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
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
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
