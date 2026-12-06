import type { Zippable } from "fflate"

/** Bundle files into one ZIP (stored, not compressed: photos and videos don't shrink anyway). */
export async function makeZip(entries: { path: string; data: Uint8Array }[]): Promise<Blob> {
  const { zip } = await import("fflate") // loaded only when someone zips
  const tree: Zippable = {}
  const used = new Set<string>()
  for (const e of entries) {
    let name = e.path.replace(/^\/+/, "") || "file"
    // Keep names unique inside the zip.
    for (let n = 2; used.has(name); n++) name = e.path.replace(/(\.[^./]+)?$/, ` (${n})$1`)
    used.add(name)
    tree[name] = [e.data, { level: 0 }]
  }
  return new Promise((resolve, reject) => zip(tree, (err, out) => (err ? reject(err) : resolve(new Blob([out as BlobPart], { type: "application/zip" })))))
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000)
}

/** Received files (blob URLs) → one ZIP download. */
export async function saveAllAsZip(files: { name: string; url?: string }[], zipName: string) {
  const entries = await Promise.all(
    files.filter((f) => f.url).map(async (f) => ({ path: f.name, data: new Uint8Array(await (await fetch(f.url!)).arrayBuffer()) }))
  )
  download(await makeZip(entries), zipName)
}

/** A dropped or picked folder → one "Folder.zip" file, keeping the folder structure inside. */
export async function zipFolder(files: { file: File; path: string }[], folderName: string): Promise<File> {
  const entries = await Promise.all(files.map(async (f) => ({ path: f.path, data: new Uint8Array(await f.file.arrayBuffer()) })))
  const blob = await makeZip(entries)
  return new File([blob], `${folderName || "Folder"}.zip`, { type: "application/zip" })
}

/** Read a dropped folder (DataTransferItem entries) recursively. */
export async function readDroppedFolders(items: DataTransferItemList): Promise<{ folders: { name: string; files: { file: File; path: string }[] }[]; loose: File[] }> {
  const folders: { name: string; files: { file: File; path: string }[] }[] = []
  const loose: File[] = []
  const entries = Array.from(items)
    .map((i) => (i.kind === "file" ? i.webkitGetAsEntry?.() : null))
    .filter((e): e is FileSystemEntry => !!e)
  const fileOf = (e: FileSystemFileEntry) => new Promise<File>((res, rej) => e.file(res, rej))
  const walk = async (dir: FileSystemDirectoryEntry, prefix: string, out: { file: File; path: string }[]) => {
    const reader = dir.createReader()
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej))
      if (!batch.length) break
      for (const e of batch) {
        if (e.isFile) out.push({ file: await fileOf(e as FileSystemFileEntry), path: `${prefix}${e.name}` })
        else if (e.isDirectory) await walk(e as FileSystemDirectoryEntry, `${prefix}${e.name}/`, out)
      }
    }
  }
  for (const e of entries) {
    if (e.isDirectory) {
      const files: { file: File; path: string }[] = []
      await walk(e as FileSystemDirectoryEntry, `${e.name}/`, files)
      folders.push({ name: e.name, files })
    } else if (e.isFile) loose.push(await fileOf(e as FileSystemFileEntry))
  }
  return { folders, loose }
}
