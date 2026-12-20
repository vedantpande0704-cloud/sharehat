import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, lazy, Suspense } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUpIcon, BarChart3Icon, EyeIcon, EyeOffIcon, FileIcon, FolderIcon, KeyRoundIcon, MicIcon, PaperclipIcon, PencilLineIcon, ShieldCheckIcon, XIcon } from "lucide-react"
import { RecordBar, useVoiceRecorder } from "./Extras"
import { ensureMediaAccess } from "@/lib/mediaAccess"
const DoodleDialog = lazy(() => import("./ExtrasDialogs").then((m) => ({ default: m.DoodleDialog })))
const PollDialog = lazy(() => import("./ExtrasDialogs").then((m) => ({ default: m.PollDialog })))
import { readDroppedFolders, zipFolder } from "@/lib/zip"
import { track } from "@/lib/track"
import { checkMessage, type Verdict } from "@/lib/moderation"
import { FileTypeIcon } from "./FileTypeIcon"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { formatBytes, isOtp, type ShareHatSession } from "@/session/engine"
import { cn } from "@/lib/utils"

export function Composer({ engine, connected, compact, className }: { engine: ShareHatSession; connected: boolean; compact?: boolean; className?: string }) {
  const { drafts, prefill } = useSyncExternalStore(engine.subscribe, engine.getSnapshot)
  const [text, setText] = useState("")
  // Secret mode: a one-time password/PIN that disappears after the other side opens it.
  const [secret, setSecret] = useState(false)
  const [secretText, setSecretText] = useState("")
  const [ttl, setTtl] = useState<30 | 60>(30)
  const [peek, setPeek] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState(false)
  const [doodle, setDoodle] = useState(false)
  const [poll, setPoll] = useState(false)
  const [flung, setFlung] = useState<string | null>(null)
  // Voice notes and doodles go straight out when connected; otherwise they wait as attachments.
  const sendNow = (f: File) => {
    const err = engine.state.status === "connected" ? engine.sendFile(f) : engine.addDrafts([f])
    if (err) toast(err)
  }
  const voice = useVoiceRecorder((f) => (track("voice-note"), sendNow(f)))
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (!menu) return
    const close = (e: PointerEvent) => !formRef.current?.contains(e.target as Node) && setMenu(false)
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false)
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", esc)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("keydown", esc)
    }
  }, [menu])
  const attachFolder = async (list: FileList | null) => {
    engine.setActivity(null)
    if (!list?.length) return
    const files = Array.from(list).map((f) => ({ file: f, path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name }))
    const name = files[0].path.split("/")[0] || "Folder"
    const t = toast.loading(`Zipping ${name}…`)
    try {
      track("folder")
      const zip = await zipFolder(files, name)
      const err = engine.addDrafts([zip])
      toast.dismiss(t)
      if (err) toast(err)
    } catch {
      toast.dismiss(t)
      toast("Couldn’t read that folder")
    }
  }
  const area = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  // Clue only: if the message is just a 4–8 digit code, offer to send it as an OTP. The sender decides.
  const looksOtp = !secret && drafts.length === 0 && isOtp(text)
  // Guidelines check on this device before sending (the server never sees messages). Cleared as soon as they edit.
  const [held, setHeld] = useState<Verdict | null>(null)
  useEffect(() => setHeld(null), [text, secret])
  // Text from the Share menu lands in the box once.
  useEffect(() => {
    if (!prefill) return
    setText((t) => (t ? `${t}\n${prefill}` : prefill))
    engine.setPrefill("")
  }, [prefill, engine])
  const has = secret ? !!secretText.trim() : !!text.trim() || drafts.length > 0
  // Grow with the text, Telegram-style, up to ~5 lines.
  useLayoutEffect(() => {
    const el = area.current
    if (!el || el.tagName !== "TEXTAREA") return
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
  const send = (asOtp = false, anyway = false) => {
    if (!has) return
    if (!secret && text.trim()) {
      const v = checkMessage(text).verdict
      if (v === "block" || (v === "warn" && !anyway)) {
        setHeld(v)
        track(v === "block" ? "msg-blocked" : "msg-warned")
        return
      }
    }
    if (secret) {
      const err = engine.sendSecret(secretText, ttl)
      if (err) return void toast(err)
      setSecretText("")
      setPeek(false)
      setSecret(false)
      return
    }
    if (text.trim()) engine.sendText(text, { otp: asOtp })
    setText("")
    engine.setActivity(null)
    const err = engine.sendDrafts()
    if (err) toast(err)
    if ("vibrate" in navigator && matchMedia("(pointer: coarse)").matches) navigator.vibrate(6)
    area.current?.focus()
  }
  return (
    <form
      ref={formRef}
      data-snowcap=""
      className={cn("relative flex flex-col gap-1.5 rounded-[26px] p-1.5 transition-[background-color,box-shadow] duration-300 focus-within:shadow-[0_0_0_3px_rgba(17,17,17,.08)]", secret ? "bg-[#111] text-white" : "bg-muted", className)}
      onSubmit={(e) => {
        e.preventDefault()
        send(false)
      }}
    >
      <AnimatePresence initial={false}>
        {secret && (
          <motion.div key="secret" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex flex-wrap items-center gap-2 overflow-hidden px-2 pt-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <KeyRoundIcon className="size-3.5" /> Secret · disappears after they open it
            </span>
            <div role="radiogroup" aria-label="Disappears after" className="ml-auto flex rounded-full bg-white/10 p-0.5">
              {([30, 60] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={ttl === t} onClick={() => setTtl(t)} className={cn("h-7 rounded-full px-3 text-xs font-semibold transition pointer-coarse:h-9", ttl === t ? "bg-white text-[#111]" : "text-white/70 hover:text-white")}>
                  {t === 30 ? "30 s" : "1 min"}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {held && (
          <motion.div key="held" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden" role="alert">
            <div className={cn("mx-1 mt-1 flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2.5 text-sm", held === "block" ? "bg-rose text-rose-foreground" : "bg-peach text-peach-foreground")}>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{held === "block" ? "This message breaks ShareHat’s guidelines" : "This might come across as offensive"}</span>
                <span className="block text-xs opacity-80">{held === "block" ? "Explicit or abusive messages can’t be sent. Please edit it." : "Edit it, or send it anyway."}</span>
              </span>
              {held === "warn" && (
                <span className="flex gap-1.5">
                  <Button type="button" size="sm" variant="white" className="h-8 px-3 text-xs pointer-coarse:h-10" onClick={() => (setHeld(null), area.current?.focus())}>
                    Edit
                  </Button>
                  <Button type="button" size="sm" className="h-8 px-3 text-xs pointer-coarse:h-10" onClick={() => send(false, true)}>
                    Send anyway
                  </Button>
                </span>
              )}
            </div>
          </motion.div>
        )}
        {looksOtp && !held && (
          <motion.div key="otp" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden" role="status">
            <div className="flex flex-wrap items-center gap-2 px-2 pt-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium">
                <ShieldCheckIcon className="size-3.5" /> Looks like a one-time code
              </span>
              <span className="ml-auto flex gap-1.5">
                <Button type="button" size="sm" className="h-8 px-3 text-xs pointer-coarse:h-10" onClick={() => send(true)}>
                  Send as OTP
                </Button>
                <Button type="button" size="sm" variant="white" className="h-8 px-3 text-xs pointer-coarse:h-10" onClick={() => send(false)}>
                  Send as text
                </Button>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {!secret && drafts.length > 0 && (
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
                  exit={flung === d.id ? { opacity: 0, y: -240, scale: 0.85, rotate: -4, transition: { duration: 0.35, ease: [0.3, 0, 0.2, 1] } } : { opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  drag={connected ? "y" : false}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0.9, bottom: 0.05 }}
                  dragSnapToOrigin
                  whileDrag={{ scale: 1.04, rotate: -1.5, boxShadow: "0 14px 30px -12px rgba(17,17,17,.35)" }}
                  onDragEnd={(_, info) => {
                    if (info.offset.y < -70 || info.velocity.y < -550) {
                      setFlung(d.id)
                      requestAnimationFrame(() => {
                        const err = engine.sendDraft(d.id)
                        if (err) toast(err)
                        if ("vibrate" in navigator) navigator.vibrate?.(12)
                      })
                    }
                  }}
                  aria-description={connected ? "Flick up to send just this file" : undefined}
                  className="relative flex w-56 cursor-grab touch-pan-x active:cursor-grabbing max-w-[75vw] shrink-0 items-center gap-2.5 rounded-2xl bg-background p-2 pr-9 shadow-xs"
                >
                  {d.preview ? (
                    <img src={d.preview} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <FileTypeIcon name={d.file.name} mime={d.file.type} size={40} />
                  )}
                  <span className="min-w-0">
                    <span translate="no" className="block truncate text-[13px] font-medium" title={d.file.name}>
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
      {!secret && drafts.length > 0 && connected && <p className="-mt-0.5 px-2 text-[11px] text-muted-foreground">Flick a file up to send just that one</p>}
      {voice.recording ? (
        <div className="flex items-center gap-2">
          <RecordBar seconds={voice.seconds} level={voice.level} onCancel={voice.cancel} onSend={voice.send} compact={compact} />
        </div>
      ) : (
      <div className="relative flex items-end gap-2">
        <AnimatePresence>
          {menu && !secret && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
              className="absolute bottom-full left-0 z-30 mb-2 flex flex-col gap-0.5 rounded-2xl border bg-background p-1.5 text-foreground shadow-[0_12px_32px_-12px_rgba(17,17,17,.35)]"
              style={{ transformOrigin: "0% 100%" }}
            >
              {[
                { label: "Files or photos", icon: <FileIcon className="size-4" />, act: () => fileRef.current?.click(), picker: true },
                { label: "A whole folder", icon: <FolderIcon className="size-4" />, act: () => folderRef.current?.click(), picker: true },
                { label: "Doodle", icon: <PencilLineIcon className="size-4" />, act: () => setDoodle(true) },
                { label: "Poll", icon: <BarChart3Icon className="size-4" />, act: () => (connected ? setPoll(true) : toast("Polls send once a device is connected.")) },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenu(false)
                    if (o.picker) {
                      engine.setActivity("choosing")
                      // The picker gives no "cancelled" event; the window regaining focus means it closed.
                      window.addEventListener("focus", () => setTimeout(() => engine.setActivity(null), 300), { once: true })
                    }
                    o.act()
                  }}
                  className="flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap hover:bg-muted pointer-coarse:h-12"
                >
                  {o.icon} {o.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        {!secret && (
        <Button
          type="button"
          variant="white"
          size={compact ? "icon-sm" : "icon"}
          className="pointer-coarse:size-11"
          onClick={() => setMenu((v) => !v)}
          aria-expanded={menu}
          aria-haspopup="menu"
          aria-label="Attach files, a doodle or a poll"
        >
          <PaperclipIcon />
        </Button>
        )}
        <Button
          type="button"
          variant={secret ? "white" : "ghost"}
          size={compact ? "icon-sm" : "icon"}
          className={cn("pointer-coarse:size-11", secret ? "text-[#111]" : "text-muted-foreground")}
          onClick={() => {
            setSecret((v) => !v)
            setPeek(false)
            engine.setActivity(null)
            setTimeout(() => area.current?.focus(), 0)
          }}
          aria-pressed={secret}
          aria-label={secret ? "Cancel secret" : "Send a secret (password or PIN)"}
          title={secret ? "Cancel secret" : "Send a secret"}
        >
          {secret ? <XIcon /> : <KeyRoundIcon />}
        </Button>
        <input ref={fileRef} type="file" multiple hidden onChange={(e) => (attach(e.target.files), (e.target.value = ""))} />
        <input ref={folderRef} type="file" hidden {...({ webkitdirectory: "", directory: "" } as Record<string, string>)} onChange={(e) => (void attachFolder(e.target.files), (e.target.value = ""))} />
        <label htmlFor={id} className="sr-only">
          Message
        </label>
        {secret ? (
          <>
            <input
              ref={area as unknown as React.RefObject<HTMLInputElement>}
              id={id}
              type={peek ? "text" : "password"}
              value={secretText}
              onChange={(e) => setSecretText(e.target.value)}
              placeholder="Password, PIN or secret"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="send"
              className="h-10 min-w-0 flex-1 bg-transparent px-1 text-base text-white outline-none placeholder:text-white/50 md:text-sm"
            />
            <Button type="button" variant="ghost" size={compact ? "icon-sm" : "icon"} className="text-white/70 hover:bg-white/10 hover:text-white pointer-coarse:size-11" onClick={() => setPeek((v) => !v)} aria-pressed={peek} aria-label={peek ? "Hide secret" : "Show secret"}>
              {peek ? <EyeOffIcon /> : <EyeIcon />}
            </Button>
          </>
        ) : (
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
              send(false)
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
        )}
        <AnimatePresence initial={false} mode="popLayout">
          {has && (
            <motion.span key="send" initial={{ scale: 0.4, opacity: 0, rotate: -60 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0, rotate: 60 }} transition={{ type: "spring", stiffness: 600, damping: 28 }} className="flex">
              <Button
                type="submit"
                // Keep focus in the text box: on phones, blurring it brings the bottom menu back and moves this button before the tap lands.
                onPointerDown={(e) => e.preventDefault()}
                onMouseDown={(e) => e.preventDefault()}
                size={compact ? "icon-sm" : "icon"}
                variant={secret ? "white" : "default"}
                className={cn("pointer-coarse:size-11", secret && "text-[#111]")} aria-label={secret ? "Send secret" : drafts.length ? `Send ${drafts.length} file${drafts.length > 1 ? "s" : ""}${text.trim() ? " and message" : ""}` : connected ? "Send" : "Queue message"}>
                <ArrowUpIcon className="size-5" strokeWidth={2.4} />
              </Button>
            </motion.span>
          )}
          {!has && !secret && (
            <motion.span key="mic" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 600, damping: 28 }} className="flex">
              <Button type="button" variant="ghost" size={compact ? "icon-sm" : "icon"} className="text-muted-foreground pointer-coarse:size-11" onClick={() => void ensureMediaAccess("microphone").then((ok) => ok && voice.start())} aria-label="Record a voice note" title="Record a voice note">
                <MicIcon />
              </Button>
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      )}
      <Suspense fallback={null}>
        {doodle && <DoodleDialog open={doodle} onOpenChange={setDoodle} onSend={(f) => (track("doodle"), sendNow(f))} />}
        {poll && <PollDialog open={poll} onOpenChange={setPoll} engine={engine} />}
      </Suspense>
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
        void readDroppedFolders(e.dataTransfer.items).then(async ({ folders, loose }) => {
          const zips: File[] = []
          for (const f of folders) {
            const t = toast.loading(`Zipping ${f.name}…`)
            try {
              zips.push(await zipFolder(f.files, f.name))
            } finally {
              toast.dismiss(t)
            }
          }
          const all = [...loose, ...zips]
          const err = all.length ? engine.addDrafts(all) : null
          if (err) toast(err)
        })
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
