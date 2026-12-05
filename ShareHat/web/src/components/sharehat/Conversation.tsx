import { useEffect, useRef } from "react"
import { CheckIcon, CopyIcon, DownloadIcon, RotateCcwIcon, XIcon } from "lucide-react"
import { FileTypeIcon } from "./FileTypeIcon"
import { fileKind } from "@/lib/fileTypes"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { formatBytes, type FileItem, type ShareHatSession, type TextItem, type TimelineItem } from "@/session/engine"
import { copyText } from "@/lib/clipboard"
import { cn } from "@/lib/utils"

export type Filter = "all" | "messages" | "files"

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
const linkify = (text: string) => /^https?:\/\/\S+$/i.test(text.trim())

export function Conversation({ items, engine, filter = "all", empty, dense }: { items: TimelineItem[]; engine: ShareHatSession; filter?: Filter; empty?: React.ReactNode; dense?: boolean }) {
  const end = useRef<HTMLLIElement>(null)
  const shown = items.filter((i) => (filter === "all" ? true : filter === "files" ? i.kind === "file" : i.kind !== "file"))
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [shown.length])

  if (!shown.length) return <>{empty}</>
  return (
    <ol className={cn("flex flex-col", dense ? "gap-3" : "gap-4")} aria-label="Conversation" aria-live="polite">
      {shown.map((it) => (
        <li key={it.id} className="flex flex-col">
          {it.kind === "system" ? <SystemRow text={it.text} tone={it.tone} ts={it.ts} /> : it.kind === "text" ? <TextBubble item={it} engine={engine} dense={dense} /> : <FileCard item={it} engine={engine} dense={dense} />}
        </li>
      ))}
      <li ref={end} aria-hidden className="h-0" />
    </ol>
  )
}

function SystemRow({ text, tone, ts }: { text: string; tone: string; ts: number }) {
  return (
    <span className="mx-auto inline-flex h-7 items-center gap-2 rounded-full bg-muted px-3 text-xs text-muted-foreground">
      <span aria-hidden className={cn("size-1.5 rounded-full", tone === "join" ? "bg-mint-strong" : tone === "leave" ? "bg-peach-strong" : "bg-muted-foreground")} />
      {text} · {time(ts)}
    </span>
  )
}

function TextBubble({ item, engine, dense }: { item: TextItem; engine: ShareHatSession; dense?: boolean }) {
  const out = item.dir === "out"
  const copy = async () => {
    if (await copyText(item.text)) {
      engine.markCopied(item.id)
      toast("Copied to clipboard")
    }
  }
  return (
    <div className={cn("flex max-w-[85%] flex-col sm:max-w-[60%]", out ? "items-end self-end" : "items-start self-start")}>
      <div
        className={cn(
          "px-4 py-2.5 leading-relaxed break-words whitespace-pre-wrap",
          dense ? "text-[13px]" : "text-[15px]",
          out
            ? item.state === "queued"
              ? "rounded-2xl rounded-br-md border border-dashed border-sky-foreground/30 bg-sky text-sky-foreground"
              : "rounded-2xl rounded-br-md bg-primary text-primary-foreground"
            : "rounded-2xl rounded-bl-md bg-muted"
        )}
      >
        {linkify(item.text) ? (
          <a href={item.text} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 break-all">
            {item.text}
          </a>
        ) : (
          item.text
        )}
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
        {!out && (
          <Button variant="outline" size="sm" className="h-7 rounded-full px-2.5 text-[11px]" onClick={copy} aria-label={item.copied ? "Copied. Copy again" : "Copy message"}>
            {item.copied ? <CheckIcon className="size-3 text-mint-strong" /> : <CopyIcon className="size-3" />}
            {item.copied ? "Copied" : "Copy"}
          </Button>
        )}
        <span className="tabular">{out ? (item.state === "queued" ? "Queued · sends when connected" : `Delivered · ${time(item.ts)}`) : time(item.ts)}</span>
      </div>
    </div>
  )
}

