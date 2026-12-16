/**
 * The files waiting in the composer, drawn by the theme in DSH's attachments seat: one chip each, in the family of
 * the foot's pills (the same fill, hairline finish and corner).
 *
 * - **Every chip says the same things in the same places**: a picture of the file (the image itself, or a glyph), its
 *   name, its kind and size, and a remove button that is always there. Nothing waits for a hover.
 * - **States are words, not just colours**: "Uploading 40%" with a bar along the chip's foot, "Upload failed · Try
 *   again" (the chip is then the retry button), or the harness's own reason when it refused the file (retrying cannot
 *   help, so the reason stays in sight until the chip is removed).
 * - **Chips wrap** onto more lines rather than hiding behind arrows; past three lines the strip scrolls.
 * - A press on an image opens it in the kit's sheet. Files dragged over the page get one calm invitation; dropping
 *   adds them through DSH's own checks (limits, folders, a busy composer), as do the + menu and a paste.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { AttachmentsOwnerProps, DraftAttachment, DraftUpload, Translate } from '../dsh.ts'
import { Icon, Sheet, Spinner, type IconName } from '../kit/index.ts'
import type { VestaAddKey } from './add-locales.ts'
import { chipState, fileKind, fileSize, uploadProgress, watchFileDrops, type ChipState } from './attachments-model.ts'
import css from './Attachments.module.css'

/**
 * Whether this is a touch screen: there the focus is not moved to the editor (no keyboard nobody asked for).
 * @returns true for a coarse pointer.
 */
function touchScreen(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

/**
 * The composer's editor, found from inside its card.
 * @param inside - an element in the card.
 * @returns DSH's editor, or undefined.
 */
function editorOf(inside: Element | null): HTMLElement | undefined {
  return inside?.closest('[data-composer-card]')?.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]') ?? undefined
}

/** What the composer part injects (index.ts). */
export interface AttachmentsInjected {
  /** DSH's reader of in-app file drags, when this harness has one. */
  readAppDrag?: ((transfer: DataTransfer) => File | undefined) | undefined
}

/** Props of the attachments seat as DSH's renderer hands them. */
export type AttachmentsProps = AttachmentsOwnerProps & AttachmentsInjected & { t: Translate<VestaAddKey> }

/** A file chip's glyph, by kind. */
const KIND_ICONS: Readonly<Record<string, IconName>> = {
  PDF: 'file-text', TXT: 'file-text', MD: 'file-text', DOC: 'file-text', DOCX: 'file-text', RTF: 'file-text',
  CSV: 'database', XLS: 'database', XLSX: 'database', JSON: 'code', JS: 'code', TS: 'code', PY: 'code', HTML: 'code', CSS: 'code',
  ZIP: 'archive', GZ: 'archive', TAR: 'archive', '7Z': 'archive',
}

/** Props of one chip. */
interface ChipProps {
  attachment: DraftAttachment
  upload: DraftUpload | undefined
  refusal: (reason: string) => string
  open: () => void
  retry: () => void
  /** Remove the file; the button pressed, to know where the focus was. */
  remove: (button: HTMLElement) => void
  t: Translate<VestaAddKey>
}

/**
 * A chip's second line.
 * @param state - the chip's state.
 * @param attachment - the draft.
 * @param upload - its upload record.
 * @param refusal - the harness's refusal in words.
 * @param t - copy.
 * @returns the kind and size, or what the upload is doing.
 */
export function chipNote(state: ChipState, attachment: DraftAttachment, upload: DraftUpload | undefined, refusal: (reason: string) => string, t: Translate<VestaAddKey>): string {
  if (state === 'uploading') {
    const progress = uploadProgress(upload)
    return progress === undefined ? t('files.uploading') : t('files.uploadingPercent', { percent: Math.round(progress * 100) })
  }
  if (state === 'failed') return t('files.failed')
  if (state === 'refused' && upload?.status === 'error' && upload.reason !== undefined) return refusal(upload.reason)
  const kind = fileKind(attachment.file.name) || t(attachment.kind === 'image' ? 'files.image' : 'files.file')
  return [kind, fileSize(attachment.file.size)].filter(part => part !== '').join(' · ')
}

/**
 * One attachment.
 * @param props - chip props.
 * @returns the chip.
 */
function FileChip({ attachment, upload, refusal, open, retry, remove, t }: ChipProps) {
  const state = chipState(attachment, upload)
  const name = attachment.file.name || t(attachment.kind === 'image' ? 'files.image' : 'files.file')
  const note = chipNote(state, attachment, upload, refusal, t)
  const progress = uploadProgress(upload)
  const picture = (
    <span className={css.picture} aria-hidden="true">
      {attachment.kind === 'image'
        ? <img src={attachment.previewUrl} alt="" draggable={false} />
        : <Icon name={KIND_ICONS[fileKind(attachment.file.name)] ?? 'file-text'} />}
      {state === 'uploading' ? <span className={css.veil}><Spinner size={16} /></span> : null}
      {state === 'failed' ? <span className={css.veil}><Icon name="arrow-clockwise" /></span> : null}
      {state === 'refused' ? <span className={css.veil}><Icon name="warning" /></span> : null}
    </span>
  )
  const text = (
    <span className={css.text}>
      <span className={css.name}>{name}</span>
      <span className={css.note}>{note}</span>
    </span>
  )
  // The chip's body is a button when a press does something: view an image, or try a failed upload again.
  const action = state === 'failed' ? retry : attachment.kind === 'image' && state !== 'refused' ? open : undefined
  return (
    <div className={css.chip} data-vesta-attachment={attachment.kind} data-state={state} title={state === 'refused' ? note : name}>
      {action === undefined
        ? <span className={css.body}>{picture}{text}</span>
        : (
            <button
              type="button"
              className={css.body}
              aria-label={`${t(state === 'failed' ? 'files.retry' : 'files.open', { name })}, ${note}`}
              onClick={action}
            >
              {picture}{text}
            </button>
          )}
      <button type="button" className={css.remove} data-vesta-attachment-remove="" aria-label={t('files.remove', { name })} title={t('files.remove', { name })} onClick={(event) => { remove(event.currentTarget) }}>
        {/* In a span: the composer's own rules find DSH's stop button by a drawing directly inside a button. */}
        <span className={css.glyph}><Icon name="x" weight="bold" /></span>
      </button>
      {state === 'uploading' ? (
        <span className={css.track} aria-hidden="true">
          <span className={css.bar} data-unknown={progress === undefined || undefined} style={{ '--at': String(progress ?? 0) } as CSSProperties} />
        </span>
      ) : null}
    </div>
  )
}

