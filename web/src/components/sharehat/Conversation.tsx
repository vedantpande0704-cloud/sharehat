import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowDownIcon, CheckCheckIcon, CheckIcon, CopyIcon, DownloadIcon, RotateCcwIcon, XIcon, TriangleAlertIcon } from "lucide-react"
import { FileTypeIcon } from "./FileTypeIcon"
import { PollCard, VoiceBubble, isVoiceNote } from "./Extras"
import { isPreviewImage, isRiskyFile } from "@/lib/fileSafety"
import { Avatar } from "./Avatar"
import { Shape } from "./Shapes"
import { REACTIONS, type Activity, type Member, type SecretItem } from "@/session/engine"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, EyeIcon, KeyRoundIcon, ShieldCheckIcon, SmilePlusIcon } from "lucide-react"
import { saveAllAsZip } from "@/lib/zip"
import type { Profile } from "@/lib/identity"
import { fileKind } from "@/lib/fileTypes"
import { Button } from "@/components/ui/button"
import { formatBytes, type FileItem, type ShareHatSession, type TextItem, type TimelineItem } from "@/session/engine"
import { copyText } from "@/lib/clipboard"
import { cn } from "@/lib/utils"

export type Filter = "all" | "messages" | "files"

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
const linkify = (text: string) => /^https?:\/\/\S+$/i.test(text.trim())
const buzz = (ms = 8) => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator && matchMedia("(pointer: coarse)").matches) navigator.vibrate(ms)
}
const pop = { type: "spring", stiffness: 520, damping: 30, mass: 0.7 } as const

/**
 * Telegram-style timeline: bubbles spring in from the sender's side, time and ticks sit inside the bubble,
 * files show a ring around their icon, and a "jump to latest" button with an unread count appears when
 * you've scrolled up. New arrivals are announced once to screen readers.
 */
