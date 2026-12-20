import { track } from "@/lib/track"
import { safeMime } from "@/lib/fileSafety"
import { io, type Socket } from "socket.io-client"
import { myProfile, profileFromString, sanitizeProfile, type Profile } from "@/lib/identity"
import { describeThisDevice } from "@/lib/device"
import { deviceId, deviceTitle, loadDevices, mySide, pairIdFor, saveDevices, type KnownDevice } from "@/lib/devices"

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

export type JoinErrorReason = "invalid" | "not-found" | "away" | "expired" | "ended" | "full" | "own-room" | "rate-limited" | "locked"
export type EndReason = "you-ended" | "ended-by-peer" | "host-left" | "expired" | "removed"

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
  /** Groups: who sent it (member id) and how they looked at the time. */
  from?: string
  fromProfile?: Profile
  /** Groups: member ids that have seen it, and member reactions. */
  seenBy?: string[]
  reactions?: Record<string, string>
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
  /** Interrupted by a drop; continues from where it stopped after reconnecting. */
  paused?: boolean
  /** Groups: how many devices it's going to, and which have it. */
  targets?: number
  deliveredTo?: string[]
  myReaction?: string
  peerReaction?: string
  /** Groups: who sent it (member id) and how they looked at the time. */
  from?: string
  fromProfile?: Profile
  /** Groups: member ids that have seen it, and member reactions. */
  seenBy?: string[]
  reactions?: Record<string, string>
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
  from?: string
  fromProfile?: Profile
}
/** A quick poll. Everyone sees the same id; votes are keyed by "me", "peer" (1-to-1) or a member id (groups). */
export interface PollItem {
  kind: "poll"
  id: string
  dir: "in" | "out"
  ts: number
  question: string
  options: string[]
  votes: Record<string, number>
  seen?: boolean
  seenBy?: string[]
  from?: string
  fromProfile?: Profile
}
export type TimelineItem = TextItem | FileItem | SystemItem | SecretItem | PollItem
export type Activity = "typing" | "choosing" | "dragging"
/** Someone else in a group room. */
export interface Member {
  id: string
  profile: Profile | null
  device: string | null
  activity: Activity | null
  away: boolean
  online: boolean
}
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
  /** Alerts while ShareHat is in the background. */
  sound: boolean
  notify: boolean
  theme: "system" | "light" | "dark"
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
  /** Text handed in from the Share menu, for the message box to pick up. */
  prefill: string
  /** When the other person last nudged us (drives the shake). */
  nudgedAt: number
  /** Remembered devices and which are online right now. */
  devices: (KnownDevice & { online: boolean })[]
  /** The connected device, if it isn't remembered yet (offer "Remember this device?"). */
  pairOffer: { pairId: string; device: string } | null
  /** A remembered device just asked to connect (shown briefly). */
  invitedBy: string | null
  /** Group room (up to 5 devices). */
  group: boolean
  members: Member[]
  locked: boolean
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
interface GroupLink {
  id: string
  pc: RTCPeerConnection
  dc: RTCDataChannel | null
  pendingIce: RTCIceCandidateInit[]
  incoming: IncomingTransfer | null
  queue: OutgoingTransfer[]
  sending: OutgoingTransfer | null
  lastSeen: number
}
interface IncomingTransfer {
  id: string
  /** Chunks since the last flush; flushed into `parts` every few MB. */
  chunks: ArrayBuffer[]
  /** Finished pieces of the file. Blobs live outside the JS heap and the browser can keep them on disk. */
  parts: Blob[]
  pending: number
  received: number
  size: number
  name: string
  mime: string
  endSeen: boolean
}

const uid = () => Math.random().toString(36).slice(2, 10)

/** Move received chunks into a Blob every 8 MB, so a big file never sits in memory as one huge pile of buffers. */
const FLUSH_BYTES = 8 * 1024 * 1024
function addChunk(t: IncomingTransfer, chunk: ArrayBuffer) {
  t.chunks.push(chunk)
  t.pending += chunk.byteLength
  t.received += chunk.byteLength
  if (t.pending >= FLUSH_BYTES) {
    t.parts.push(new Blob(t.chunks))
    t.chunks = []
    t.pending = 0
  }
}
function finishBlob(t: IncomingTransfer, type: string) {
  const blob = new Blob([...t.parts, ...t.chunks], { type })
  t.parts = []
  t.chunks = []
  t.pending = 0
  return blob
}

