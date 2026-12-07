import { useEffect, useState } from "react"

const editable = (el: Element | null) =>
  !!el && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range", "file", "color"].includes(el.type)) || (el as HTMLElement).isContentEditable)

/**
 * True while the on-screen keyboard is up on a phone or tablet.
 * Phones only raise the keyboard for a focused text field, so focus is the reliable signal
 * (with resizes-content, the viewport height alone can't tell us on Android).
 */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)")
    const update = () => setOpen(touch.matches && editable(document.activeElement))
    // focusout fires before the next element gets focus; wait a tick so moving between fields doesn't flicker
    const later = () => window.setTimeout(update, 50)
    document.addEventListener("focusin", update)
    document.addEventListener("focusout", later)
    return () => {
      document.removeEventListener("focusin", update)
      document.removeEventListener("focusout", later)
    }
  }, [])
  return open
}