export function Conversation({ items: rawItems, engine, filter = "all", empty, dense, me, peer, activity, receipts = true, members }: { items: TimelineItem[]; engine: ShareHatSession; filter?: Filter; empty?: React.ReactNode; dense?: boolean; me?: Profile; peer?: Profile | null; activity?: Activity | null; receipts?: boolean; members?: Member[] }) {
  // Groups: an outgoing item counts as seen once everyone online has seen it.
  const online = members ? Math.max(1, members.filter((m) => m.online).length) : 0
  const items = members ? rawItems.map((i) => (i.kind !== "system" && i.kind !== "secret" && i.kind !== "poll" && i.dir === "out" && i.seenBy?.length ? { ...i, seen: i.seenBy.length >= online } : i)) : rawItems
  const end = useRef<HTMLDivElement>(null)
  const [atBottom, setAtBottom] = useState(true)
  const [unread, setUnread] = useState(0)
  const [announce, setAnnounce] = useState("")
  const seen = useRef(new Set(items.map((i) => i.id)))
  const shown = items.filter((i) => (filter === "all" ? true : filter === "files" ? i.kind === "file" : i.kind !== "file"))

  // Track whether the newest message is on screen.
  useEffect(() => {
    const el = end.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      setAtBottom(e.isIntersecting)
      if (e.isIntersecting) setUnread(0)
    }, { threshold: 0 })
    io.observe(el)
    return () => io.disconnect()
  }, [shown.length > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // New items: follow if at the bottom (or if I sent it), otherwise count them; announce incoming ones.
  useLayoutEffect(() => {
    const fresh = items.filter((i) => !seen.current.has(i.id))
    if (!fresh.length) return
    fresh.forEach((i) => seen.current.add(i.id))
    const mine = fresh.some((i) => i.kind !== "system" && i.dir === "out")
    const incoming = fresh.filter((i) => i.kind !== "system" && i.dir === "in")
    if (incoming.length) {
      buzz()
      const last = incoming[incoming.length - 1]
      setAnnounce(last.kind === "text" ? `New message: ${last.text}` : last.kind === "file" ? (isVoiceNote(last) ? "New voice note" : `Receiving file: ${last.name}`) : last.kind === "poll" ? `New poll: ${last.question}` : last.kind === "secret" ? "New secret. Reveal it when no one is around." : "")
    }
    if (atBottom || mine) {
      requestAnimationFrame(() => end.current?.scrollIntoView({ block: "end", behavior: "smooth" }))
    } else if (incoming.length) setUnread((n) => n + incoming.length)
  }, [items.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // Read receipts: incoming items count as seen while the newest message is on screen and the tab is visible.
  useEffect(() => {
    const mark = () => {
      if (!atBottom || document.visibilityState !== "visible") return
      const ids = items.filter((i) => i.kind !== "system" && i.dir === "in" && (i.kind === "text" || (i.kind === "file" && i.state === "done"))).map((i) => i.id)
      if (ids.length) engine.markSeen(ids)
    }
    mark()
    document.addEventListener("visibilitychange", mark)
    return () => document.removeEventListener("visibilitychange", mark)
  }, [atBottom, items, engine])

  // Keep the typing bubble in view when it appears.
  useEffect(() => {
    if (activity && atBottom) requestAnimationFrame(() => end.current?.scrollIntoView({ block: "end", behavior: "smooth" }))
  }, [activity]) // eslint-disable-line react-hooks/exhaustive-deps

  // Start at the bottom when the list first appears or the filter changes.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [filter])

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      {!shown.length ? (
        empty
      ) : (
        <div className="relative flex min-h-full flex-col">
          <ol className={cn("flex flex-col", dense ? "gap-2.5" : "gap-3")} aria-label="Conversation">
            <AnimatePresence initial={false}>
              {shown.map((it, i) => {
                // Photos sent together show as one gallery (on the first one's row).
                const gal = galleryAt(shown, i)
                if (gal === "skip") return null
                if (gal) {
                  const out = it.kind !== "system" && it.dir === "out"
                  const who = out ? me : (it.kind === "file" && it.fromProfile) || members?.find((m) => m.id === (it as FileItem).from)?.profile || peer || null
                  return (
                    <Row key={it.id} item={it}>
                      <div className={cn("flex items-end gap-2", out && "flex-row-reverse")}>
                        <span className="w-8 shrink-0">{who && me && <Avatar profile={who} size={32} />}</span>
                        <div className={cn("flex min-w-0 flex-1 flex-col gap-1", out ? "items-end" : "items-start")}>
                          {me && <span className="px-1 text-xs font-medium text-muted-foreground">{out ? "You" : who?.name ?? "Them"}</span>}
                          <Gallery items={gal} engine={engine} out={out} />
                        </div>
                      </div>
                    </Row>
                  )
                }
                const render = (extra?: React.ReactNode) =>
                  it.kind === "system" ? <SystemRow text={it.text} tone={it.tone} ts={it.ts} /> : it.kind === "text" ? <TextBubble item={it} engine={engine} dense={dense} extra={extra} /> : it.kind === "secret" ? <SecretBubble item={it} engine={engine} peerName={it.fromProfile?.name ?? peer?.name} /> : it.kind === "poll" ? <PollCard item={it} engine={engine} members={members} /> : <FileCard item={it} engine={engine} dense={dense} extra={extra} />
                const body = render()
                if (it.kind === "system" || !me) return <Row key={it.id} item={it}>{body}</Row>
                const prev = shown[i - 1]
                const next = shown[i + 1]
                const same = (o?: TimelineItem) => !!o && o.kind !== "system" && o.dir === it.dir && (o.dir === "out" || o.from === it.from)
                const out = it.dir === "out"
                const who = out ? me : it.fromProfile ?? members?.find((m) => m.id === it.from)?.profile ?? peer ?? null
                return (
                  <Row key={it.id} item={it} tight={same(prev)}>
                    <div className={cn("flex items-end gap-2", out && "flex-row-reverse")}>
                      {/* Avatar on the last message of a run, Telegram-style; a spacer keeps bubbles aligned. */}
                      <span className="w-8 shrink-0">{!same(next) && who && <Avatar profile={who} size={32} />}</span>
                      <div className={cn("flex min-w-0 flex-1 flex-col gap-1", out ? "items-end" : "items-start")}>
                        {!same(prev) && <span className="px-1 text-xs font-medium text-muted-foreground">{out ? "You" : who?.name ?? "Them"}</span>}
                        {it.kind === "text" || it.kind === "file" ? (
                          <Reactable item={it} engine={engine} out={out}>
                            {render}
                          </Reactable>
                        ) : (
                          body
                        )}
                      </div>
                    </div>
                  </Row>
                )
              })}
            </AnimatePresence>
          </ol>
          <AnimatePresence>{activity && filter !== "files" && <ActivityBubble key="activity" activity={activity} peer={peer ?? null} />}</AnimatePresence>
          <div ref={end} aria-hidden className="h-px" />
          <AnimatePresence>
            {!atBottom && (
              <motion.div initial={{ opacity: 0, scale: 0.6, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6, y: 8 }} transition={pop} className="pointer-events-none sticky bottom-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => end.current?.scrollIntoView({ block: "end", behavior: "smooth" })}
                  className="pointer-events-auto relative flex size-11 items-center justify-center rounded-full border bg-background shadow-[0_6px_20px_-6px_rgba(17,17,17,.25)] transition-transform outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-90"
                  aria-label={unread ? `Jump to latest, ${unread} new` : "Jump to latest"}
                >
                  <ArrowDownIcon className="size-5" />
                  <AnimatePresence>
                    {unread > 0 && (
                      <motion.span key={unread} initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={pop} className="tabular absolute -top-1.5 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground">
                        {unread}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </>
  )
}

function Row({ item, children, tight }: { item: TimelineItem; children: React.ReactNode; tight?: boolean }) {
  const reduce = useReducedMotion()
  const out = item.kind !== "system" && item.dir === "out"
  const origin = item.kind === "system" ? "50% 50%" : out ? "100% 100%" : "0% 100%"
  return (
    <motion.li
      layout={reduce ? false : "position"}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={pop}
      style={{ transformOrigin: origin }}
      className={cn("flex flex-col", tight && "-mt-1.5")}
    >
      {children}
    </motion.li>
  )
}

function SystemRow({ text, tone, ts }: { text: string; tone: string; ts: number }) {
  return (
    <span className="mx-auto inline-flex min-h-7 max-w-full items-center gap-2 rounded-full bg-muted px-3 py-1 text-center text-xs text-muted-foreground">
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone === "join" ? "bg-mint-strong" : tone === "leave" ? "bg-peach-strong" : "bg-muted-foreground")} />
      <span>
        {text} · {time(ts)}
      </span>
    </span>
  )
}

/** Sending → queued clock; delivered → double tick that draws in. */
function Ticks({ state, seen }: { state: TextItem["state"]; seen?: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {state === "queued" ? (
        <motion.span key="q" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
          <Shape shape="sunny" spin="slow" size={12} />
          <span className="sr-only">Queued</span>
        </motion.span>
      ) : (
        <motion.span key={seen ? "s" : "d"} initial={{ opacity: 0, scale: 0.4, x: -4 }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={pop} className={cn(seen && "text-[#6CB8FF]")}>
          <CheckCheckIcon className="size-3.5" aria-hidden strokeWidth={2.4} />
          <span className="sr-only">{seen ? "Seen" : "Delivered"}</span>
        </motion.span>
      )}
    </AnimatePresence>
  )
}

function TextBubble({ item, engine, dense, extra }: { item: TextItem; engine: ShareHatSession; dense?: boolean; extra?: React.ReactNode }) {
  if (item.otp) return <OtpCard item={item} engine={engine} extra={extra} />
  return <PlainBubble item={item} engine={engine} dense={dense} extra={extra} />
}

/** A confirmed one-time code: big digit tiles and a one-tap Copy. */
function OtpCard({ item, engine, extra }: { item: TextItem; engine: ShareHatSession; extra?: React.ReactNode }) {
  const out = item.dir === "out"
  const digits = item.text.split("")
  const copy = async () => {
    if (await copyText(item.text)) {
      engine.markCopied(item.id)
      buzz(12)
    }
  }
  return (
    <div className={cn("flex w-fit max-w-full flex-col gap-3 rounded-[20px] p-3.5", out ? "self-end rounded-br-md bg-[#111] text-white" : "self-start rounded-bl-md bg-sky text-sky-foreground")}>
      <span className="flex items-center gap-1.5 text-xs font-semibold">
        <ShieldCheckIcon className="size-3.5" /> One-time code
      </span>
      <span className="tabular flex flex-wrap gap-1.5" aria-label={`Code ${digits.join(" ")}`}>
        {digits.map((d, i) => (
          <span key={i} aria-hidden className={cn("flex h-11 w-9 items-center justify-center rounded-xl text-2xl font-semibold", out ? "bg-white/10" : "bg-white text-foreground", digits.length === 6 && i === 3 && "ml-1.5")}>
            {d}
          </span>
        ))}
      </span>
      <div className="flex items-center gap-2">
        {!out && (
          <Button size="sm" className="h-9 pointer-coarse:h-11" onClick={copy} aria-label={item.copied ? "Copied. Copy code again" : "Copy code"}>
            {item.copied ? <CheckIcon className="text-[#7CE0A3]" /> : <CopyIcon />} {item.copied ? "Copied" : "Copy code"}
          </Button>
        )}
        {extra}
        <span className={cn("tabular ml-auto inline-flex items-center gap-1 text-[11px]", out ? "text-white/70" : "opacity-80")}>
          {time(item.ts)}
          {out && <Ticks state={item.state} seen={item.seen} />}
        </span>
      </div>
      <AnimatePresence>{out && item.peerCopied && <PeerTag icon={<CopyIcon className="size-3" />} label="Copied" />}</AnimatePresence>
    </div>
  )
}

function PlainBubble({ item, engine, dense, extra }: { item: TextItem; engine: ShareHatSession; dense?: boolean; extra?: React.ReactNode }) {
  const out = item.dir === "out"
  const queued = item.state === "queued"
  const [flash, setFlash] = useState(false)
  const copy = async () => {
    if (await copyText(item.text)) {
      engine.markCopied(item.id)
      buzz(12)
      setFlash(true)
      setTimeout(() => setFlash(false), 900)
    }
  }
  return (
    <div className={cn("group flex min-w-0 max-w-[92%] flex-col gap-1 sm:max-w-[78%] lg:max-w-[66%]", out ? "items-end self-end pointer-fine:flex-row-reverse pointer-fine:items-center pointer-fine:gap-1" : "items-start self-start pointer-fine:flex-row pointer-fine:items-center pointer-fine:gap-2")}>
      <motion.div
        animate={flash ? { scale: [1, 0.96, 1] } : { scale: 1 }}
        transition={{ duration: 0.3 }}
        className={cn(
          "relative min-w-0 max-w-full px-3.5 pt-2 pb-1.5 leading-relaxed whitespace-pre-wrap wrap-anywhere",
          dense ? "text-[13px]" : "text-[15px]",
          out
            ? queued
              ? "rounded-[20px] rounded-br-md border border-dashed border-sky-foreground/30 bg-sky text-sky-foreground"
              : "rounded-[20px] rounded-br-md bg-[#111] text-white"
            : "rounded-[20px] rounded-bl-md bg-muted",
          flash && "ring-2 ring-mint-strong/50"
        )}
      >
        {linkify(item.text) ? (
          <a translate="no" href={item.text} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2 wrap-anywhere">
            {item.text}
          </a>
        ) : (
          <span translate="no">{item.text}</span>
        )}
        {/* Telegram puts time + ticks inside the bubble, bottom-right. */}
        <span className={cn("tabular float-right mt-1.5 ml-3 inline-flex translate-y-0.5 items-center gap-1 text-[11px] leading-none", out ? "opacity-70" : "text-muted-foreground")}>
          {time(item.ts)}
          {out && <Ticks state={item.state} seen={item.seen} />}
        </span>
        {firstUrl(item.text) && <LinkCard url={firstUrl(item.text)!} out={out} />}
      </motion.div>
      {!out && (
        <Button variant="outline" size="sm" className={cn("h-8 shrink-0 rounded-full px-3 text-xs transition-opacity pointer-coarse:h-10 pointer-coarse:px-4", !item.copied && "pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100")} onClick={copy} aria-label={item.copied ? "Copied. Copy again" : "Copy message"}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={item.copied ? "y" : "n"} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={pop} className="flex items-center gap-1.5">
              {item.copied ? <CheckIcon className="size-3.5 text-mint-strong" /> : <CopyIcon className="size-3.5" />}
              {item.copied ? "Copied" : "Copy"}
            </motion.span>
          </AnimatePresence>
        </Button>
      )}
      {extra}
      {out && queued && <span className="text-[11px] text-muted-foreground">Sends when connected</span>}
      <AnimatePresence>{out && item.peerCopied && <PeerTag icon={<CopyIcon className="size-3" />} label="Copied" />}</AnimatePresence>
    </div>
  )
}

/** Telegram-style ring around the file icon while it moves. */
function ProgressRing({ pct, size }: { pct: number; size: number }) {
  const r = size / 2 - 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={3} />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeDasharray={c} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ type: "tween", duration: 0.3 }} />
    </svg>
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

function FileCard({ item, engine, dense, extra }: { item: FileItem; engine: ShareHatSession; dense?: boolean; extra?: React.ReactNode }) {
  const out = item.dir === "out"
  const live = item.state === "sending" || item.state === "receiving"
  const pct = item.size ? Math.min(100, Math.round((item.bytes / item.size) * 100)) : 100
  const left = live && item.bytesPerSec > 0 ? Math.ceil((item.size - item.bytes) / item.bytesPerSec) : null
  const tone = item.state === "done" && out ? "bg-sky text-sky-foreground" : item.paused && item.state === "failed" ? "bg-peach text-peach-foreground" : fileTone[item.state]
  const icon = dense ? 40 : 48

  let meta: string
  switch (item.state) {
    case "queued":
      meta = `Queued · ${formatBytes(item.size)}`
      break
    case "sending":
    case "receiving":
      meta = `${pct}% · ${formatBytes(item.bytes)} of ${formatBytes(item.size)}${item.targets && item.targets > 1 ? ` · ${item.deliveredTo?.length ?? 0} of ${item.targets} done` : ""}${left !== null ? ` · ${left < 60 ? `${left} s` : `${Math.ceil(left / 60)} min`} left` : ""}`
      break
    case "done":
      meta = `${out ? (item.targets && item.targets > 1 ? `Sent to ${item.deliveredTo?.length ?? item.targets}` : "Sent") : "Received"} · ${formatBytes(item.size)} · ${time(item.ts)}`
      break
    case "cancelled":
      meta = `Cancelled · ${formatBytes(item.size)}`
      break
    default:
      meta = item.paused ? `Paused at ${pct}% · continues when you reconnect` : `Stopped at ${pct}% · connection lost`
  }

  if (item.state === "done" && item.url && isVoiceNote(item)) return <VoiceBubble item={item} extra={extra} />
  const isImage = isPreviewImage(item.mime)
  const [broken, setBroken] = useState(false)
  const showPreview = item.state === "done" && !!item.url && isImage && !broken && item.size < 40 * 1024 * 1024
  const risky = item.dir === "in" && isRiskyFile(item.name)

  return (
    <div className={cn("flex w-full max-w-[92%] flex-col gap-3 rounded-[20px] p-3 transition-colors duration-500 sm:w-[360px]", dense && "sm:w-full", tone, out ? "self-end rounded-br-md" : "self-start rounded-bl-md")}>
      {showPreview && (
        <motion.a initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={pop} href={item.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl bg-white/60" aria-label={`Open ${item.name}`}>
          <img src={item.url} alt="" className="max-h-56 w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
        </motion.a>
      )}
      <div className="flex items-center gap-3">
        <span className="relative flex shrink-0 items-center justify-center" style={{ width: icon, height: icon }}>
          {live && <ProgressRing pct={pct} size={icon} />}
          <FileTypeIcon name={item.name} mime={item.mime} size={live ? icon - 14 : icon - 6} />
          <AnimatePresence>
            {item.state === "done" && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...pop, delay: 0.05 }} className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-mint-strong text-white ring-2 ring-white" aria-hidden>
                <CheckIcon className="size-3" strokeWidth={3} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span translate="no" className="truncate font-semibold" title={item.name}>
            {item.name}
          </span>
          <span className="tabular text-[13px] opacity-90" aria-live={live ? "off" : "polite"}>
            {meta}
          </span>
        </div>
        {extra}
        {(live || item.state === "queued") && out && (
          <Button variant="white" size="icon-sm" className="shrink-0 text-current pointer-coarse:size-11" onClick={() => engine.cancelTransfer(item.id)} aria-label={`Cancel sending ${item.name}`}>
            <XIcon />
          </Button>
        )}
      </div>
      {live && <span className="sr-only" role="progressbar" aria-label={`${item.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} />}
      {risky && item.state === "done" && (
        <span className="flex items-start gap-1.5 rounded-xl bg-white/60 px-2.5 py-2 text-xs text-foreground">
          <TriangleAlertIcon className="mt-px size-3.5 shrink-0 text-rose-foreground" aria-hidden />
          Apps, scripts and web pages can harm your device. Only open this if you trust who sent it.
        </span>
      )}
      {item.state === "done" && item.url && (
        <Button asChild variant="white" size="sm" className="w-fit text-xs text-foreground pointer-coarse:h-10 pointer-coarse:px-4" onClick={() => (engine.markSaved(item.id), buzz(10))}>
          <a href={item.url} download={item.name}>
            {item.saved && !out ? <CheckIcon className="size-3.5" /> : <DownloadIcon className="size-3.5" />}
            {out ? "Save a copy" : item.saved ? "Saved" : "Save"}
          </a>
        </Button>
      )}
      <AnimatePresence>{out && item.peerSaved && <PeerTag icon={<DownloadIcon className="size-3" />} label="Saved" onCard />}</AnimatePresence>
      {item.state === "failed" && out && !item.paused && (
        <span className="flex items-center gap-1.5 text-xs">
          <RotateCcwIcon className="size-3" /> Send it again once reconnected.
        </span>
      )}
    </div>
  )
}

/** A small tag under your message when the other side copied or saved it. */
function PeerTag({ icon, label, onCard }: { icon: React.ReactNode; label: string; onCard?: boolean }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.6, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={pop}
      className={cn("inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", onCard ? "bg-white/80 text-current" : "bg-mint text-mint-foreground")}
    >
      {icon}
      {label}
    </motion.span>
  )
}

const ACTIVITY_LABEL: Record<Activity, string> = { typing: "typing", choosing: "choosing a file", dragging: "dropping files" }

/** Telegram-style "typing…" bubble with their avatar and bouncing dots. */
function ActivityBubble({ activity, peer }: { activity: Activity; peer: Profile | null }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: 6 }}
      transition={pop}
      style={{ transformOrigin: "0% 100%" }}
      className="mt-3 flex items-end gap-2"
      aria-hidden
    >
      <span className="w-8 shrink-0">{peer && <Avatar profile={peer} size={32} />}</span>
      <div className="flex items-center gap-2 rounded-[20px] rounded-bl-md bg-muted px-3.5 py-2.5">
        <span className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="size-1.5 rounded-full bg-muted-foreground"
              animate={reduce ? undefined : { y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15, ease: "easeInOut" }}
            />
          ))}
        </span>
        {activity !== "typing" && <span className="text-xs text-muted-foreground">{ACTIVITY_LABEL[activity]}</span>}
      </div>
    </motion.div>
  )
}

/** Seconds left on an open secret, ticking. */
function useSecondsLeft(openedAt: number | undefined, ttl: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!openedAt) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [openedAt])
  return openedAt ? Math.max(0, Math.ceil(ttl - (now - openedAt) / 1000)) : ttl
}
const ttlLabel = (s: number) => (s === 60 ? "1 min" : `${s} s`)

/**
 * One-time secret. Theirs: sealed → warning → revealed with Copy and a countdown → gone.
 * Yours: never shows the text again; shows whether they've opened it and the time left.
 */
function SecretBubble({ item, engine, peerName }: { item: SecretItem; engine: ShareHatSession; peerName?: string }) {
  const out = item.dir === "out"
  const left = useSecondsLeft(item.state === "open" ? item.openedAt : undefined, item.ttl)
  const [ask, setAsk] = useState(false)
  const [copied, setCopied] = useState(false)
  const pct = item.state === "open" ? (left / item.ttl) * 100 : 100
  const copy = async () => {
    if (item.text && (await copyText(item.text))) {
      setCopied(true)
      buzz(12)
    }
  }
  // Best effort: clear the clipboard when a copied secret disappears.
  useEffect(() => {
    if (item.state === "gone" && copied) navigator.clipboard?.writeText("").catch(() => {})
  }, [item.state, copied])

  if (item.state === "gone") {
    return (
      <div className={cn("flex w-fit items-center gap-2 rounded-[20px] border border-dashed px-3.5 py-2.5 text-sm text-muted-foreground", out ? "self-end rounded-br-md" : "self-start rounded-bl-md")}>
        <Shape shape="gem" size={14} /> Secret disappeared
      </div>
    )
  }

  if (out) {
    return (
      <div className="flex w-full max-w-[300px] flex-col gap-2 self-end rounded-[20px] rounded-br-md bg-[#111] p-3.5 text-white">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <KeyRoundIcon className="size-4" /> Secret sent
        </span>
        <span className="tabular text-lg tracking-[0.3em]" aria-label="Hidden">••••••••</span>
        <span className="text-xs text-white/70" aria-live="polite">
          {item.state === "open" ? `Opened · disappears in ${left} s` : `Not opened yet · disappears ${ttlLabel(item.ttl)} after they open it`}
        </span>
        {item.state === "open" && (
          <span className="h-1 overflow-hidden rounded-full bg-white/15" aria-hidden>
            <span className="block h-full rounded-full bg-white transition-[width] duration-300 ease-linear" style={{ width: `${pct}%` }} />
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-[320px] flex-col gap-3 self-start rounded-[20px] rounded-bl-md bg-lavender p-3.5 text-lavender-foreground">
      <span className="flex items-center gap-2 text-sm font-semibold">
        <KeyRoundIcon className="size-4" /> {item.state === "open" ? "Secret" : `Secret from ${peerName ?? "them"}`}
      </span>
      {item.state === "sealed" ? (
        <>
          <span className="tabular text-lg tracking-[0.3em]" aria-label="Hidden">••••••••</span>
          <span className="text-xs opacity-80">Disappears {ttlLabel(item.ttl)} after you open it.</span>
          <Button size="sm" className="h-9 w-fit pointer-coarse:h-11" onClick={() => setAsk(true)}>
            <EyeIcon /> Reveal
          </Button>
          <AlertDialog open={ask} onOpenChange={setAsk}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Make sure no one is around you</AlertDialogTitle>
                <AlertDialogDescription>
                  This secret shows once and disappears {ttlLabel(item.ttl)} after you open it. Check that no one can see your screen.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Not now</AlertDialogCancel>
                <AlertDialogAction onClick={() => engine.revealSecret(item.id)}>Reveal now</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : (
        <>
          <code translate="no" className="rounded-xl bg-white px-3 py-2.5 font-mono text-[15px] break-all text-foreground select-all">{item.text}</code>
          <div className="flex items-center gap-3">
            <Button size="sm" variant="white" className="h-9 text-foreground pointer-coarse:h-11" onClick={copy}>
              {copied ? <CheckIcon className="text-mint-strong" /> : <CopyIcon />} {copied ? "Copied" : "Copy"}
            </Button>
            <span className="tabular ml-auto text-sm font-semibold" aria-live="off">
              {left} s
            </span>
          </div>
          <span className="h-1.5 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-label="Time before the secret disappears" aria-valuemin={0} aria-valuemax={item.ttl} aria-valuenow={left}>
            <span className={cn("block h-full rounded-full transition-[width] duration-300 ease-linear", left <= 5 ? "bg-rose-foreground" : "bg-lavender-foreground")} style={{ width: `${pct}%` }} />
          </span>
        </>
      )}
    </div>
  )
}

/**
 * Reactions: hover (desktop) or long-press (touch) to open a picker; double-click / double-tap for a quick ❤️.
 * Your reaction and theirs show as small chips under the bubble.
 */
function Reactable({ item, engine, out, children }: { item: TextItem | FileItem; engine: ShareHatSession; out: boolean; children: (extra: React.ReactNode) => React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const press = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const pick = (e: string) => {
    engine.react(item.id, e)
    buzz(8)
    setOpen(false)
  }
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", esc)
    return () => (document.removeEventListener("pointerdown", close), document.removeEventListener("keydown", esc))
  }, [open])
  const chips = [item.myReaction, item.peerReaction, ...Object.values(item.reactions ?? {})].filter(Boolean) as string[]
  const grouped = chips.reduce<Record<string, number>>((a, e) => ((a[e] = (a[e] ?? 0) + 1), a), {})
  const cancel = () => press.current && clearTimeout(press.current)
  const button = (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      aria-label="React"
      aria-expanded={open}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-current opacity-60 transition hover:bg-black/5 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/30 active:scale-90 pointer-coarse:hidden",
        !open && "pointer-fine:opacity-0 pointer-fine:group-hover/react:opacity-60"
      )}
    >
      <SmilePlusIcon className="size-4" />
    </button>
  )
  return (
    <div ref={wrap} className={cn("group/react relative flex w-full flex-col", out ? "items-end" : "items-start")}>
      <div
        className={cn("flex w-full flex-col pointer-coarse:select-none [-webkit-touch-callout:none]", out ? "items-end" : "items-start")}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest("button, a, code")) return
          pick("❤️")
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "touch" || (e.target as HTMLElement).closest("button, a")) return
          press.current = setTimeout(() => setOpen(true), 420)
        }}
        onPointerUp={cancel}
        onPointerMove={cancel}
        onPointerCancel={cancel}
      >
        {children(button)}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Pick a reaction"
            initial={{ opacity: 0, scale: 0.6, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: 4 }}
            transition={pop}
            style={{ transformOrigin: out ? "100% 100%" : "0% 100%" }}
            className={cn("absolute bottom-full z-30 mb-1.5 flex gap-0.5 rounded-full border bg-background p-1 shadow-[0_12px_32px_-12px_rgba(17,17,17,.35)]", out ? "right-0" : "left-0")}
          >
            {REACTIONS.map((e, i) => (
              <motion.button
                key={e}
                type="button"
                role="menuitem"
                aria-label={`React ${e}`}
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ ...pop, delay: i * 0.025 }}
                whileHover={{ scale: 1.3, y: -3 }}
                whileTap={{ scale: 0.85 }}
                onClick={() => pick(e)}
                className={cn("flex size-9 items-center justify-center rounded-full text-xl leading-none outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30", item.myReaction === e && "bg-muted")}
              >
                {e}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {chips.length > 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={pop} className={cn("relative z-10 -mt-2 flex gap-1", out ? "mr-2" : "ml-2")}>
            {Object.entries(grouped).map(([e, n]) => (
              <motion.button
                key={e}
                layout
                type="button"
                onClick={() => pick(e)}
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={pop}
                aria-label={`${e} reaction${n > 1 ? "s" : ""}${item.myReaction === e ? ", yours. Tap to remove" : ""}`}
                className={cn("flex h-6 items-center gap-0.5 rounded-full border-2 border-background px-1.5 text-sm leading-none shadow-xs", item.myReaction === e ? "bg-lavender" : "bg-muted")}
              >
                {e}
                {n > 1 && <span className="tabular text-[11px] font-semibold">{n}</span>}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const URL_RE = /https?:\/\/[^\s<>"')]+/i
function firstUrl(text: string) {
  const m = URL_RE.exec(text)
  if (!m) return null
  try {
    const u = new URL(m[0])
    return u.protocol === "http:" || u.protocol === "https:" ? u : null
  } catch {
    return null
  }
}
const TILE = ["#E2D3FF", "#CFF0DA", "#FFD5C2", "#D3E3FF", "#FFD98A", "#FFCDD3"]

/**
 * A link card built from the address alone (no page fetch), so links never pass through our server.
 */
function LinkCard({ url, out }: { url: URL; out: boolean }) {
  const host = url.hostname.replace(/^www\./, "")
  const path = (url.pathname + url.search).replace(/\/$/, "")
  const tile = TILE[[...host].reduce((a, c) => a + c.charCodeAt(0), 0) % TILE.length]
  return (
    <a
      href={url.href}
      target="_blank"
      rel="noreferrer noopener"
      className={cn("clear-both mt-2 mb-0.5 flex w-full min-w-[220px] items-center gap-3 rounded-2xl p-2 pr-3 whitespace-normal no-underline transition hover:-translate-y-0.5", out ? "bg-white/10 text-white hover:bg-white/15" : "bg-background text-foreground shadow-xs")}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-lg font-semibold text-black/80 uppercase" style={{ background: tile }} aria-hidden>
        {host[0]}
      </span>
      <span className="min-w-0 flex-1">
        <span translate="no" className="block truncate text-sm font-semibold">{host}</span>
        <span className={cn("block truncate text-xs", out ? "text-white/70" : "text-muted-foreground")}>{path || "Open link"}</span>
      </span>
      <ExternalLinkIcon className={cn("size-4 shrink-0", out ? "text-white/70" : "text-muted-foreground")} aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

const isImageItem = (i: TimelineItem): i is FileItem =>
  i.kind === "file" && i.state === "done" && !!i.url && isPreviewImage(i.mime) && i.size < 40 * 1024 * 1024
/** Two or more finished photos in a row from the same sender, within 2 minutes, form a gallery. */
function galleryAt(list: TimelineItem[], i: number): FileItem[] | "skip" | null {
  const it = list[i]
  if (!isImageItem(it)) return null
  const fits = (a: FileItem, b: TimelineItem) => isImageItem(b) && b.dir === a.dir && b.from === a.from && Math.abs(b.ts - a.ts) < 120_000
  if (i > 0 && fits(it, list[i - 1])) return "skip"
  const run = [it]
  for (let j = i + 1; j < list.length && fits(run[run.length - 1], list[j]); j++) run.push(list[j] as FileItem)
  return run.length >= 2 ? run : null
}

function Gallery({ items, engine, out }: { items: FileItem[]; engine: ShareHatSession; out: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [broken, setBroken] = useState<Set<string>>(new Set())
  const show = items.slice(0, 4)
  const extra = items.length - show.length
  const saveAll = async () => {
    setBusy(true)
    try {
      await saveAllAsZip(items, `ShareHat-photos-${items.length}.zip`)
      if (!out) items.forEach((i) => engine.markSaved(i.id))
      buzz(10)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={cn("flex w-full max-w-[340px] flex-col gap-2 rounded-[20px] p-1.5", out ? "self-end rounded-br-md bg-sky" : "self-start rounded-bl-md bg-mint")}>
      <div className={cn("grid gap-1.5", show.length === 2 ? "grid-cols-2" : "grid-cols-2")}>
        {show.map((it, i) => (
          <button
            key={it.id}
            type="button"
            onClick={() => setOpen(i)}
            className={cn("relative overflow-hidden rounded-2xl bg-white/60 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40", show.length === 3 && i === 0 && "col-span-2")}
            aria-label={`Open ${it.name}`}
          >
            {broken.has(it.id) ? (
              <span className={cn("flex w-full flex-col items-center justify-center gap-1.5 p-2 text-xs text-foreground", show.length === 3 && i === 0 ? "aspect-[2/1]" : "aspect-square")}>
                <FileTypeIcon name={it.name} mime={it.mime} size={36} />
                <span translate="no" className="max-w-full truncate">{it.name}</span>
              </span>
            ) : (
              <img src={it.url} alt="" onError={() => setBroken((b) => new Set(b).add(it.id))} className={cn("w-full object-cover transition-transform duration-300 hover:scale-105", show.length === 3 && i === 0 ? "aspect-[2/1]" : "aspect-square")} loading="lazy" />
            )}
            {i === 3 && extra > 0 && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-2xl font-semibold text-white">+{extra}</span>}
          </button>
        ))}
      </div>
      <div className={cn("flex items-center justify-between gap-2 px-1.5 pb-0.5 text-[13px]", out ? "text-sky-foreground" : "text-mint-foreground")}>
        <span className="font-medium">{items.length} photos</span>
        <Button size="sm" variant="white" className="h-8 text-xs text-foreground pointer-coarse:h-10" onClick={saveAll} disabled={busy}>
          <DownloadIcon className="size-3.5" /> {busy ? "Zipping…" : out ? "Save all" : "Save all"}
        </Button>
      </div>
      {open !== null && <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} onSave={(i) => !out && engine.markSaved(i.id)} />}
    </div>
  )
}

/** Full-screen photo viewer: arrows, swipe, keyboard, Save. */
function Lightbox({ items, index, onIndex, onClose, onSave }: { items: FileItem[]; index: number; onIndex: (i: number) => void; onClose: () => void; onSave: (i: FileItem) => void }) {
  const it = items[index]
  const startX = useRef<number | null>(null)
  const go = (d: number) => onIndex((index + d + items.length) % items.length)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowRight") go(1)
      if (e.key === "ArrowLeft") go(-1)
    }
    document.addEventListener("keydown", key)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", key)
      document.body.style.overflow = prev
    }
  })
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${index + 1} of ${items.length}: ${it.name}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white"
      onPointerDown={(e) => (startX.current = e.clientX)}
      onPointerUp={(e) => {
        if (startX.current === null) return
        const dx = e.clientX - startX.current
        startX.current = null
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
    >
      <div className="flex items-center justify-between gap-3 p-3">
        <span className="tabular text-sm text-white/80">
          {index + 1} / {items.length} · <span translate="no">{it.name}</span>
        </span>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="white" className="h-9 text-foreground" onClick={() => onSave(it)}>
            <a href={it.url} download={it.name}>
              <DownloadIcon className="size-4" /> Save
            </a>
          </Button>
          <Button size="icon-sm" variant="white" className="size-9 text-foreground" onClick={onClose} aria-label="Close">
            <XIcon />
          </Button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.img key={it.id} src={it.url} alt={it.name} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="max-h-full max-w-full rounded-xl object-contain select-none" draggable={false} />
        </AnimatePresence>
        {items.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-3 flex size-11 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
              <ChevronLeftIcon />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-3 flex size-11 items-center justify-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25">
              <ChevronRightIcon />
            </button>
          </>
        )}
      </div>
    </motion.div>
  )
}