export class ShareHatSession {
  private opts: EngineOptions
  private socket: Socket | null = null
  private pc: RTCPeerConnection | null = null
  private dc: RTCDataChannel | null = null
  private iceConfig: RTCConfiguration | null = null
  private pendingIce: RTCIceCandidateInit[] = []
  private listeners = new Set<Listener>()
  private token = ""
  private resumable = new Map<string, File>()
  private partials = new Map<string, IncomingTransfer>()
  private links = new Map<string, GroupLink>()
  private earlyIce = new Map<string, RTCIceCandidateInit[]>()
  private selfId = ""
  private gHeartbeat: ReturnType<typeof setInterval> | null = null
  private memberTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private gProgress = new Map<string, Map<string, number>>()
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
    prefill: "",
    nudgedAt: 0,
    group: false,
    members: [],
    locked: false,
    devices: loadDevices().map((d) => ({ ...d, online: false })),
    pairOffer: null,
    invitedBy: null,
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
    socket.on("connect", () => void this.announceDevices())
    socket.on("pair-online", ({ pairId }: { pairId: string }) => this.set({ devices: this.state.devices.map((d) => (d.pairId === pairId ? { ...d, online: true } : d)) }))
    socket.on("pair-offline", ({ pairId }: { pairId: string }) => this.set({ devices: this.state.devices.map((d) => (d.pairId === pairId ? { ...d, online: false } : d)) }))
    socket.on("pair-invite", ({ pairId, code }: { pairId: string; code: string }) => {
      const d = this.state.devices.find((x) => x.pairId === pairId)
      if (!d) return
      // Only jump in when we're idle; otherwise just let them know.
      if (this.state.status === "waiting" && !this.state.group && !this.state.everConnected) {
        this.set({ invitedBy: deviceTitle(d) })
        this.join(code)
      } else this.set({ invitedBy: deviceTitle(d) })
      setTimeout(() => this.set({ invitedBy: null }), 6000)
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

    // ── Group rooms ──
    socket.on("room-group", () => this.set({ group: true, members: [], locked: false }))
    socket.on("room-ungroup", () => this.set({ group: false, members: [], locked: false }))
    socket.on("group-joined", (info: { roomCode: string; expiresAt?: number; token: string; you: string; members: string[]; hostId: string | null; locked?: boolean; resumed?: boolean }) => {
      if (this.pendingJoin && info.roomCode === this.pendingJoin && this.ownRoom) socket.emit("end-room", this.ownRoom)
      if (this.pendingJoin === info.roomCode) this.ownRoom = ""
      this.pendingJoin = null
      this.restoring = false
      this.token = info.token
      this.selfId = info.you
      this.gCloseAll()
      const keep = new Map(this.state.members.map((m) => [m.id, m]))
      const members: Member[] = info.members.map((id) => keep.get(id) ?? { id, profile: null, device: null, activity: null, away: false, online: false })
      this.set({
        group: true,
        role: info.hostId === info.you ? "host" : "guest",
        roomCode: info.roomCode,
        expiresAt: info.expiresAt ?? this.state.expiresAt,
        joinError: null,
        joiningCode: "",
        locked: !!info.locked,
        members,
        status: members.length ? "connecting" : "waiting",
      })
      if (members.length) this.armWatchdog()
      this.startGroupHeartbeat()
    })
    socket.on("member-joined", ({ id }: { id: string }) => {
      if (!this.state.group || id === this.selfId) return
      if (!this.state.members.some((m) => m.id === id)) this.set({ members: [...this.state.members, { id, profile: null, device: null, activity: null, away: false, online: false }] })
      void this.gLink(id, true)
    })
    socket.on("member-left", ({ id, removed, quiet }: { id: string; removed?: boolean; quiet?: boolean }) => {
      const m = this.state.members.find((x) => x.id === id)
      this.gClose(id)
      this.set({ members: this.state.members.filter((x) => x.id !== id) })
      if (m?.profile && !quiet) this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "leave", text: `${m.profile.name} ${removed ? "was removed" : "left"}` })
      this.gStatus()
    })
    socket.on("g-signal", (sig: { from: string; kind: "offer" | "answer" | "ice"; data: any }) => void this.gSignal(sig.from, sig.kind, sig.data))
    socket.on("room-locked", ({ locked }: { locked: boolean }) => this.set({ locked }))

