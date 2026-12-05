export type FileKind = "pdf" | "image" | "video" | "audio" | "doc" | "sheet" | "slides" | "archive" | "code" | "app" | "other"

const BY_EXT: Record<string, FileKind> = {}
const add = (kind: FileKind, exts: string) => exts.split(" ").forEach((e) => (BY_EXT[e] = kind))
add("pdf", "pdf")
add("image", "png jpg jpeg gif webp svg heic heif bmp tif tiff avif ico raw")
add("video", "mp4 mov webm mkv avi m4v 3gp wmv")
add("audio", "mp3 wav m4a aac flac ogg opus wma")
add("doc", "doc docx txt rtf odt md pages epub")
add("sheet", "xls xlsx csv tsv ods numbers")
add("slides", "ppt pptx key odp")
add("archive", "zip rar 7z tar gz tgz bz2 xz")
add("code", "js jsx ts tsx json html css scss py java kt swift c cpp h cs go rs rb php sh sql yml yaml xml ipynb")
add("app", "apk exe dmg msi pkg deb appimage iso")

/** Category colours: `strong` carries white text (≥ 4.5:1), `soft` is the page tint. */
export const KIND_STYLE: Record<FileKind, { strong: string; soft: string; label: string }> = {
  pdf: { strong: "#C8312B", soft: "#FDECEB", label: "PDF document" },
  image: { strong: "#0E7C66", soft: "#DFF5EF", label: "Image" },
  video: { strong: "#5B4BC4", soft: "#ECE9FB", label: "Video" },
  audio: { strong: "#B4540A", soft: "#FDEEDD", label: "Audio" },
  doc: { strong: "#2B5BD7", soft: "#E6EDFC", label: "Document" },
  sheet: { strong: "#11683A", soft: "#DDF6E6", label: "Spreadsheet" },
  slides: { strong: "#C2410C", soft: "#FDEBDD", label: "Presentation" },
  archive: { strong: "#8A5A00", soft: "#FBF0D6", label: "Archive" },
  code: { strong: "#111111", soft: "#ECEDEF", label: "Code" },
  app: { strong: "#4B5563", soft: "#ECEDEF", label: "App installer" },
  other: { strong: "#5F6269", soft: "#F0F1F3", label: "File" },
}

export function fileExt(name: string) {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name.trim())
  return m ? m[1].toLowerCase() : ""
}

export function fileKind(name: string, mime = ""): FileKind {
  const ext = fileExt(name)
  if (BY_EXT[ext]) return BY_EXT[ext]
  if (mime === "application/pdf") return "pdf"
  if (mime.startsWith("image/")) return "image"
  if (mime.startsWith("video/")) return "video"
  if (mime.startsWith("audio/")) return "audio"
  if (mime.startsWith("text/")) return "doc"
  return "other"
}

/** Short label for the badge: "PDF", "DOCX", "FILE". */
export function extLabel(name: string) {
  const ext = fileExt(name)
  return ext && ext.length <= 4 ? ext.toUpperCase() : "FILE"
}
