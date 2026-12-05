import { io, type Socket } from "socket.io-client"
import { myProfile, profileFromString, sanitizeProfile, type Profile } from "@/lib/identity"
import { describeThisDevice } from "@/lib/device"

/*
 * ShareHat session engine.
 *
 * One object owns the whole session: the signaling socket, the WebRTC peer
 * connection, the data channel, the message queue and file transfers. It has
 * no UI; React (web app and extension) subscribes to its state snapshot.
 *
 * Every state the UI can show maps to a real protocol state here, so the
 * interface can never claim a connection the network doesn't have.
 */

export const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024 // 2 GB
const CHUNK_SIZE = 64 * 1024
const BUFFER_HIGH = 1024 * 1024 // pause sending above 1 MB buffered
const BUFFER_LOW = 256 * 1024 // resume below 256 KB
const CONNECT_TIMEOUT_MS = 30_000
const HEARTBEAT_MS = 3_000
const HEARTBEAT_DEAD_MS = 10_000
const PROBE_MS = 4_000
const ACTIVITY_REFRESH_MS = 3_000
const ACTIVITY_EXPIRE_MS = 6_000
const PROGRESS_EMIT_MS = 120

export type Status =
  | "offline" // can't reach the server
  | "starting" // socket connecting / room being created
  | "waiting" // own room open, no device yet
  | "joining" // asked to join someone's room
  | "connecting" // devices paired, opening the WebRTC channel
  | "connected"
  | "failed" // 30 s passed without a channel
  | "ended"

export type JoinErrorReason = "invalid" | "not-found" | "expired" | "ended" | "full" | "own-room" | "rate-limited"
export type EndReason = "you-ended" | "ended-by-peer" | "host-left" | "expired"

export interface TextItem {
  kind: "text"
  id: string
  dir: "in" | "out"
  text: string
  ts: number
  state: "queued" | "delivered" | "received"
  copied?: boolean
  /** The sender confirmed this is a one-time code: shown as an OTP card on both sides. */
  otp?: boolean
  myReaction?: string
  peerReaction?: string
  /** The sender's id for an incoming message (used for seen/copied receipts). */
  rid?: string
  /** Outgoing: the other side has seen it / copied it. */
  seen?: boolean
  peerCopied?: boolean
}
export interface FileItem {
  kind: "file"
  id: string
  dir: "in" | "out"
  name: string
  size: number
  mime: string
  ts: number
  state: "queued" | "sending" | "receiving" | "done" | "cancelled" | "failed"
  bytes: number
  bytesPerSec: number
  url?: string
  saved?: boolean
  seen?: boolean
  peerSaved?: boolean
  myReaction?: string
  peerReaction?: string
}
export interface SystemItem {
  kind: "system"
  id: string
  ts: number
  tone: "join" | "leave" | "info"
  text: string
}
/**
 * A one-time secret (password, PIN). Incoming: sealed until revealed, then wiped after `ttl` seconds.
 * Outgoing: we never keep the text; we only track whether they opened it.
 */
export interface SecretItem {
  kind: "secret"
  id: string
  dir: "in" | "out"
  ts: number
  ttl: 30 | 60
  state: "sealed" | "open" | "gone"
  text?: string
  openedAt?: number
  /** Incoming: the sender's id, for opened/gone notices. */
  rid?: string
  seen?: boolean
}
export type TimelineItem = TextItem | FileItem | SystemItem | SecretItem
export type Activity = "typing" | "choosing" | "dragging"
export interface Draft {
  id: string
  file: File
  /** Thumbnail for images. */
  preview?: string
}
/** Privacy: share typing/activity/away/copied/saved; send and show read receipts. */
export interface Prefs {
  activity: boolean
  receipts: boolean
}

export interface SessionState {
  status: Status
  role: "host" | "guest" | null
  roomCode: string
  expiresAt: number | null
  route: "direct" | "relay" | null
  peerName: string | null
  /** The other side's fun name + avatar. */
  peerProfile: Profile | null
  /** We have been connected to someone in this room (keep the chat on screen if it drops). */
  everConnected: boolean
  /** What the other person is doing right now, Telegram-style. */
  peerActivity: Activity | null
  peerAway: boolean
  prefs: Prefs
  /** Files attached in the message box, waiting for Send. */
  drafts: Draft[]
  /** When the other person last nudged us (drives the shake). */
  nudgedAt: number
  items: TimelineItem[]
  joinError: { code: string; reason: JoinErrorReason } | null
  endReason: EndReason | null
  /** The peer dropped but the room is still open (host side). */
  peerLeft: string | null
  /** Joined from an invite link / QR, so the join screen leads. */
  joinedFromLink: boolean
  /** Code we're trying to join right now. */
  joiningCode: string
}

export interface EngineOptions {
  serverUrl: string // "" = same origin
  initialRoom?: string | null
  /** Extension: open a fresh room automatically after a session ends. */
  autoRestart?: boolean
  onTextReceived?: (text: string, item: TextItem) => void
  onFileReceived?: (item: FileItem) => void
  onPeerJoined?: (name: string) => void
}

type Listener = () => void

interface OutgoingTransfer {
  id: string
  file: File
  offset: number
  cancelled: boolean
}
interface IncomingTransfer {
  id: string
  chunks: ArrayBuffer[]
  received: number
  size: number
  name: string
  mime: string
  endSeen: boolean
}

const uid = () => Math.random().toString(36).slice(2, 10)

