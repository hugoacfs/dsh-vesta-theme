/**
 * Bottom sheet: rises from the bottom on the phone with a grabber and
 * spring motion; a drag down past the threshold, a tap on the dimmed
 * backdrop or Escape closes it. On wide screens the same content opens as a
 * centred panel. Rendered into `document.body`; focus moves into the sheet
 * on open and returns to the opener on close.
 */
import clsx from 'clsx'
import { useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import css from './Sheet.module.css'

/** Sheet props. */
export interface SheetProps {
  open: boolean
  onClose: () => void
  /** Title in the sheet header; also the dialog's accessible name. */
  title?: ReactNode
  /** Accessible name when the title is not plain text. */
  label?: string | undefined
  children: ReactNode
  className?: string | undefined
}

/** Pixels of downward drag that dismiss the sheet. */
const DISMISS_DRAG = 90

/**
 * Render a sheet while open.
 * @param props - sheet props.
 * @returns the portal, or null when closed.
 */
export function Sheet({ open, onClose, title, label, children, className }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(0)
  const start = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    panel.current?.focus()
    const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  const onDown = (event: ReactPointerEvent): void => {
    start.current = event.clientY
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }
  const onMove = (event: ReactPointerEvent): void => {
    if (start.current !== undefined) setDrag(Math.max(0, event.clientY - start.current))
  }
  const onUp = (): void => {
    if (start.current === undefined) return
    start.current = undefined
    if (drag > DISMISS_DRAG) onClose()
    setDrag(0)
  }

  return createPortal(
    <div className={css.layer}>
      <div className={css.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? (typeof title === 'string' ? title : undefined)}
        tabIndex={-1}
        className={clsx(css.sheet, drag > 0 && css.dragging, className)}
        style={drag > 0 ? { transform: `translateY(${drag}px)` } : undefined}
      >
        <div className={css.handleArea} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className={css.grabber} />
          {title !== undefined ? <div className={css.title}>{title}</div> : null}
        </div>
        <div className={css.body}>{children}</div>
      </div>
    </div>,
    document.body,
  )
}
