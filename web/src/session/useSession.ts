import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { ShareHatSession, type EngineOptions } from "./engine"

/**
 * One session engine per `key` (the extension changes the key when the
 * server URL changes). The app does not use React StrictMode, so the engine
 * starts exactly once per key.
 */
export function useShareHatSession(options: EngineOptions, key = "default") {
  const optsRef = useRef(options)
  optsRef.current = options
  const engine = useMemo(
    () =>
      new ShareHatSession({
        ...options,
        // Callbacks read the latest props, so settings toggles apply without a reconnect.
        onTextReceived: (t, i) => optsRef.current.onTextReceived?.(t, i),
        onFileReceived: (i) => optsRef.current.onFileReceived?.(i),
        onPeerJoined: (n) => optsRef.current.onPeerJoined?.(n),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  )
  useEffect(() => {
    engine.start()
    // Test hook: only when localStorage "sharehat.debug" is set.
    try {
      if (localStorage.getItem("sharehat.debug")) (window as unknown as { __sharehat: unknown }).__sharehat = engine
    } catch {
      /* ignore */
    }
    return () => engine.destroy()
  }, [engine])
  const state = useSyncExternalStore(engine.subscribe, engine.getSnapshot)
  return { engine, state }
}

/** Seconds left until `expiresAt`, ticking every second. */
export function useCountdown(expiresAt: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!expiresAt) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [expiresAt])
  if (!expiresAt) return null
  return Math.max(0, Math.round((expiresAt - now) / 1000))
}

export const formatClock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