export class ShareHatSession {
  private opts: EngineOptions
  private socket: Socket | null = null
  private pc: RTCPeerConnection | null = null
  private dc: RTCDataChannel | null = null
  private iceConfig: RTCConfiguration | null = null
  private pendingIce: RTCIceCandidateInit[] = []
  private listeners = new Set<Listener>()
  private token = ""
  private lastNudge = 0
  private lastNudgeIn = 0
  private myActivity: Activity | null = null
  private activitySentAt = 0
  private meAway = false
  private seenSent = new Set<string>()
  private activityTimer: ReturnType<typeof setTimeout> | null = null
  private restoring = false
  private heartbeat: ReturnType<typeof setInterval> | null = null
  private lastSeen = 0
  private onVisible: (() => void) | null = null
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private pendingJoin: string | null = null
  private ownRoom = ""
  private sendQueue: OutgoingTransfer[] = []
  private sending: OutgoingTransfer | null = null
  private incoming: IncomingTransfer | null = null
  private lastProgressEmit = 0
  private destroyed = false

  state: SessionState = {
    status: "starting",
    role: null,
    roomCode: "",
    expiresAt: null,
    route: null,
    peerName: null,
    peerProfile: null,
    everConnected: false,
    peerActivity: null,
    peerAway: false,
    prefs: loadPrefs(),
    drafts: [],
    nudgedAt: 0,
    items: [],
    joinError: null,
    endReason: null,
    peerLeft: null,
    joinedFromLink: false,
    joiningCode: "",
  }

  constructor(opts: EngineOptions) {
    this.opts = opts
  }