/**
 * The attachments seat: the chips, the drop invitation and the image preview.
 * @param props - what DSH hands the seat, and copy.
 * @returns the seat's content (nothing in the card while no file waits).
 */
export function Attachments({ attachments, canAcceptDrop, onAddFiles, onRemoveAttachment, uploads, onRetryFile, uploadFailureText, dropLimits, readAppDrag, t }: AttachmentsProps) {
  const seat = useRef<HTMLSpanElement>(null)
  const [inviting, setInviting] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  // The watch is installed once and reads the composer's latest answers through this.
  const live = useRef({ canAcceptDrop, onAddFiles, readAppDrag })
  live.current = { canAcceptDrop, onAddFiles, readAppDrag }
  useEffect(() => watchFileDrops({
    accepts: () => live.current.canAcceptDrop,
    add: (files, folders) => { live.current.onAddFiles(files, folders) },
    invite: setInviting,
    readAppDrag: transfer => live.current.readAppDrag?.(transfer),
  }), [])

  const list = Array.isArray(attachments) ? attachments : []
  // A file just added lands at the strip's end: bring it into sight (the strip scrolls sideways on touch, down under
  // a mouse once it holds more than three lines).
  const strip = useRef<HTMLDivElement>(null)
  const count = useRef(list.length)
  useEffect(() => {
    const grew = list.length > count.current
    count.current = list.length
    const el = strip.current
    if (grew && el !== null) { el.scrollLeft = el.scrollWidth; el.scrollTop = el.scrollHeight }
  }, [list.length])
  // A chip removed from the keyboard takes its button with it: the focus goes on to the next chip's remove (the one
  // that took its place, else the one before), and to the editor once the last chip is gone, never to the page.
  const refocus = useRef<number | null>(null)
  const ids = list.map(attachment => attachment.id).join('\n')
  useEffect(() => {
    const at = refocus.current
    refocus.current = null
    if (at === null) return
    const removes = [...(strip.current?.querySelectorAll<HTMLElement>('[data-vesta-attachment-remove]') ?? [])]
    const next = removes[Math.min(at, removes.length - 1)]
    if (next !== undefined) { next.focus({ preventScroll: true }); return }
    if (!touchScreen()) editorOf(seat.current)?.focus({ preventScroll: true })
  }, [ids])
  const removeAt = (attachment: DraftAttachment, index: number, button: HTMLElement): void => {
    // Only when the focus was on the chip: a press that moved no focus (a tap in Safari) moves none now.
    if (button.contains(document.activeElement)) refocus.current = index
    onRemoveAttachment(attachment.id)
  }
  const viewed = list.find(attachment => attachment.id === viewing && attachment.kind === 'image')
  // The sheet keeps the picture while it leaves.
  const lastViewed = useRef(viewed)
  if (viewed !== undefined) lastViewed.current = viewed
  const shown = viewed ?? lastViewed.current
  const shownName = shown === undefined ? '' : shown.file.name || t('files.image')

  return (
    <>
      <span ref={seat} hidden />
      {inviting && typeof document !== 'undefined' ? createPortal(
        <div className={css.invite} data-vesta-drop={canAcceptDrop ? 'open' : 'blocked'} role="status">
          <div className={css.inviteCard}>
            <span className={css.inviteTile} aria-hidden="true"><Icon name={canAcceptDrop ? 'upload-simple' : 'warning'} /></span>
            <span className={css.inviteTitle}>{t(canAcceptDrop ? 'drop.title' : 'drop.blocked')}</span>
            {canAcceptDrop && dropLimits !== undefined ? <span className={css.inviteNote}>{t('drop.limits', { count: dropLimits.count, size: dropLimits.size })}</span> : null}
          </div>
        </div>,
        document.body,
      ) : null}
      {list.length > 0 ? (
        <div ref={strip} className={css.strip} role="group" aria-label={t('files.group')} data-vesta-attachments="">
          {list.map((attachment, index) => (
            <FileChip
              key={attachment.id}
              attachment={attachment}
              upload={uploads[attachment.id]}
              refusal={uploadFailureText}
              open={() => { setViewing(attachment.id) }}
              retry={() => { onRetryFile(attachment.id) }}
              remove={(button) => { removeAt(attachment, index, button) }}
              t={t}
            />
          ))}
        </div>
      ) : null}
      <Sheet open={viewed !== undefined} onClose={() => { setViewing(null) }} title={shownName} label={`${t('files.preview')}: ${shownName}`} closeLabel={t('files.close')}>
        {shown !== undefined && shown.kind === 'image' ? <img className={css.previewImage} src={shown.previewUrl} alt={shownName} /> : null}
      </Sheet>
    </>
  )
}