    socket.on("room-ended", (info?: { code?: string; reason?: string }) => {
      if (info?.code && info.code !== this.state.roomCode) return // an old room of ours closing
      const reason: EndReason = info?.reason === "expired" ? "expired" : info?.reason === "host-left" ? "host-left" : info?.reason === "removed" ? "removed" : "ended-by-peer"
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
    if (this.state.group) {
      this.gCloseAll()
      this.set({ status: "connecting" })
      this.armWatchdog()
      this.socket?.emit("resume-room", { code: this.state.roomCode, token: this.token, renegotiate: true })
      return
    }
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

  // ── My devices ──────────────────────────────────────────────────────────
  rememberPeer() {
    track("remember-device")
    const o = this.state.pairOffer
    const p = this.state.peerProfile
    if (!o || !p) return
    this.saveDevice({ pairId: o.pairId, name: p.name, animal: p.animal, bg: p.bg, device: o.device, savedAt: Date.now() })
    this.set({ pairOffer: null })
  }
  dismissPairOffer() {
    this.set({ pairOffer: null })
  }
  /** Give a remembered device your own name; an empty name goes back to its fun name. */
  renameDevice(pairId: string, label: string) {
    const clean = label.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 30)
    const list = this.state.devices.map((d) => (d.pairId === pairId ? { ...d, label: clean || undefined } : d))
    saveDevices(list.map(({ online: _o, ...k }) => k))
    this.set({ devices: list })
  }
  forgetDevice(pairId: string) {
    const list = this.state.devices.filter((d) => d.pairId !== pairId)
    saveDevices(list)
    this.set({ devices: list })
    void this.announceDevices()
  }
  /** One tap: invite a remembered, online device into our room. */
  connectTo(pairId: string) {
    if (!this.state.roomCode || this.state.role !== "host" || this.state.status !== "waiting") return
    this.socket?.emit("pair-invite", { pairId, code: this.state.roomCode })
  }
  private saveDevice(d: KnownDevice) {
    const rest = this.state.devices.filter((x) => x.pairId !== d.pairId)
    const prev = this.state.devices.find((x) => x.pairId === d.pairId)
    const online = prev?.online ?? true
    const list = [{ ...d, label: d.label ?? prev?.label, online }, ...rest]
    saveDevices(list.map(({ online: _o, ...k }) => k))
    this.set({ devices: list })
    void this.announceDevices()
  }
  private async announceDevices() {
    if (!this.socket?.connected) return
    this.socket.emit("presence", { pairs: this.state.devices.map((d) => d.pairId), side: await mySide() })
  }

  /** Turn our waiting 1-to-1 room into a group room (up to 5 devices). */
  makeGroup() {
    if (this.state.role === "host" && this.state.roomCode && !this.state.group && this.state.status === "waiting") this.socket?.emit("make-group", this.state.roomCode)
  }
  /** Back to a 1-to-1 room (only before anyone has joined). */
  unmakeGroup() {
    if (this.state.group && this.state.role === "host" && !this.state.members.length) this.socket?.emit("unmake-group", this.state.roomCode)
  }
  lockRoom(locked: boolean) {
    if (this.state.group && this.state.role === "host") this.socket?.emit("lock-room", { code: this.state.roomCode, locked })
  }
  removeMember(id: string) {
    if (this.state.group && this.state.role === "host") this.socket?.emit("kick", { code: this.state.roomCode, id })
  }

  endSession() {
    // In a group, only the creator ends it for everyone; others just leave.
    if (this.state.group && this.state.role !== "host") {
      this.socket?.emit("leave-room", this.state.roomCode)
      this.endLocally("you-ended")
      return
    }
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
    const open = this.isOpen()
    const otp = !!opts?.otp && isOtp(text)
    const item: TextItem = { kind: "text", id: uid(), dir: "out", text: otp ? otpDigits(text) : text, ts: Date.now(), state: open ? "delivered" : "queued", otp: otp || undefined }
    this.push(item)
    if (open) this.send({ type: "text", id: item.id, text: item.text, otp: otp || undefined })
    track(otp ? "otp" : "first-text", otp ? undefined : { once: true })
  }

  /** Returns an error message for the UI, or null when accepted. */
  sendFile(file: File): string | null {
    if (file.size > MAX_FILE_SIZE) return `${file.name} is ${formatBytes(file.size)}. The limit is 2 GB per file.`
    if (this.state.status !== "connected") return "Files send once a device is connected. Text you type is queued."
    track("first-file", { once: true })
    if (this.state.group) return this.gSendFile(file)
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

  // ── Polls ──────────────────────────────────────────────────────────────────
  sendPoll(question: string, options: string[]): string | null {
    const q = question.trim().slice(0, 200)
    const opts = options.map((o) => o.trim().slice(0, 80)).filter(Boolean).slice(0, 6)
    if (!q || opts.length < 2) return "Add a question and at least two options."
    if (!this.isOpen()) return "Polls send once a device is connected."
    const id = uid()
    track("poll")
    this.push({ kind: "poll", id, dir: "out", ts: Date.now(), question: q, options: opts, votes: {} })
    this.send({ type: "poll", id, question: q, options: opts })
    return null
  }
  /** Vote for an option (the same option again takes the vote back). */
  vote(id: string, choice: number) {
    const it = this.state.items.find((i) => i.id === id)
    if (it?.kind !== "poll" || choice < 0 || choice >= it.options.length) return
    const votes = { ...it.votes }
    const next = votes.me === choice ? null : choice
    if (next === null) delete votes.me
    else votes.me = next
    this.updateItem<PollItem>(id, { votes })
    this.send({ type: "vote", id, choice: next })
    track("vote")
  }
  private pollIn(msg: Record<string, any>, from?: string, fromProfile?: Profile) {
    if (msg.type === "poll") {
      if (typeof msg.id !== "string" || typeof msg.question !== "string" || !Array.isArray(msg.options)) return
      const options = msg.options.filter((o: unknown) => typeof o === "string").map((o: string) => o.slice(0, 80)).slice(0, 6)
      if (options.length < 2 || this.state.items.some((i) => i.id === msg.id)) return
      this.push({ kind: "poll", id: msg.id.slice(0, 40), dir: "in", ts: Date.now(), question: msg.question.slice(0, 200), options, votes: {}, from, fromProfile })
    } else if (msg.type === "vote" && typeof msg.id === "string") {
      const it = this.state.items.find((i) => i.id === msg.id)
      if (it?.kind !== "poll") return
      const key = from ?? "peer"
      const votes = { ...it.votes }
      if (Number.isInteger(msg.choice) && msg.choice >= 0 && msg.choice < it.options.length) votes[key] = msg.choice
      else delete votes[key]
      this.updateItem<PollItem>(it.id, { votes })
    }
  }

  // ── Reactions and nudges ──────────────────────────────────────────────────
  /** React to a message or file (same emoji again removes it). */
  react(id: string, emoji: string) {
    const it = this.state.items.find((i) => i.id === id)
    if (!it || (it.kind !== "text" && it.kind !== "file")) return
    track("reaction")
    const next = it.myReaction === emoji ? undefined : emoji
    this.updateItem<TextItem | FileItem>(id, { myReaction: next })
    // The other side knows this item by the sender's id: ours for our items, theirs for incoming.
    const ref = it.dir === "out" ? it.id : it.kind === "text" ? it.rid : it.id
    if (ref) this.send({ type: "react", ref, onYours: it.dir === "in", emoji: next ?? null })
  }
  /** Shake the other person's screen (at most once every 4 s). */
  nudge(): boolean {
    if (!this.isOpen() || Date.now() - this.lastNudge < 4000) return false
    track("nudge")
    this.lastNudge = Date.now()
    this.send({ type: "nudge" })
    this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "info", text: `You nudged ${this.state.group ? "everyone" : this.state.peerProfile?.name ?? "them"}` })
    return true
  }

