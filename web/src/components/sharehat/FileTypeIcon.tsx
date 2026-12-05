import { fileExt, fileKind, KIND_STYLE, type FileKind } from "@/lib/fileTypes"
import { cn } from "@/lib/utils"

// ShareHat's own file icon set, bundled by Vite (works on the site, static build and extension).
const files = import.meta.glob<string>("../../assets/file-icons/*.svg", { eager: true, import: "default", query: "?url" })
const ICON = Object.fromEntries(Object.entries(files).map(([p, url]) => [p.split("/").pop()!.replace(".svg", ""), url])) as Record<string, string>

/** Extensions that have an icon of their own. */
const BY_EXT: Record<string, string> = {
  pdf: "pdf",
  css: "css", scss: "css", less: "css",
  html: "html", htm: "html",
  js: "js", jsx: "js", mjs: "js", cjs: "js",
  json: "json",
  java: "java", kt: "java",
  sql: "sql",
  xml: "xml",
  rss: "rss",
  zip: "zip", "7z": "zip", tar: "zip", gz: "zip", tgz: "zip", bz2: "zip", xz: "zip",
  rar: "rar",
  dmg: "dmg", pkg: "dmg",
  exe: "exe", msi: "exe", apk: "exe", deb: "exe", appimage: "exe", iso: "exe",
  ppt: "pptx", pptx: "pptx", key: "pptx", odp: "pptx",
  doc: "doc", docx: "doc", rtf: "doc", odt: "doc", pages: "doc", epub: "doc",
  txt: "text", md: "text", log: "text",
  xls: "excle", xlsx: "excle", csv: "excle", tsv: "excle", ods: "excle", numbers: "excle",
  gif: "img-gif", svg: "img-svg", tif: "img-tiff", tiff: "img-tiff", webp: "img-webp", eps: "img-eps",
  mov: "shortvideo", m4v: "shortvideo", "3gp": "shortvideo",
}

/** Otherwise, by category. */
const BY_KIND: Record<FileKind, string> = {
  pdf: "pdf",
  image: "image",
  video: "video",
  audio: "audio",
  doc: "doc",
  sheet: "excle",
  slides: "pptx",
  archive: "zip",
  code: "code",
  app: "exe",
  other: "text",
}

export function fileIconUrl(name: string, mime?: string) {
  return ICON[BY_EXT[fileExt(name)] ?? BY_KIND[fileKind(name, mime)]] ?? ICON.text
}

export function FileTypeIcon({ name, mime, size = 44, className }: { name: string; mime?: string; size?: number; className?: string }) {
  const kind = fileKind(name, mime)
  const ext = fileExt(name).toUpperCase()
  return (
    <img
      src={fileIconUrl(name, mime)}
      alt={`${KIND_STYLE[kind].label}${ext ? `, ${ext}` : ""}`}
      width={size}
      height={size}
      draggable={false}
      className={cn("shrink-0 drop-shadow-[0_1px_1.5px_rgba(17,17,17,.12)] select-none", className)}
      style={{ width: size, height: size }}
    />
  )
}