const fileTone: Record<FileItem["state"], string> = {
  queued: "bg-sky text-sky-foreground",
  sending: "bg-lavender text-lavender-foreground",
  receiving: "bg-lavender text-lavender-foreground",
  done: "bg-mint text-mint-foreground",
  cancelled: "bg-muted text-muted-foreground",
  failed: "bg-rose text-rose-foreground",
}

function FileCard({ item, engine, dense }: { item: FileItem; engine: ShareHatSession; dense?: boolean }) {
  const out = item.dir === "out"
  const live = item.state === "sending" || item.state === "receiving"
  const pct = item.size ? Math.min(100, Math.round((item.bytes / item.size) * 100)) : 100
  const left = live && item.bytesPerSec > 0 ? Math.ceil((item.size - item.bytes) / item.bytesPerSec) : null
  const tone = item.state === "done" && out ? "bg-sky text-sky-foreground" : fileTone[item.state]

  let meta: string
  switch (item.state) {
    case "queued":
      meta = `Queued · ${formatBytes(item.size)}`
      break
    case "sending":
    case "receiving":
      meta = `${item.state === "sending" ? "Sending" : "Receiving"} · ${formatBytes(item.bytes)} of ${formatBytes(item.size)}${left !== null ? ` · ${left < 60 ? `${left} s` : `${Math.ceil(left / 60)} min`} left` : ""}`
      break
    case "done":
      meta = `${out ? "Sent" : "Received"} · ${formatBytes(item.size)} · ${time(item.ts)}`
      break
    case "cancelled":
      meta = `Cancelled · ${formatBytes(item.size)}`
      break
    default:
      meta = `Stopped at ${pct}% · connection lost`
  }

  const isImage = item.mime.startsWith("image/") || fileKind(item.name, item.mime) === "image"
  const showPreview = item.state === "done" && !!item.url && isImage && item.size < 40 * 1024 * 1024

  return (
    <div className={cn("flex w-full flex-col gap-3 rounded-2xl p-3 sm:w-[360px]", dense && "sm:w-full", tone, out ? "self-end" : "self-start")}>
      {showPreview && (
        <a href={item.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl bg-white/60" aria-label={`Open ${item.name}`}>
          <img src={item.url} alt="" className="max-h-56 w-full object-cover" loading="lazy" />
        </a>
      )}
      <div className="flex items-center gap-3">
        <FileTypeIcon name={item.name} mime={item.mime} size={dense ? 36 : 42} className="ml-1" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-semibold" title={item.name}>
            {item.name}
          </span>
          <span className="tabular text-[13px] opacity-90">{meta}</span>
        </div>
        {(live || item.state === "queued") && out && (
          <Button variant="white" size="sm" className="h-7 shrink-0 px-3 text-[11px] text-current" onClick={() => engine.cancelTransfer(item.id)} aria-label={`Cancel sending ${item.name}`}>
            <XIcon className="size-3" /> Cancel
          </Button>
        )}
      </div>
      {live && <Progress value={pct} aria-label={`${item.name}: ${pct}%`} className="h-1.5 bg-white" indicatorClassName="bg-current" />}
      {item.state === "done" && item.url && (
        <Button asChild variant="white" size="sm" className="w-fit text-xs text-foreground" onClick={() => engine.markSaved(item.id)}>
          <a href={item.url} download={item.name}>
            {item.saved && !out ? <CheckIcon className="size-3.5" /> : <DownloadIcon className="size-3.5" />}
            {out ? "Save a copy" : item.saved ? "Saved" : "Save"}
          </a>
        </Button>
      )}
      {item.state === "failed" && out && (
        <span className="flex items-center gap-1.5 text-xs">
          <RotateCcwIcon className="size-3" /> Send it again once reconnected.
        </span>
      )}
    </div>
  )
}

