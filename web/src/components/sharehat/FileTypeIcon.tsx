import { FileArchiveIcon, FileAudioIcon, FileCodeIcon, FileIcon, FileImageIcon, FileSpreadsheetIcon, FileTextIcon, FileVideoIcon, PackageIcon, PresentationIcon, type LucideIcon } from "lucide-react"
import { extLabel, fileKind, KIND_STYLE, type FileKind } from "@/lib/fileTypes"
import { cn } from "@/lib/utils"

const GLYPH: Record<FileKind, LucideIcon> = {
  pdf: FileTextIcon,
  image: FileImageIcon,
  video: FileVideoIcon,
  audio: FileAudioIcon,
  doc: FileTextIcon,
  sheet: FileSpreadsheetIcon,
  slides: PresentationIcon,
  archive: FileArchiveIcon,
  code: FileCodeIcon,
  app: PackageIcon,
  other: FileIcon,
}

/**
 * A little document: tinted page with a folded corner, a category glyph and an
 * extension badge ("PDF", "DOCX"). Readable on any pastel card.
 */
export function FileTypeIcon({ name, mime, size = 44, className }: { name: string; mime?: string; size?: number; className?: string }) {
  const kind = fileKind(name, mime)
  const s = KIND_STYLE[kind]
  const Glyph = GLYPH[kind]
  const label = extLabel(name)
  const h = Math.round(size * 1.18)
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: h }} role="img" aria-label={`${s.label}, ${label}`}>
      <svg viewBox="0 0 40 47" width={size} height={h} aria-hidden className="drop-shadow-[0_1px_1.5px_rgba(17,17,17,.12)]">
        <path d="M6 0.5h20.5L39.5 13.5V41a5.5 5.5 0 0 1-5.5 5.5H6A5.5 5.5 0 0 1 .5 41V6A5.5 5.5 0 0 1 6 .5z" fill="#fff" />
        <path d="M6 0.5h20.5L39.5 13.5V41a5.5 5.5 0 0 1-5.5 5.5H6A5.5 5.5 0 0 1 .5 41V6A5.5 5.5 0 0 1 6 .5z" fill={s.soft} fillOpacity=".55" stroke={s.strong} strokeOpacity=".35" strokeWidth="1" />
        <path d="M26.5 0.5V9a4.5 4.5 0 0 0 4.5 4.5h8.5z" fill={s.strong} fillOpacity=".4" />
      </svg>
      <Glyph aria-hidden className="absolute" style={{ color: s.strong, width: size * 0.46, height: size * 0.46, left: size * 0.22, top: size * 0.24 }} strokeWidth={2.1} />
      <span
        aria-hidden
        className="tabular absolute flex items-center justify-center rounded-[4px] font-bold tracking-wide text-white"
        style={{ background: s.strong, left: -size * 0.08, bottom: size * 0.1, height: Math.max(12, size * 0.32), minWidth: size * 0.62, padding: `0 ${Math.max(2, size * 0.07)}px`, fontSize: Math.max(7, size * (label.length > 3 ? 0.2 : 0.23)) }}
      >
        {label}
      </span>
    </span>
  )
}
