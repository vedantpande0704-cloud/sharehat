/**
 * Camera / microphone access, asked for politely on phones: we explain first, then the
 * browser shows its own prompt from the Allow tap. The dialog itself lives in
 * <MediaAccessHost />; anything can call `ensureMediaAccess("camera")` and await it.
 */

export type MediaKind = "camera" | "microphone"
export type AccessState = "granted" | "denied" | "prompt" | "unsupported"

export async function accessState(kind: MediaKind): Promise<AccessState> {
  if (!navigator.mediaDevices?.getUserMedia) return "unsupported"
  try {
    const s = await navigator.permissions.query({ name: kind as PermissionName })
    return s.state as AccessState
  } catch {
    return "prompt" // Permissions API can't tell us (older Safari): treat as not yet asked
  }
}

/** Calls the browser prompt. Must run inside a tap. Stops the stream straight away. */
export async function requestAccess(kind: MediaKind): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia(kind === "camera" ? { video: { facingMode: "environment" } } : { audio: true })
    stream.getTracks().forEach((t) => t.stop())
    return true
  } catch {
    return false
  }
}

type Ask = { kind: MediaKind; state: AccessState; resolve: (ok: boolean) => void }
let listener: ((a: Ask | null) => void) | null = null
export const onAsk = (fn: (a: Ask | null) => void) => {
  listener = fn
  return () => {
    if (listener === fn) listener = null
  }
}

const isPhone = () => window.matchMedia("(pointer: coarse)").matches

/** Resolves true once the camera / mic may be used. On phones, shows the explainer first. */
export async function ensureMediaAccess(kind: MediaKind): Promise<boolean> {
  const state = await accessState(kind)
  if (state === "granted") return true
  // Unsupported browsers and desktops go straight on: the feature shows its own message or the browser prompts.
  if (state === "unsupported" || !isPhone() || !listener) return true
  return new Promise<boolean>((resolve) => listener?.({ kind, state, resolve }))
}
