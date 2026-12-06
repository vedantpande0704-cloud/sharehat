/**
 * Received files are opened on ShareHat's own address, so only types a browser shows safely
 * (pictures, video, audio, PDF) keep their type. Everything else is stored as a plain download.
 */
const INLINE = /^(image\/(png|jpe?g|gif|webp|avif|bmp)|video\/(mp4|webm|ogg|quicktime)|audio\/[a-z0-9.+-]+|application\/pdf)$/i
export const safeMime = (mime?: string) => (mime && INLINE.test(mime) ? mime : "application/octet-stream")

/** Raster pictures we show as thumbnails (never SVG, which can carry scripts). */
export const isPreviewImage = (mime: string) => /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(mime)

/** Apps, scripts and web pages: fine to receive, risky to open from a stranger. */
const RISKY = /\.(exe|msi|bat|cmd|com|scr|ps1|vbs|vbe|js|jse|wsf|jar|apk|xapk|aab|dmg|pkg|sh|app|deb|rpm|lnk|hta|reg|cpl|msc|iso|html?|svg|xlsm|docm|pptm)$/i
export const isRiskyFile = (name: string) => RISKY.test(name.trim())