  // ───────────────────────── subscription (useSyncExternalStore) ─────────────
  subscribe = (fn: Listener) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getSnapshot = () => this.state

  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch }
    const st = this.state
    if (st.roomCode && st.role && this.token && st.status !== "ended") saveSeat({ code: st.roomCode, role: st.role, token: this.token, everConnected: st.everConnected })
    else if (st.status === "ended") clearSeat()
    this.listeners.forEach((l) => l())
  }
  private updateItem<T extends TimelineItem>(id: string, patch: Partial<T>) {
    this.set({ items: this.state.items.map((it) => (it.id === id ? ({ ...it, ...patch } as T) : it)) })
  }
  private push(item: TimelineItem) {
    this.set({ items: [...this.state.items, item] })
  }

  // ───────────────────────── lifecycle ───────────────────────────────────────
  start() {
    const url = this.opts.serverUrl || undefined
    const socket = io(url as string, { transports: ["websocket", "polling"] })
    this.socket = socket

    socket.on("connect", () => {
      if (this.state.status === "offline") this.set({ status: "starting" })
      // Back after a network blip: take our seat in the same room again.
      if (this.state.roomCode) {
        if (this.state.status !== "ended") this.resume()
        return
      }
      const room = this.opts.initialRoom?.trim().toUpperCase()
      const seat = !room ? loadSeat() : null
      if (seat) {
        // This tab was in a room a moment ago (reloaded, or the phone discarded it): go back to the same device.
        this.token = seat.token
        this.restoring = true
        if (seat.role === "host") this.ownRoom = seat.code
        this.set({ role: seat.role, roomCode: seat.code, everConnected: seat.everConnected })
        this.resume()
      } else if (room) {
        this.set({ joinedFromLink: true })
        this.join(room)
      } else {
        socket.emit("create-room")
      }
    })
    socket.on("connect_error", () => {
      if (!this.state.roomCode) this.set({ status: "offline" })
    })

    socket.on("room-created", (code: string, meta?: { expiresAt?: number; token?: string }) => {
      this.teardownPeer()
      this.ownRoom = code
      this.token = meta?.token ?? ""
      this.set({
        status: "waiting",
        role: "host",
        roomCode: code,
        expiresAt: meta?.expiresAt ?? Date.now() + 30 * 60_000,
        route: null,
        peerName: null,
        peerProfile: null,
        everConnected: false,
        endReason: null,
        peerLeft: null,
      })
    })

    socket.on("session-error", () => this.set({ status: "offline" }))

    // Servers before v3 send "room-full" for every join problem.
    socket.on("room-full", () => socket.listeners("join-error")[0]?.({ code: this.pendingJoin ?? "", reason: "not-found" }))

    socket.on("join-error", (err: { code: string; reason: JoinErrorReason }) => {
      this.pendingJoin = null
      this.set({
        joinError: err,
        joiningCode: "",
        status: this.ownRoom ? "waiting" : "ended",
        role: this.ownRoom ? "host" : null,
        roomCode: this.ownRoom,
      })
    })

    socket.on("device-connected", async (info: { roomCode: string; expiresAt?: number; token?: string; renegotiate?: boolean }) => {
      if (info.token) this.token = info.token
      this.restoring = false
      // Only a signaling link blipped and the direct channel is still fine: nothing to do.
      if (info.renegotiate === false && this.dc?.readyState === "open" && this.state.status === "connected") return
      if (this.dc) this.teardownPeer(true)
      const asGuest = this.pendingJoin && info.roomCode === this.pendingJoin
      if (asGuest) {
        // Our own empty room is no longer needed once we're in theirs.
        if (this.ownRoom) socket.emit("end-room", this.ownRoom)
        this.ownRoom = ""
        this.pendingJoin = null
        this.set({ role: "guest", roomCode: info.roomCode, joinError: null, joiningCode: "" })
      }
      this.set({ status: "connecting", expiresAt: info.expiresAt ?? this.state.expiresAt, peerLeft: null })
      this.armWatchdog()
      if (this.state.role === "host") await this.makeOffer()
    })

    socket.on("webrtc-offer", async (data: { offer: RTCSessionDescriptionInit }) => {
      if (this.state.role !== "guest" || !data?.offer) return
      try {
        const pc = await this.createPeer()
        pc.ondatachannel = (e) => this.setupChannel(e.channel)
        await pc.setRemoteDescription(data.offer)
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        socket.emit("webrtc-answer", { roomCode: this.state.roomCode, answer: { type: answer.type, sdp: answer.sdp } })
        await this.flushIce()
      } catch {
        this.fail()
      }
    })

    socket.on("webrtc-answer", async (data: { answer: RTCSessionDescriptionInit }) => {
      if (this.state.role !== "host" || !this.pc || !data?.answer) return
      try {
        await this.pc.setRemoteDescription(data.answer)
        await this.flushIce()
      } catch {
        this.fail()
      }
    })

    socket.on("webrtc-ice-candidate", async (data: { candidate: RTCIceCandidateInit }) => {
      if (!data?.candidate) return
      if (this.pc?.remoteDescription) {
        try {
          await this.pc.addIceCandidate(data.candidate)
        } catch {
          /* stale candidate */
        }
      } else {
        this.pendingIce.push(data.candidate)
      }
    })

    socket.on("webrtc-restart", () => {
      if (this.state.role === "host") this.retry()
    })

    socket.on("device-disconnected", () => {
      // Their link to our server dropped. If the direct channel still answers, nothing changes for us.
      if (this.dc?.readyState === "open" && this.state.status === "connected") return this.probe()
      this.peerLost()
    })

    socket.on("room-resumed", (info: { expiresAt?: number }) => {
      this.restoring = false
      this.set({ status: "waiting", expiresAt: info.expiresAt ?? this.state.expiresAt })
      this.clearWatchdog()
    })
    socket.on("resume-failed", (info: { reason?: string }) => {
      this.clearWatchdog()
      if (this.restoring) {
        // The old room is gone; quietly start fresh.
        this.restoring = false
        clearSeat()
        this.ownRoom = ""
        this.resetForNewRoom()
        socket.emit("create-room")
        return
      }
      if (this.state.role === "guest" || info.reason !== "full") this.endLocally(info.reason === "expired" ? "expired" : "host-left")
      else this.set({ status: "failed" })
    })

    // Phones pause tabs in the background; reconnect as soon as the page is visible again.
    if (typeof document !== "undefined") {
      this.onVisible = () => {
        const visible = document.visibilityState === "visible"
        this.setAway(!visible)
        if (visible && this.state.everConnected && this.state.status !== "connected") this.reconnect()
      }
      document.addEventListener("visibilitychange", this.onVisible)
    }

    socket.on("room-ended", (info?: { code?: string; reason?: string }) => {
      if (info?.code && info.code !== this.state.roomCode) return // an old room of ours closing
      const reason: EndReason = info?.reason === "expired" ? "expired" : info?.reason === "host-left" ? "host-left" : "ended-by-peer"
      this.endLocally(reason)
    })
  }

  destroy() {
    this.destroyed = true
    if (this.onVisible) document.removeEventListener("visibilitychange", this.onVisible)
    this.clearWatchdog()
    this.teardownPeer()
    this.revokeUrls()
    this.socket?.removeAllListeners()
    this.socket?.disconnect()
    this.socket = null
    this.listeners.clear()
  }

  // ───────────────────────── public actions ──────────────────────────────────
  newCode() {
    if (this.state.status !== "waiting" && this.state.status !== "ended" && this.state.status !== "failed") return
    if (this.ownRoom) this.socket?.emit("end-room", this.ownRoom)
    this.ownRoom = ""
    this.resetForNewRoom()
    this.socket?.emit("create-room")
  }

  join(raw: string) {
    const code = raw.replace(/[^a-z0-9]/gi, "").toUpperCase()
    if (code.length < 3) {
      this.set({ joinError: { code, reason: "invalid" } })
      return
    }
    if (code === this.ownRoom) {
      this.set({ joinError: { code, reason: "own-room" } })
      return
    }
    this.pendingJoin = code
    this.set({ status: "joining", joinError: null, joiningCode: code })
    this.socket?.emit("join-room", code)
  }

  clearJoinError() {
    if (this.state.joinError) this.set({ joinError: null })
  }

  /** Try the WebRTC handshake again after a failure. */
  retry() {
    if (!this.state.roomCode) return
    this.set({ status: "connecting" })
    this.armWatchdog()
    if (this.state.role === "host") void this.makeOffer()
    else this.socket?.emit("webrtc-restart", this.state.roomCode)
  }

  /** Reconnect to the same device: rejoin the room if needed, then open a fresh direct channel. */
  reconnect() {
    if (!this.state.roomCode || this.state.status === "ended" || this.state.status === "connected") return
    if (!this.socket?.connected) {
      this.set({ status: "connecting" })
      this.socket?.connect()
      return
    }
    this.resume()
  }

  /** Take our seat in the room again. If our direct channel still works, keep it; otherwise ask for a new one. */
  private resume() {
    if (!this.token || !this.state.roomCode) return
    const alive = this.dc?.readyState === "open" && this.state.status === "connected"
    if (!alive) {
      this.teardownPeer(true)
      this.set({ status: "connecting" })
      this.armWatchdog()
    }
    this.socket?.emit("resume-room", { code: this.state.roomCode, token: this.token, renegotiate: !alive })
  }

  /** The other side went away (or the channel broke). Keep the chat and who they were. */
  private peerLost() {
    const name = this.state.peerProfile?.name ?? this.state.peerName ?? "The other device"
    this.teardownPeer(true)
    if (this.state.status === "connected" || this.state.status === "connecting") {
      this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "leave", text: `${name} lost connection` })
    }
    this.setPeerActivity(null)
    this.set({ status: "waiting", route: null, peerLeft: name, peerAway: false })
  }

  endSession() {
    if (this.state.roomCode) this.socket?.emit("end-room", this.state.roomCode)
    this.ownRoom = ""
    this.endLocally("you-ended")
  }

  startNewSession() {
    this.revokeUrls()
    this.resetForNewRoom()
    this.set({ items: [], joinedFromLink: false })
    this.socket?.emit("create-room")
  }

  sendText(raw: string, opts?: { otp?: boolean }) {
    const text = raw.trim()
    if (!text) return
    const open = this.dc?.readyState === "open"
    const otp = !!opts?.otp && isOtp(text)
    const item: TextItem = { kind: "text", id: uid(), dir: "out", text: otp ? otpDigits(text) : text, ts: Date.now(), state: open ? "delivered" : "queued", otp: otp || undefined }
    this.push(item)
    if (open) this.dc!.send(JSON.stringify({ type: "text", id: item.id, text: item.text, otp: otp || undefined }))
  }

  /** Returns an error message for the UI, or null when accepted. */
  sendFile(file: File): string | null {
    if (file.size > MAX_FILE_SIZE) return `${file.name} is ${formatBytes(file.size)}. The limit is 2 GB per file.`
    if (this.state.status !== "connected") return "Files send once a device is connected. Text you type is queued."
    const t: OutgoingTransfer = { id: uid(), file, offset: 0, cancelled: false }
    this.push({
      kind: "file",
      id: t.id,
      dir: "out",
      name: file.name,
      size: file.size,
      mime: file.type,
      ts: Date.now(),
      state: "queued",
      bytes: 0,
      bytesPerSec: 0,
    })
    this.sendQueue.push(t)
    this.pumpQueue()
    return null
  }

  // ── Reactions and nudges ──────────────────────────────────────────────────
  /** React to a message or file (same emoji again removes it). */
  react(id: string, emoji: string) {
    const it = this.state.items.find((i) => i.id === id)
    if (!it || (it.kind !== "text" && it.kind !== "file")) return
    const next = it.myReaction === emoji ? undefined : emoji
    this.updateItem<TextItem | FileItem>(id, { myReaction: next })
    // The other side knows this item by the sender's id: ours for our items, theirs for incoming.
    const ref = it.dir === "out" ? it.id : it.kind === "text" ? it.rid : it.id
    if (ref) this.send({ type: "react", ref, onYours: it.dir === "in", emoji: next ?? null })
  }
  /** Shake the other person's screen (at most once every 4 s). */
  nudge(): boolean {
    if (this.dc?.readyState !== "open" || Date.now() - this.lastNudge < 4000) return false
    this.lastNudge = Date.now()
    this.send({ type: "nudge" })
    this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "info", text: `You nudged ${this.state.peerProfile?.name ?? "them"}` })
    return true
  }

  /** Send a one-time secret that disappears `ttl` seconds after the other person opens it. */
  sendSecret(raw: string, ttl: 30 | 60): string | null {
    const text = raw.trim()
    if (!text) return null
    if (this.dc?.readyState !== "open") return "Secrets send only while connected, so they’re never stored."
    const id = uid()
    this.push({ kind: "secret", id, dir: "out", ts: Date.now(), ttl, state: "sealed" })
    this.send({ type: "secret", id, text: text.slice(0, 2000), ttl })
    return null
  }
  /** Reveal an incoming secret; it wipes itself when the timer ends. */
  revealSecret(id: string) {
    const it = this.state.items.find((i): i is SecretItem => i.kind === "secret" && i.id === id)
    if (!it || it.dir !== "in" || it.state !== "sealed") return
    this.updateItem<SecretItem>(id, { state: "open", openedAt: Date.now() })
    if (it.rid) this.send({ type: "secret-opened", id: it.rid })
    setTimeout(() => this.expireSecret(id), it.ttl * 1000)
  }
  private expireSecret(id: string) {
    const it = this.state.items.find((i): i is SecretItem => i.kind === "secret" && i.id === id)
    if (!it || it.state === "gone") return
    this.updateItem<SecretItem>(id, { state: "gone", text: undefined })
    if (it.rid) this.send({ type: "secret-gone", id: it.rid })
  }

  /** Attach files to the message box. Returns an error for any file that can't be sent. */
  addDrafts(files: File[]): string | null {
    let err: string | null = null
    const add: Draft[] = []
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        err = `${file.name} is ${formatBytes(file.size)}. The limit is 2 GB per file.`
        continue
      }
      const isImage = file.type.startsWith("image/") && file.size < 25 * 1024 * 1024
      add.push({ id: uid(), file, preview: isImage ? URL.createObjectURL(file) : undefined })
    }
    if (add.length) this.set({ drafts: [...this.state.drafts, ...add].slice(0, 20) })
    return err
  }
  removeDraft(id: string) {
    const d = this.state.drafts.find((x) => x.id === id)
    if (d?.preview) URL.revokeObjectURL(d.preview)
    this.set({ drafts: this.state.drafts.filter((x) => x.id !== id) })
  }
  /** Send everything attached. Returns an error if files have to wait for a connection. */
  sendDrafts(): string | null {
    if (!this.state.drafts.length) return null
    if (this.state.status !== "connected") return "Files send once a device is connected. They’ll stay attached."
    let err: string | null = null
    for (const d of this.state.drafts) {
      err = this.sendFile(d.file) ?? err
      if (d.preview) URL.revokeObjectURL(d.preview)
    }
    this.set({ drafts: [] })
    return err
  }

  cancelTransfer(id: string) {
    const q = this.sendQueue.findIndex((t) => t.id === id)
    if (q >= 0) {
      this.sendQueue.splice(q, 1)
      this.updateItem<FileItem>(id, { state: "cancelled" })
      return
    }
    if (this.sending?.id === id) {
      this.sending.cancelled = true
      try {
        this.dc?.send(JSON.stringify({ type: "file-cancel", transferId: id }))
      } catch {
        /* channel closing */
      }
      this.updateItem<FileItem>(id, { state: "cancelled" })
      this.sending = null
      this.pumpQueue()
    }
  }

  markSaved(id: string) {
    const it = this.state.items.find((i) => i.id === id)
    this.updateItem<FileItem>(id, { saved: true })
    if (it?.kind === "file" && it.dir === "in" && !it.saved) this.signal({ type: "saved", id })
  }
  markCopied(id: string) {
    const it = this.state.items.find((i) => i.id === id)
    this.updateItem<TextItem>(id, { copied: true })
    if (it?.kind === "text" && it.dir === "in" && it.rid) this.signal({ type: "copied", id: it.rid })
  }

  // ── Live activity (typing, choosing a file, dropping files), away, receipts ──
  /** Tell the other side what we're doing. Sent on change, and refreshed every few seconds while it lasts. */
  setActivity(kind: Activity | null) {
    const now = Date.now()
    if (kind === this.myActivity && (kind === null || now - this.activitySentAt < ACTIVITY_REFRESH_MS)) return
    this.myActivity = kind
    this.activitySentAt = now
    this.signal({ type: "activity", kind })
  }
  setAway(away: boolean) {
    if (away === this.meAway) return
    this.meAway = away
    if (away) this.setActivity(null)
    this.signal({ type: "presence", away })
  }
  /** Incoming items that are actually on screen. */
  markSeen(ids: string[]) {
    const fresh = ids.filter((id) => !this.seenSent.has(id))
    if (!fresh.length) return
    fresh.forEach((id) => this.seenSent.add(id))
    if (!this.state.prefs.receipts || document.visibilityState !== "visible") return
    const rids = fresh
      .map((id) => this.state.items.find((i) => i.id === id))
      .map((i) => (i?.kind === "text" ? i.rid : i?.kind === "file" ? i.id : undefined))
      .filter((x): x is string => !!x)
    if (rids.length) this.send({ type: "seen", ids: rids })
  }
  setPrefs(patch: Partial<Prefs>) {
    const prefs = { ...this.state.prefs, ...patch }
    savePrefs(prefs)
    this.set({ prefs })
    if (!prefs.activity) {
      this.send({ type: "activity", kind: null })
      this.myActivity = null
    }
  }
  /** Activity-type messages respect the "share activity" setting. */
  private signal(msg: Record<string, unknown>) {
    if (!this.state.prefs.activity && msg.type !== "seen") return
    this.send(msg)
  }
  private send(msg: Record<string, unknown>) {
    if (this.dc?.readyState !== "open") return
    try {
      this.dc.send(JSON.stringify(msg))
    } catch {
      /* closed */
    }
  }
  private setPeerActivity(a: Activity | null) {
    if (this.activityTimer) clearTimeout(this.activityTimer)
    this.activityTimer = a ? setTimeout(() => this.set({ peerActivity: null }), ACTIVITY_EXPIRE_MS) : null
    if (this.state.peerActivity !== a) this.set({ peerActivity: a })
  }

  inviteUrl(origin?: string) {
    const base = (this.opts.serverUrl || origin || window.location.origin).replace(/\/+$/, "")
    // "/?room=" works on every server version (v3 redirects it to /app).
    return this.state.roomCode ? `${base}/?room=${this.state.roomCode}` : ""
  }

  unsavedFiles() {
    return this.state.items.filter((i): i is FileItem => i.kind === "file" && i.dir === "in" && i.state === "done" && !i.saved)
  }

  // ───────────────────────── WebRTC ──────────────────────────────────────────
  private async fetchIce(): Promise<RTCConfiguration> {
    if (this.iceConfig) return this.iceConfig
    try {
      const res = await fetch(`${this.opts.serverUrl}/api/ice-config`)
      this.iceConfig = await res.json()
    } catch {
      this.iceConfig = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] }
    }
    return this.iceConfig!
  }

  private async createPeer() {
    this.teardownPeer(true)
    const pc = new RTCPeerConnection(await this.fetchIce())
    this.pc = pc
    pc.onicecandidate = (e) => {
      if (e.candidate && this.state.roomCode) {
        this.socket?.emit("webrtc-ice-candidate", { roomCode: this.state.roomCode, candidate: e.candidate.toJSON() })
      }
    }
    pc.onconnectionstatechange = () => {
      if (pc !== this.pc) return
      if (pc.connectionState === "failed") this.fail()
    }
    return pc
  }

  private async makeOffer() {
    try {
      const pc = await this.createPeer()
      this.setupChannel(pc.createDataChannel("sharehat", { ordered: true }))
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      this.socket?.emit("webrtc-offer", { roomCode: this.state.roomCode, offer: { type: offer.type, sdp: offer.sdp } })
    } catch {
      this.fail()
    }
  }

  private async flushIce() {
    const list = this.pendingIce
    this.pendingIce = []
    for (const c of list) {
      try {
        await this.pc?.addIceCandidate(c)
      } catch {
        /* ignore */
      }
    }
  }

  private setupChannel(dc: RTCDataChannel) {
    this.dc = dc
    dc.binaryType = "arraybuffer"
    dc.bufferedAmountLowThreshold = BUFFER_LOW

    dc.onopen = () => {
      if (dc !== this.dc) return
      this.clearWatchdog()
      this.set({ status: "connected", everConnected: true, peerLeft: null, peerAway: false })
      this.myActivity = null
      if (this.meAway) this.signal({ type: "presence", away: true })
      this.startHeartbeat()
      dc.send(JSON.stringify({ type: "hello", device: describeThisDevice(), profile: myProfile() }))
      // Flush messages typed before the channel opened.
      const queued = this.state.items.filter((i): i is TextItem => i.kind === "text" && i.state === "queued")
      for (const q of queued) dc.send(JSON.stringify({ type: "text", id: q.id, text: q.text, otp: q.otp || undefined }))
      if (queued.length) {
        const ids = new Set(queued.map((q) => q.id))
        this.set({ items: this.state.items.map((i) => (ids.has(i.id) ? { ...i, state: "delivered" } : i)) as TimelineItem[] })
      }
      void this.detectRoute()
    }
    dc.onclose = () => {
      if (dc !== this.dc) return
      this.failActiveTransfers()
      // Try once on our own; the Reconnect button is there if this doesn't work.
      this.channelDied()
    }
    dc.onmessage = (e) => {
      this.lastSeen = Date.now()
      this.onMessage(e.data)
    }
  }

  /** Heartbeat: a dead channel can look "open" for up to 30 s, so ping and notice drops in ~10 s. */
  private startHeartbeat() {
    this.stopHeartbeat()
    this.lastSeen = Date.now()
    this.heartbeat = setInterval(() => {
      if (this.dc?.readyState !== "open" || this.state.status !== "connected") return
      try {
        this.dc.send(JSON.stringify({ type: "ping" }))
      } catch {
        /* closed */
      }
      if (Date.now() - this.lastSeen > HEARTBEAT_DEAD_MS) this.channelDied()
    }, HEARTBEAT_MS)
  }
  private stopHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat)
    this.heartbeat = null
  }
  /** Ask the other side to answer now; if it doesn't within a few seconds, treat the link as gone. */
  private probe() {
    const sent = Date.now()
    try {
      this.dc?.send(JSON.stringify({ type: "ping" }))
    } catch {
      /* closed */
    }
    setTimeout(() => {
      if (this.state.status === "connected" && this.lastSeen < sent) this.channelDied()
    }, PROBE_MS)
  }
  private channelDied() {
    if (this.state.status !== "connected") return
    this.peerLost()
    setTimeout(() => this.reconnect(), 800)
  }

  private async detectRoute() {
    const pc = this.pc
    if (!pc) return
    try {
      const stats = await pc.getStats()
      let pairId: string | undefined
      stats.forEach((r) => {
        if (r.type === "transport" && r.selectedCandidatePairId) pairId = r.selectedCandidatePairId
      })
      let local: string | undefined
      stats.forEach((r) => {
        if (r.type === "candidate-pair" && (r.id === pairId || (!pairId && r.nominated && r.state === "succeeded"))) local = r.localCandidateId
      })
      let relay = false
      stats.forEach((r) => {
        if (r.type === "local-candidate" && r.id === local && r.candidateType === "relay") relay = true
      })
      this.set({ route: relay ? "relay" : "direct" })
    } catch {
      this.set({ route: "direct" })
    }
  }

  private onMessage(payload: unknown) {
    if (typeof payload === "string") {
      let msg: any
      try {
        msg = JSON.parse(payload)
      } catch {
        return
      }
      if (msg.type === "ping") {
        try {
          this.dc?.send(JSON.stringify({ type: "pong" }))
        } catch {
          /* closed */
        }
        return
      }
      if (msg.type === "pong") return
      if (msg.type === "activity") {
        const k = msg.kind
        this.setPeerActivity(k === "typing" || k === "choosing" || k === "dragging" ? k : null)
        return
      }
      if (msg.type === "presence") {
        this.set({ peerAway: !!msg.away })
        if (msg.away) this.setPeerActivity(null)
        return
      }
      if (msg.type === "seen" && Array.isArray(msg.ids)) {
        if (!this.state.prefs.receipts) return
        const ids = new Set(msg.ids.filter((x: unknown) => typeof x === "string").slice(0, 200))
        if (ids.size) this.set({ items: this.state.items.map((i) => (i.kind !== "system" && i.dir === "out" && ids.has(i.id) && !i.seen ? { ...i, seen: true } : i)) as TimelineItem[] })
        return
      }
      if (msg.type === "secret" && typeof msg.text === "string") {
        const ttl = msg.ttl === 60 ? 60 : 30
        this.push({ kind: "secret", id: uid(), rid: typeof msg.id === "string" ? msg.id.slice(0, 40) : undefined, dir: "in", ts: Date.now(), ttl, state: "sealed", text: msg.text.slice(0, 2000) })
        this.setPeerActivity(null)
        return
      }
      if ((msg.type === "secret-opened" || msg.type === "secret-gone") && typeof msg.id === "string") {
        const it = this.state.items.find((i) => i.kind === "secret" && i.id === msg.id)
        if (it?.kind === "secret" && it.dir === "out") this.updateItem<SecretItem>(msg.id, msg.type === "secret-opened" ? { state: "open", openedAt: Date.now() } : { state: "gone" })
        return
      }
      if (msg.type === "react" && typeof msg.ref === "string") {
        const emoji = typeof msg.emoji === "string" && REACTIONS.includes(msg.emoji) ? msg.emoji : undefined
        // onYours: they reacted to something we sent. Otherwise to something they sent us.
        const target = this.state.items.find((i) =>
          msg.onYours ? (i.kind === "text" || i.kind === "file") && i.dir === "out" && i.id === msg.ref : (i.kind === "text" && i.dir === "in" && i.rid === msg.ref) || (i.kind === "file" && i.dir === "in" && i.id === msg.ref)
        )
        if (target) this.updateItem<TextItem | FileItem>(target.id, { peerReaction: emoji })
        return
      }
      if (msg.type === "nudge") {
        if (Date.now() - this.lastNudgeIn < 2000) return
        this.lastNudgeIn = Date.now()
        this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "info", text: `${this.state.peerProfile?.name ?? "They"} nudged you` })
        this.set({ nudgedAt: Date.now() })
        if ("vibrate" in navigator) navigator.vibrate?.([90, 50, 90, 50, 140])
        return
      }
      if (msg.type === "copied" && typeof msg.id === "string") {
        this.updateItem<TextItem>(msg.id, { peerCopied: true })
        return
      }
      if (msg.type === "saved" && typeof msg.id === "string") {
        this.updateItem<FileItem>(msg.id, { peerSaved: true })
        return
      }
      if (msg.type === "hello" && typeof msg.device === "string") {
        const name = msg.device.slice(0, 60)
        const profile = sanitizeProfile(msg.profile) ?? profileFromString(name)
        this.set({ peerName: name, peerProfile: profile })
        this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "join", text: `${profile.name} joined` })
        this.opts.onPeerJoined?.(name)
      } else if (msg.type === "text" && typeof msg.text === "string") {
        const item: TextItem = { kind: "text", id: uid(), rid: typeof msg.id === "string" ? msg.id.slice(0, 40) : undefined, dir: "in", text: msg.text, ts: Date.now(), state: "received", otp: msg.otp === true && isOtp(msg.text) ? true : undefined }
        this.setPeerActivity(null)
        this.push(item)
        this.opts.onTextReceived?.(msg.text, item)
      } else if (msg.type === "file-start") {
        this.incoming = { id: String(msg.transferId), chunks: [], received: 0, size: Number(msg.size) || 0, name: String(msg.name || "file"), mime: String(msg.mimeType || ""), endSeen: false }
        this.push({
          kind: "file",
          id: this.incoming.id,
          dir: "in",
          name: this.incoming.name,
          size: this.incoming.size,
          mime: this.incoming.mime,
          ts: Date.now(),
          state: "receiving",
          bytes: 0,
          bytesPerSec: 0,
        })
      } else if (msg.type === "file-end" && this.incoming?.id === String(msg.transferId)) {
        this.incoming.endSeen = true
        if (this.incoming.received >= this.incoming.size) this.completeIncoming()
      } else if (msg.type === "file-cancel" && this.incoming?.id === String(msg.transferId)) {
        this.updateItem<FileItem>(this.incoming.id, { state: "cancelled" })
        this.incoming = null
      }
      return
    }
    if (payload instanceof ArrayBuffer && this.incoming) {
      const t = this.incoming
      t.chunks.push(payload)
      t.received += payload.byteLength
      this.emitProgress(t.id, t.received, t.size)
      if (t.endSeen && t.received >= t.size) this.completeIncoming()
    }
  }

  private completeIncoming() {
    const t = this.incoming
    if (!t) return
    this.incoming = null
    const url = URL.createObjectURL(new Blob(t.chunks, { type: t.mime || "application/octet-stream" }))
    this.updateItem<FileItem>(t.id, { state: "done", bytes: t.size, url })
    const item = this.state.items.find((i) => i.id === t.id) as FileItem
    this.opts.onFileReceived?.(item)
  }

  // ───────────────────────── outgoing files ──────────────────────────────────
  private pumpQueue() {
    if (this.sending || !this.sendQueue.length || this.dc?.readyState !== "open") return
    const t = this.sendQueue.shift()!
    this.sending = t
    this.updateItem<FileItem>(t.id, { state: "sending", ts: Date.now() })
    this.dc.send(JSON.stringify({ type: "file-start", transferId: t.id, name: t.file.name, size: t.file.size, mimeType: t.file.type }))
    void this.sendChunks(t)
  }

  private async sendChunks(t: OutgoingTransfer) {
    const dc = this.dc
    const started = Date.now()
    while (!t.cancelled && t.offset < t.file.size) {
      if (!dc || dc.readyState !== "open") return
      if (dc.bufferedAmount > BUFFER_HIGH) {
        await new Promise<void>((resolve) => dc.addEventListener("bufferedamountlow", () => resolve(), { once: true }))
        continue
      }
      const slice = await t.file.slice(t.offset, t.offset + CHUNK_SIZE).arrayBuffer()
      if (t.cancelled || dc.readyState !== "open") return
      dc.send(slice)
      t.offset += slice.byteLength
      this.emitProgress(t.id, t.offset, t.file.size, started)
    }
    if (t.cancelled) return
    dc?.send(JSON.stringify({ type: "file-end", transferId: t.id }))
    this.updateItem<FileItem>(t.id, { state: "done", bytes: t.file.size, url: URL.createObjectURL(t.file) })
    this.sending = null
    this.pumpQueue()
  }

  private emitProgress(id: string, bytes: number, size: number, started?: number) {
    const now = Date.now()
    if (bytes < size && now - this.lastProgressEmit < PROGRESS_EMIT_MS) return
    this.lastProgressEmit = now
    const item = this.state.items.find((i) => i.id === id) as FileItem | undefined
    const since = started ?? item?.ts ?? now
    const secs = Math.max((now - since) / 1000, 0.2)
    this.updateItem<FileItem>(id, { bytes, bytesPerSec: bytes / secs })
  }

  private failActiveTransfers() {
    const active = new Set<string>()
    if (this.sending) active.add(this.sending.id)
    if (this.incoming) active.add(this.incoming.id)
    this.sendQueue.forEach((t) => active.add(t.id))
    this.sending = null
    this.incoming = null
    this.sendQueue = []
    if (active.size) {
      this.set({ items: this.state.items.map((i) => (active.has(i.id) ? { ...i, state: "failed" } : i)) as TimelineItem[] })
    }
  }

  // ───────────────────────── helpers ─────────────────────────────────────────
  private armWatchdog() {
    this.clearWatchdog()
    this.watchdog = setTimeout(() => {
      if (this.state.status === "connecting") this.fail()
    }, CONNECT_TIMEOUT_MS)
  }
  private clearWatchdog() {
    if (this.watchdog) clearTimeout(this.watchdog)
    this.watchdog = null
  }
  private fail() {
    if (this.destroyed || this.state.status === "connected") return
    this.clearWatchdog()
    this.set({ status: "failed" })
  }

  private teardownPeer(keepItems = false) {
    this.clearWatchdog()
    this.stopHeartbeat()
    this.failActiveTransfers()
    if (this.dc) {
      this.dc.onopen = this.dc.onclose = this.dc.onmessage = null
      try {
        this.dc.close()
      } catch {
        /* ignore */
      }
    }
    if (this.pc) {
      this.pc.onicecandidate = this.pc.onconnectionstatechange = this.pc.ondatachannel = null
      try {
        this.pc.close()
      } catch {
        /* ignore */
      }
    }
    this.dc = null
    this.pc = null
    this.pendingIce = []
    if (!keepItems) this.set({ route: null })
  }

  private resetForNewRoom() {
    this.token = ""
    clearSeat()
    this.teardownPeer()
    this.pendingJoin = null
    this.set({ status: "starting", role: null, roomCode: "", expiresAt: null, route: null, peerName: null, peerProfile: null, everConnected: false, joinError: null, endReason: null, peerLeft: null, joiningCode: "" })
  }

  private endLocally(reason: EndReason) {
    this.teardownPeer(true)
    this.pendingJoin = null
    this.ownRoom = ""
    if (this.opts.autoRestart) {
      this.revokeUrls()
      this.resetForNewRoom()
      this.set({ items: [], endReason: reason })
      this.socket?.emit("create-room")
      return
    }
    if (reason === "you-ended") {
      // The confirm dialog promised the chat is cleared.
      this.revokeUrls()
      this.set({ items: [] })
    }
    this.set({ status: "ended", endReason: reason, route: null, peerLeft: null })
  }

  private revokeUrls() {
    for (const i of this.state.items) if (i.kind === "file" && i.url) URL.revokeObjectURL(i.url)
  }
}