  /** Send a one-time secret that disappears `ttl` seconds after the other person opens it. */
  sendSecret(raw: string, ttl: 30 | 60): string | null {
    const text = raw.trim()
    if (!text) return null
    track("secret")
    if (!this.isOpen()) return "Secrets send only while connected, so they’re never stored."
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
  setPrefill(text: string) {
    this.set({ prefill: text })
  }
  removeDraft(id: string) {
    const d = this.state.drafts.find((x) => x.id === id)
    if (d?.preview) URL.revokeObjectURL(d.preview)
    this.set({ drafts: this.state.drafts.filter((x) => x.id !== id) })
  }
  /** Send one attached file (flicked up). */
  sendDraft(id: string): string | null {
    const d = this.state.drafts.find((x) => x.id === id)
    if (!d) return null
    if (this.state.status !== "connected") return "Files send once a device is connected. They’ll stay attached."
    const err = this.sendFile(d.file)
    if (d.preview) URL.revokeObjectURL(d.preview)
    this.set({ drafts: this.state.drafts.filter((x) => x.id !== id) })
    return err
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
    if (this.state.group) {
      for (const l of this.links.values()) {
        l.queue = l.queue.filter((t) => t.id !== id)
        if (l.sending?.id === id) l.sending.cancelled = true
      }
      this.broadcast({ type: "file-cancel", transferId: id })
      this.updateItem<FileItem>(id, { state: "cancelled" })
      return
    }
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
    if (this.state.group) return this.broadcast(msg)
    if (this.dc?.readyState !== "open") return
    try {
      this.dc.send(JSON.stringify(msg))
    } catch {
      /* closed */
    }
  }
  /** A direct channel is open (to the peer, or to anyone in a group). */
  private isOpen() {
    return this.state.group ? [...this.links.values()].some((l) => l.dc?.readyState === "open") : this.dc?.readyState === "open"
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
      dc.send(JSON.stringify({ type: "hello", device: describeThisDevice(), profile: myProfile(), deviceId: deviceId() }))
      // Flush messages typed before the channel opened.
      const queued = this.state.items.filter((i): i is TextItem => i.kind === "text" && i.state === "queued")
      for (const q of queued) dc.send(JSON.stringify({ type: "text", id: q.id, text: q.text, otp: q.otp || undefined }))
      if (queued.length) {
        const ids = new Set(queued.map((q) => q.id))
        this.set({ items: this.state.items.map((i) => (ids.has(i.id) ? { ...i, state: "delivered" } : i)) as TimelineItem[] })
      }
      void this.detectRoute()
      this.resumeTransfers()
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
    let lastBuffered = 0
    this.heartbeat = setInterval(() => {
      if (this.dc?.readyState !== "open" || this.state.status !== "connected") return
      // While we're sending, the other side may be too busy to answer pings quickly. Our send buffer
      // draining means it is still taking data, so the link is alive.
      const buffered = this.dc.bufferedAmount
      if (this.sending && buffered < lastBuffered) this.lastSeen = Date.now()
      lastBuffered = buffered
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
      track(relay ? "route-relay" : "route-direct")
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
      if (msg.type === "poll" || msg.type === "vote") return this.pollIn(msg)
      if (msg.type === "nudge") {
        if (Date.now() - this.lastNudgeIn < 2000) return
        this.lastNudgeIn = Date.now()
        this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "info", text: `${this.state.peerProfile?.name ?? "They"} nudged you` })
        this.set({ nudgedAt: Date.now() })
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
        if (typeof msg.deviceId === "string" && /^[a-f0-9]{32}$/.test(msg.deviceId) && msg.deviceId !== deviceId()) {
          void pairIdFor(deviceId(), msg.deviceId).then((pairId) => {
            const known = this.state.devices.find((d) => d.pairId === pairId)
            if (known) this.saveDevice({ ...known, name: profile.name, animal: profile.animal, bg: profile.bg, device: name })
            else this.set({ pairOffer: { pairId, device: name } })
          })
        }
        this.opts.onPeerJoined?.(name)
      } else if (msg.type === "text" && typeof msg.text === "string") {
        const item: TextItem = { kind: "text", id: uid(), rid: typeof msg.id === "string" ? msg.id.slice(0, 40) : undefined, dir: "in", text: msg.text, ts: Date.now(), state: "received", otp: msg.otp === true && isOtp(msg.text) ? true : undefined }
        this.setPeerActivity(null)
        this.push(item)
        this.opts.onTextReceived?.(msg.text, item)
      } else if (msg.type === "resume-req" && Array.isArray(msg.items)) {
        for (const r of msg.items.slice(0, 50)) {
          const file = typeof r?.id === "string" ? this.resumable.get(r.id) : undefined
          const offset = Number(r?.received)
          if (!file || !Number.isFinite(offset) || offset < 0 || offset > file.size) continue
          this.resumable.delete(r.id)
          this.updateItem<FileItem>(r.id, { state: "queued", paused: false })
          this.sendQueue.push({ id: r.id, file, offset, cancelled: false })
        }
        this.pumpQueue()
      } else if (msg.type === "file-resume") {
        track("resume")
        const t = this.partials.get(String(msg.transferId))
        if (t && Number(msg.offset) === t.received) {
          this.partials.delete(t.id)
          this.incoming = t
          this.updateItem<FileItem>(t.id, { state: "receiving", paused: false })
          if (t.endSeen && t.received >= t.size) this.completeIncoming()
        }
      } else if (msg.type === "file-start") {
        this.incoming = { id: String(msg.transferId), chunks: [], parts: [], pending: 0, received: 0, size: Number(msg.size) || 0, name: String(msg.name || "file"), mime: String(msg.mimeType || ""), endSeen: false }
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
      addChunk(t, payload)
      this.emitProgress(t.id, t.received, t.size)
      if (t.endSeen && t.received >= t.size) this.completeIncoming()
    }
  }

  private completeIncoming() {
    const t = this.incoming
    if (!t) return
    this.incoming = null
    track("file-done")
    const url = URL.createObjectURL(finishBlob(t, safeMime(t.mime)))
    this.updateItem<FileItem>(t.id, { state: "done", bytes: t.size, url })
    const item = this.state.items.find((i) => i.id === t.id) as FileItem
    this.opts.onFileReceived?.(item)
  }

  // ───────────────────────── outgoing files ──────────────────────────────────
  private pumpQueue() {
    if (this.sending || !this.sendQueue.length || this.dc?.readyState !== "open") return
    const t = this.sendQueue.shift()!
    this.sending = t
    this.updateItem<FileItem>(t.id, { state: "sending", paused: false, ...(t.offset ? {} : { ts: Date.now() }) })
    if (t.offset) this.dc.send(JSON.stringify({ type: "file-resume", transferId: t.id, offset: t.offset }))
    else this.dc.send(JSON.stringify({ type: "file-start", transferId: t.id, name: t.file.name, size: t.file.size, mimeType: t.file.type }))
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
    // Keep what we have so the transfer can pick up where it stopped.
    if (this.sending && !this.sending.cancelled) this.resumable.set(this.sending.id, this.sending.file)
    this.sendQueue.forEach((t) => !t.cancelled && this.resumable.set(t.id, t.file))
    if (this.incoming) this.partials.set(this.incoming.id, this.incoming)
    if (this.sending) active.add(this.sending.id)
    if (this.incoming) active.add(this.incoming.id)
    this.sendQueue.forEach((t) => active.add(t.id))
    this.sending = null
    this.incoming = null
    this.sendQueue = []
    if (active.size) {
      this.set({ items: this.state.items.map((i) => (active.has(i.id) ? { ...i, state: "failed", paused: true } : i)) as TimelineItem[] })
    }
  }
  /** After reconnecting: ask for the rest of anything we were receiving; restart what never began. */
  private resumeTransfers() {
    if (this.partials.size) this.send({ type: "resume-req", items: [...this.partials].map(([id, t]) => ({ id, received: t.received })) })
    for (const [id, file] of this.resumable) {
      const it = this.state.items.find((i) => i.id === id)
      if (it?.kind === "file" && it.bytes === 0) {
        this.resumable.delete(id)
        this.updateItem<FileItem>(id, { state: "queued", paused: false })
        this.sendQueue.push({ id, file, offset: 0, cancelled: false })
      }
    }
    this.pumpQueue()
  }

  // ───────────────────────── group rooms (full mesh) ─────────────────────────
  private broadcast(msg: Record<string, unknown>) {
    const data = JSON.stringify(msg)
    for (const l of this.links.values()) {
      if (l.dc?.readyState !== "open") continue
      try {
        l.dc.send(data)
      } catch {
        /* closed */
      }
    }
  }
  private updateMember(id: string, patch: Partial<Member>) {
    if (!this.state.members.some((m) => m.id === id)) return
    this.set({ members: this.state.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
  }
  private gStatus() {
    if (!this.state.group || this.state.status === "ended") return
    const anyOpen = this.isOpen()
    if (anyOpen && this.state.status !== "connected") this.set({ status: "connected", everConnected: true })
    if (!anyOpen && this.state.status === "connected") this.set({ status: "waiting" })
  }

  /** Open a direct channel to one member. The member already in the room makes the offer. */
  private async gLink(id: string, initiator: boolean): Promise<GroupLink> {
    this.gClose(id)
    const pc = new RTCPeerConnection(await this.fetchIce())
    const link: GroupLink = { id, pc, dc: null, pendingIce: this.earlyIce.get(id) ?? [], incoming: null, queue: [], sending: null, lastSeen: Date.now() }
    this.earlyIce.delete(id)
    this.links.set(id, link)
    pc.onicecandidate = (e) => {
      if (e.candidate) this.socket?.emit("g-signal", { roomCode: this.state.roomCode, to: id, kind: "ice", data: e.candidate.toJSON() })
    }
    pc.onconnectionstatechange = () => {
      if (this.links.get(id)?.pc === pc && pc.connectionState === "failed") this.gDrop(id)
    }
    if (initiator) {
      try {
        this.gChannel(link, pc.createDataChannel("sharehat", { ordered: true }))
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        this.socket?.emit("g-signal", { roomCode: this.state.roomCode, to: id, kind: "offer", data: { type: offer.type, sdp: offer.sdp } })
      } catch {
        this.gDrop(id)
      }
    } else {
      pc.ondatachannel = (e) => this.gChannel(link, e.channel)
    }
    return link
  }

  private async gSignal(from: string, kind: "offer" | "answer" | "ice", data: any) {
    if (!this.state.group) return
    try {
      if (kind === "offer") {
        const link = await this.gLink(from, false)
        await link.pc.setRemoteDescription(data)
        const answer = await link.pc.createAnswer()
        await link.pc.setLocalDescription(answer)
        this.socket?.emit("g-signal", { roomCode: this.state.roomCode, to: from, kind: "answer", data: { type: answer.type, sdp: answer.sdp } })
        await this.gFlushIce(link)
        return
      }
      const link = this.links.get(from)
      if (!link) {
        if (kind === "ice") this.earlyIce.set(from, [...(this.earlyIce.get(from) ?? []), data])
        return
      }
      if (kind === "answer") {
        await link.pc.setRemoteDescription(data)
        await this.gFlushIce(link)
      } else if (link.pc.remoteDescription) await link.pc.addIceCandidate(data).catch(() => {})
      else link.pendingIce.push(data)
    } catch {
      this.gDrop(from)
    }
  }
  private async gFlushIce(link: GroupLink) {
    const list = link.pendingIce
    link.pendingIce = []
    for (const c of list) await link.pc.addIceCandidate(c).catch(() => {})
  }

  private gChannel(link: GroupLink, dc: RTCDataChannel) {
    link.dc = dc
    dc.binaryType = "arraybuffer"
    dc.bufferedAmountLowThreshold = BUFFER_LOW
    dc.onopen = () => {
      if (this.links.get(link.id) !== link) return
      link.lastSeen = Date.now()
      this.clearWatchdog()
      this.updateMember(link.id, { online: true })
      this.set({ status: "connected", everConnected: true, peerLeft: null })
      dc.send(JSON.stringify({ type: "hello", device: describeThisDevice(), profile: myProfile() }))
      if (this.meAway) dc.send(JSON.stringify({ type: "presence", away: true }))
      // Messages typed before anyone joined go out on the first open channel.
      const queued = this.state.items.filter((i): i is TextItem => i.kind === "text" && i.state === "queued")
      if (queued.length) {
        for (const q of queued) dc.send(JSON.stringify({ type: "text", id: q.id, text: q.text, otp: q.otp || undefined }))
        const ids = new Set(queued.map((q) => q.id))
        this.set({ items: this.state.items.map((i) => (ids.has(i.id) ? { ...i, state: "delivered" } : i)) as TimelineItem[] })
      }
      this.gPump(link)
    }
    dc.onclose = () => {
      if (this.links.get(link.id) === link) this.gDrop(link.id)
    }
    dc.onmessage = (e) => {
      link.lastSeen = Date.now()
      this.gMessage(link, e.data)
    }
  }

  /** A member's channel broke. Keep them in the list (the server says when they really leave) and try again. */
  private gDrop(id: string) {
    const was = this.links.get(id)
    if (!was) return
    this.gClose(id)
    this.updateMember(id, { online: false, activity: null })
    this.gStatus()
    // One side re-offers, picked the same way on both devices.
    setTimeout(() => {
      if (this.state.group && this.state.members.some((m) => m.id === id) && !this.links.has(id) && this.selfId < id) void this.gLink(id, true)
    }, 1500)
  }
  private gClose(id: string) {
    const l = this.links.get(id)
    if (!l) return
    this.links.delete(id)
    const failed = new Set<string>()
    if (l.incoming) failed.add(l.incoming.id)
    if (l.dc) {
      l.dc.onopen = l.dc.onclose = l.dc.onmessage = null
      try {
        l.dc.close()
      } catch {
        /* ignore */
      }
    }
    l.pc.onicecandidate = l.pc.onconnectionstatechange = l.pc.ondatachannel = null
    try {
      l.pc.close()
    } catch {
      /* ignore */
    }
    // Outgoing copies for this member are dropped; the file still completes for everyone else.
    for (const t of [l.sending, ...l.queue]) if (t) this.gCopyDone(t.id, null)
    if (failed.size) this.set({ items: this.state.items.map((i) => (failed.has(i.id) ? { ...i, state: "failed" } : i)) as TimelineItem[] })
  }
  private gCloseAll() {
    for (const id of [...this.links.keys()]) this.gClose(id)
    this.earlyIce.clear()
    if (this.gHeartbeat) clearInterval(this.gHeartbeat)
    this.gHeartbeat = null
  }
  private startGroupHeartbeat() {
    if (this.gHeartbeat) clearInterval(this.gHeartbeat)
    const lastBuffered = new Map<string, number>()
    this.gHeartbeat = setInterval(() => {
      for (const l of [...this.links.values()]) {
        if (l.dc?.readyState !== "open") continue
        // A draining send buffer means this member is still taking our data (see startHeartbeat).
        const buffered = l.dc.bufferedAmount
        if (l.sending && buffered < (lastBuffered.get(l.id) ?? 0)) l.lastSeen = Date.now()
        lastBuffered.set(l.id, buffered)
        try {
          l.dc.send(JSON.stringify({ type: "ping" }))
        } catch {
          /* closed */
        }
        if (Date.now() - l.lastSeen > HEARTBEAT_DEAD_MS) this.gDrop(l.id)
      }
    }, HEARTBEAT_MS)
  }
  private setMemberActivity(id: string, a: Activity | null) {
    const t = this.memberTimers.get(id)
    if (t) clearTimeout(t)
    if (a) this.memberTimers.set(id, setTimeout(() => this.updateMember(id, { activity: null }), ACTIVITY_EXPIRE_MS))
    this.updateMember(id, { activity: a })
  }

  private gMessage(link: GroupLink, payload: unknown) {
    const from = link.id
    const member = () => this.state.members.find((m) => m.id === from)
    if (payload instanceof ArrayBuffer) {
      const t = link.incoming
      if (!t) return
      addChunk(t, payload)
      this.emitProgress(t.id, t.received, t.size)
      if (t.endSeen && t.received >= t.size) this.gCompleteIncoming(link)
      return
    }
    if (typeof payload !== "string") return
    let msg: any
    try {
      msg = JSON.parse(payload)
    } catch {
      return
    }
    const send = (m: Record<string, unknown>) => {
      try {
        link.dc?.send(JSON.stringify(m))
      } catch {
        /* closed */
      }
    }
    const findRef = (ref: string) =>
      this.state.items.find((i) => (i.kind === "text" || i.kind === "file" || i.kind === "secret") && ((i.dir === "out" && i.id === ref) || (i.kind === "text" && i.dir === "in" && i.rid === ref) || (i.kind === "file" && i.dir === "in" && i.id === ref)))
    switch (msg.type) {
      case "ping":
        return send({ type: "pong" })
      case "pong":
        return
      case "hello": {
        if (typeof msg.device !== "string") return
        const device = msg.device.slice(0, 60)
        const profile = sanitizeProfile(msg.profile) ?? profileFromString(device + from)
        const first = !member()?.profile
        this.updateMember(from, { profile, device, online: true })
        if (first) this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "join", text: `${profile.name} joined` })
        return
      }
      case "activity":
        return this.setMemberActivity(from, msg.kind === "typing" || msg.kind === "choosing" || msg.kind === "dragging" ? msg.kind : null)
      case "presence":
        this.updateMember(from, { away: !!msg.away })
        if (msg.away) this.setMemberActivity(from, null)
        return
      case "text":
        if (typeof msg.text !== "string") return
        this.setMemberActivity(from, null)
        return this.push({ kind: "text", id: uid(), rid: typeof msg.id === "string" ? msg.id.slice(0, 40) : undefined, dir: "in", text: msg.text.slice(0, 20000), ts: Date.now(), state: "received", otp: msg.otp === true && isOtp(msg.text) ? true : undefined, from, fromProfile: member()?.profile ?? undefined })
      case "secret":
        if (typeof msg.text !== "string") return
        return this.push({ kind: "secret", id: uid(), rid: typeof msg.id === "string" ? msg.id.slice(0, 40) : undefined, dir: "in", ts: Date.now(), ttl: msg.ttl === 60 ? 60 : 30, state: "sealed", text: msg.text.slice(0, 2000), from, fromProfile: member()?.profile ?? undefined })
      case "secret-opened":
      case "secret-gone": {
        const it = typeof msg.id === "string" ? this.state.items.find((i) => i.kind === "secret" && i.dir === "out" && i.id === msg.id) : undefined
        if (it?.kind === "secret" && it.state !== "gone") this.updateItem<SecretItem>(it.id, msg.type === "secret-opened" ? (it.state === "sealed" ? { state: "open", openedAt: Date.now() } : {}) : { state: "gone" })
        return
      }
      case "seen": {
        if (!this.state.prefs.receipts || !Array.isArray(msg.ids)) return
        const ids = new Set(msg.ids.filter((x: unknown) => typeof x === "string").slice(0, 200))
        return this.set({ items: this.state.items.map((i) => (i.kind !== "system" && i.kind !== "secret" && i.dir === "out" && ids.has(i.id) && !i.seenBy?.includes(from) ? { ...i, seenBy: [...(i.seenBy ?? []), from] } : i)) as TimelineItem[] })
      }
      case "copied": {
        const it = typeof msg.id === "string" && this.state.items.find((i) => i.kind === "text" && i.dir === "out" && i.id === msg.id)
        if (it) this.updateItem<TextItem>(it.id, { peerCopied: true })
        return
      }
      case "saved": {
        const it = typeof msg.id === "string" && this.state.items.find((i) => i.kind === "file" && i.dir === "out" && i.id === msg.id)
        if (it) this.updateItem<FileItem>(it.id, { peerSaved: true })
        return
      }
      case "react": {
        if (typeof msg.ref !== "string") return
        const it = findRef(msg.ref)
        if (!it || (it.kind !== "text" && it.kind !== "file")) return
        const emoji = typeof msg.emoji === "string" && REACTIONS.includes(msg.emoji) ? msg.emoji : undefined
        const reactions = { ...(it.reactions ?? {}) }
        if (emoji) reactions[from] = emoji
        else delete reactions[from]
        return this.updateItem<TextItem | FileItem>(it.id, { reactions })
      }
      case "poll":
      case "vote":
        return this.pollIn(msg, from, member()?.profile ?? undefined)
      case "nudge":
        if (Date.now() - this.lastNudgeIn < 2000) return
        this.lastNudgeIn = Date.now()
        this.push({ kind: "system", id: uid(), ts: Date.now(), tone: "info", text: `${member()?.profile?.name ?? "Someone"} nudged you` })
        this.set({ nudgedAt: Date.now() })
        return
      case "file-start": {
        const t: IncomingTransfer = { id: String(msg.transferId).slice(0, 40), chunks: [], parts: [], pending: 0, received: 0, size: Number(msg.size) || 0, name: String(msg.name || "file").slice(0, 200), mime: String(msg.mimeType || ""), endSeen: false }
        link.incoming = t
        return this.push({ kind: "file", id: t.id, dir: "in", name: t.name, size: t.size, mime: t.mime, ts: Date.now(), state: "receiving", bytes: 0, bytesPerSec: 0, from, fromProfile: member()?.profile ?? undefined })
      }
      case "file-end":
        if (link.incoming?.id !== String(msg.transferId)) return
        link.incoming.endSeen = true
        if (link.incoming.received >= link.incoming.size) this.gCompleteIncoming(link)
        return
      case "file-cancel":
        if (link.incoming?.id === String(msg.transferId)) {
          this.updateItem<FileItem>(link.incoming.id, { state: "cancelled" })
          link.incoming = null
        }
        return
    }
  }
  private gCompleteIncoming(link: GroupLink) {
    const t = link.incoming
    if (!t) return
    link.incoming = null
    track("file-done")
    const url = URL.createObjectURL(finishBlob(t, safeMime(t.mime)))
    this.updateItem<FileItem>(t.id, { state: "done", bytes: t.size, url })
  }

  /** A file to everyone: one copy per member, each on its own channel. */
  private gSendFile(file: File): string | null {
    const open = [...this.links.values()].filter((l) => l.dc?.readyState === "open")
    if (!open.length) return "Files send once someone has joined."
    const id = uid()
    this.push({ kind: "file", id, dir: "out", name: file.name, size: file.size, mime: file.type, ts: Date.now(), state: "sending", bytes: 0, bytesPerSec: 0, targets: open.length, deliveredTo: [] })
    this.gProgress.set(id, new Map(open.map((l) => [l.id, 0])))
    this.gBlobs.set(id, URL.createObjectURL(file))
    for (const l of open) {
      l.queue.push({ id, file, offset: 0, cancelled: false })
      this.gPump(l)
    }
    return null
  }
  private gPump(link: GroupLink) {
    if (link.sending || !link.queue.length || link.dc?.readyState !== "open") return
    const t = link.queue.shift()!
    link.sending = t
    link.dc.send(JSON.stringify({ type: "file-start", transferId: t.id, name: t.file.name, size: t.file.size, mimeType: t.file.type }))
    void this.gChunks(link, t)
  }
  private async gChunks(link: GroupLink, t: OutgoingTransfer) {
    const dc = link.dc
    const started = Date.now()
    while (!t.cancelled && t.offset < t.file.size) {
      if (!dc || dc.readyState !== "open" || this.links.get(link.id) !== link) return
      if (dc.bufferedAmount > BUFFER_HIGH) {
        await new Promise<void>((resolve) => dc.addEventListener("bufferedamountlow", () => resolve(), { once: true }))
        continue
      }
      const slice = await t.file.slice(t.offset, t.offset + CHUNK_SIZE).arrayBuffer()
      if (t.cancelled || dc.readyState !== "open") return
      dc.send(slice)
      t.offset += slice.byteLength
      const per = this.gProgress.get(t.id)
      if (per) {
        per.set(link.id, t.offset)
        const sum = [...per.values()].reduce((a, b) => a + b, 0)
        this.emitProgress(t.id, Math.round(sum / per.size), t.file.size, started)
      }
    }
    if (t.cancelled) return
    dc?.send(JSON.stringify({ type: "file-end", transferId: t.id }))
    link.sending = null
    this.gCopyDone(t.id, link.id)
    this.gPump(link)
  }
  /** One member's copy finished (memberId) or was dropped (null). Done when every copy is accounted for. */
  private gCopyDone(id: string, memberId: string | null) {
    const it = this.state.items.find((i) => i.id === id)
    if (!it || it.kind !== "file" || it.dir !== "out" || it.state !== "sending") return
    const deliveredTo = memberId ? [...(it.deliveredTo ?? []), memberId] : it.deliveredTo ?? []
    const targets = memberId ? it.targets ?? 1 : Math.max(deliveredTo.length, (it.targets ?? 1) - 1)
    const per = this.gProgress.get(id)
    if (memberId === null && per) per.delete([...per.keys()].find((k) => !this.links.has(k)) ?? "")
    if (deliveredTo.length >= targets) {
      this.gProgress.delete(id)
      this.updateItem<FileItem>(id, { deliveredTo, targets, state: deliveredTo.length ? "done" : "failed", bytes: it.size, url: this.gBlobs.get(id) })
    } else this.updateItem<FileItem>(id, { deliveredTo, targets })
  }
  private gBlobs = new Map<string, string>()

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
    track("connect-failed")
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
    this.resumable.clear()
    this.partials.clear()
    this.gCloseAll()
    this.set({ group: false, members: [], locked: false })
    this.token = ""
    clearSeat()
    this.teardownPeer()
    this.pendingJoin = null
    this.set({ status: "starting", role: null, roomCode: "", expiresAt: null, route: null, peerName: null, peerProfile: null, everConnected: false, joinError: null, endReason: null, peerLeft: null, joiningCode: "" })
  }

  private endLocally(reason: EndReason) {
    this.gCloseAll()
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
    if (p && typeof p === "object") return { activity: p.activity !== false, receipts: p.receipts !== false, sound: p.sound !== false, notify: p.notify === true, theme: p.theme === "light" || p.theme === "dark" ? p.theme : "system" }
  } catch {
    /* ignore */
  }
  return { activity: true, receipts: true, sound: true, notify: false, theme: "system" }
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
