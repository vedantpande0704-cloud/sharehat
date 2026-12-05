/**
 * Where the signaling server lives.
 * - Served by `npm start`: "" (same origin).
 * - Static HTML build: set in config.js next to index.html (window.SHAREHAT_SERVER).
 */
declare global {
  interface Window {
    SHAREHAT_SERVER?: string
  }
}
export const SERVER_URL = (typeof window !== "undefined" && window.SHAREHAT_SERVER ? window.SHAREHAT_SERVER : "").replace(/\/+$/, "")
export const IS_STATIC = import.meta.env.VITE_STATIC === "1"
/** Assets that sit next to index.html in the static build, at the root when served. */
export const asset = (path: string) => (IS_STATIC ? path.replace(/^\//, "") : path)
