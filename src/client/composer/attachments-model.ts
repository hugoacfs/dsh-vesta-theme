/**
 * What a draft attachment's chip says (Attachments.tsx): its state, its size and kind in words, and the files a drop
 * carries.
 */
import { APP_FILE_DRAG_TYPE, type DraftAttachment, type DraftUpload } from '../dsh.ts'

/** Where a chip stands: on its way up, there, failed (can be tried again) or refused by the harness (cannot). */
export type ChipState = 'uploading' | 'ready' | 'failed' | 'refused'

/**
 * A chip's state from DSH's upload record. A file uploads from the moment it is added, so one with no record yet is
 * on its way; an image with no record is sent with the message and is ready as it is.
 * @param attachment - the draft.
 * @param upload - its upload record, if any.
 * @returns the state.
 */
export function chipState(attachment: Pick<DraftAttachment, 'kind'>, upload: DraftUpload | undefined): ChipState {
  if (upload === undefined) return attachment.kind === 'file' ? 'uploading' : 'ready'
  if (upload.status === 'error') return upload.reason === undefined ? 'failed' : 'refused'
  return upload.status === 'ready' ? 'ready' : 'uploading'
}

/**
 * How far an upload is, when DSH knows the total.
 * @param upload - the upload record.
 * @returns a fraction from 0 to 1, or undefined while it is not known.
 */
export function uploadProgress(upload: DraftUpload | undefined): number | undefined {
  if (upload?.status !== 'uploading' || upload.total === undefined || upload.total <= 0) return undefined
  return Math.min(1, Math.max(0, upload.loaded / upload.total))
}

/**
 * A size in the reader's units: whole bytes, then one decimal under ten of a unit and none above.
 * @param bytes - the size in bytes.
 * @returns for example `512 B`, `2.3 KB`, `176 KB`, `1.2 MB`.
 */
export function fileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${String(Math.round(bytes))} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1 }
  return `${value < 10 ? value.toFixed(1) : String(Math.round(value))} ${units[unit] ?? 'TB'}`
}

/**
 * A file's kind as its extension says it, for the chip's second line.
 * @param name - the file's name.
 * @returns the extension in capitals (`PDF`), or an empty string for a name without a short one.
 */
export function fileKind(name: string): string {
  const dot = name.lastIndexOf('.')
  if (dot <= 0 || dot === name.length - 1) return ''
  const extension = name.slice(dot + 1)
  return /^[a-z0-9]{1,5}$/i.test(extension) ? extension.toUpperCase() : ''
}

/**
 * Whether a drag carries files for the composer: files from the device, or a file dragged from inside the app (an
 * image in a message), which counts only over the composer itself.
 * @param event - the drag event.
 * @returns the transfer, or null for any other drag (text, a link, a tab).
 */
export function fileTransfer(event: DragEvent): DataTransfer | null {
  const transfer = event.dataTransfer
  if (transfer === null) return null
  const types = [...transfer.types]
  const own = types.includes(APP_FILE_DRAG_TYPE)
  if (!own && !types.includes('Files')) return null
  if (own && !(event.target instanceof Element && event.target.closest('[data-composer-card]') !== null)) return null
  return transfer
}

/**
 * The dropped files that are folders. A dropped folder looks like an empty file, so only the browser's entry API can
 * tell; DSH decides what a folder means (a reference in the desktop app, a refusal in the browser).
 * @param transfer - the drop.
 * @param files - its files, in order.
 * @returns the folders among them.
 */
export function droppedFolders(transfer: DataTransfer, files: readonly File[]): Set<File> {
  const folders = new Set<File>()
  let at = 0
  for (const item of transfer.items) {
    if (item.kind !== 'file') continue
    const file = files[at++]
    if (file !== undefined && typeof item.webkitGetAsEntry === 'function' && item.webkitGetAsEntry()?.isDirectory === true) folders.add(file)
  }
  return folders
}

/** What the drop watch needs from the composer. */
export interface FileDropTarget {
  /** Whether files may be added now. */
  accepts: () => boolean
  add: (files: readonly File[], folders: ReadonlySet<File>) => void
  /** Show or hide the invitation (files from the device only: an in-app drag has its own feedback). */
  invite: (on: boolean) => void
  /** Resolve an in-app drag to its file. */
  readAppDrag: ((transfer: DataTransfer) => File | undefined) | undefined
}

/**
 * Watch the page for dragged files: invite while they are over it, add them where they drop.
 * @param target - the composer's side.
 * @param doc - the page.
 * @returns a function that stops.
 */
export function watchFileDrops(target: FileDropTarget, doc: Document = document): () => void {
  // Enter and leave fire for every element crossed: the count says when the drag has really left.
  let depth = 0
  const reset = (): void => { depth = 0; target.invite(false) }
  const onEnter = (event: DragEvent): void => {
    const transfer = fileTransfer(event)
    if (transfer === null) return
    event.preventDefault()
    depth += 1
    if (!transfer.types.includes(APP_FILE_DRAG_TYPE)) target.invite(true)
  }
  const onOver = (event: DragEvent): void => {
    const transfer = fileTransfer(event)
    if (transfer === null) return
    event.preventDefault()
    transfer.dropEffect = target.accepts() ? 'copy' : 'none'
  }
  const onLeave = (event: DragEvent): void => {
    if (fileTransfer(event) === null) return
    depth = Math.max(0, depth - 1)
    if (depth === 0) target.invite(false)
    const view = doc.defaultView
    const outside = view !== null && (event.clientX <= 0 || event.clientY <= 0 || event.clientX >= view.innerWidth || event.clientY >= view.innerHeight)
    if ((event.target === doc.documentElement || event.target === doc.body) && outside) reset()
  }
  const onDrop = (event: DragEvent): void => {
    const transfer = fileTransfer(event)
    if (transfer === null) return
    event.preventDefault()
    reset()
    if (!target.accepts()) return
    const own = transfer.types.includes(APP_FILE_DRAG_TYPE) ? target.readAppDrag?.(transfer) : undefined
    const files = own === undefined ? [...transfer.files] : [own]
    if (files.length > 0) target.add(files, droppedFolders(transfer, files))
  }
  doc.addEventListener('dragenter', onEnter)
  doc.addEventListener('dragover', onOver)
  doc.addEventListener('dragleave', onLeave)
  doc.addEventListener('drop', onDrop)
  doc.defaultView?.addEventListener('dragend', reset)
  return () => {
    doc.removeEventListener('dragenter', onEnter)
    doc.removeEventListener('dragover', onOver)
    doc.removeEventListener('dragleave', onLeave)
    doc.removeEventListener('drop', onDrop)
    doc.defaultView?.removeEventListener('dragend', reset)
  }
}