export function formatBytes(bytes: number, decimals = 1) {
  if (!bytes) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1)
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`
}

// ── Seat: lets a reloaded or discarded tab rejoin the same room and device ────
type Seat = { code: string; role: "host" | "guest"; token: string; everConnected: boolean }
const SEAT_KEY = "sharehat.seat"
function saveSeat(seat: Seat) {
  try {
    sessionStorage.setItem(SEAT_KEY, JSON.stringify(seat))
  } catch {
    /* storage blocked */
  }
}
function loadSeat(): Seat | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SEAT_KEY) || "null")
    if (s && typeof s.code === "string" && typeof s.token === "string" && (s.role === "host" || s.role === "guest")) return s as Seat
  } catch {
    /* ignore */
  }
  return null
}
function clearSeat() {
  try {
    sessionStorage.removeItem(SEAT_KEY)
  } catch {
    /* ignore */
  }
}

// ── Privacy preferences, kept on this device ──────────────────────────────────
const PREFS_KEY = "sharehat.prefs"
function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "null")
    if (p && typeof p === "object") return { activity: p.activity !== false, receipts: p.receipts !== false }
  } catch {
    /* ignore */
  }
  return { activity: true, receipts: true }
}
function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p))
  } catch {
    /* ignore */
  }
}

// ── One-time codes ────────────────────────────────────────────────────────────
/** 4–8 digits, optionally split by spaces or dashes ("482913", "482 913", "48-29"). */
export function isOtp(text: string) {
  return /^\s*\d(?:[\s-]?\d){3,7}\s*$/.test(text)
}
export function otpDigits(text: string) {
  return text.replace(/\D/g, "")
}

export const REACTIONS = ["👍", "❤️", "😂", "😮", "🔥", "🙏"]
