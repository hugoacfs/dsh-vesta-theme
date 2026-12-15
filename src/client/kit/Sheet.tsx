/**
 * Bottom sheet: rises from the bottom on the phone with a grabber that drags it.
 * It follows the finger (the backdrop fading with it), settles with the spring, closes on a flick or a drag past the
 * threshold, and can rest at two heights (`detents`). A tap on the scrim, Escape or the close button closes it, and it
 * leaves with an exit animation rather than a cut; a sheet flicked closed keeps the flick's speed. On wide screens the
 * same content opens as a centred panel, or, given an `anchor`, as a compact popover menu under that control.
 * Rendered into `document.body`; focus moves into the sheet on open, stays inside while it is the top sheet, and
 * returns to the opener on close.
 */
import clsx from 'clsx'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon.tsx'
import { placePopover, popoverProperties } from './popover-place.ts'
import { DUR_BASE_MS, DUR_SLOW_MS, PHONE_QUERY, VelocityTracker, dragProgress, exitMotion, prefersReducedMotion, releaseOutcome, rubberBand, type Detent } from './sheet-physics.ts'
import css from './Sheet.module.css'

export type { Detent } from './sheet-physics.ts'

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
  /**
   * Heights the sheet can rest at on the phone, the first being where it opens: `medium` (about half the screen) and
   * `large` (nearly all of it). Omit for one height that fits the content.
   */
  detents?: readonly Detent[] | undefined
  /** Accessible name of the close button. */
  closeLabel?: string | undefined
  /**
   * The control that opened the sheet. On wide screens the sheet then opens as a compact popover menu under it (no
   * dim, no title bar) rather than a centred panel; on the phone it is still a bottom sheet. Focus returns to it on
   * close, also when the tap that opened the sheet did not focus it (WebKit does not focus tapped buttons). A right
   * click gives the pointer's place instead (`pointAnchor`).
   */
  anchor?: SheetAnchor | null | undefined
}

/** What a popover opens at: a control, or a place in the window. */
export type SheetAnchor = HTMLElement | { getBoundingClientRect: () => { left: number; top: number; bottom: number } }

/**
 * The place of a right click, as a popover's anchor: a context menu opens where the pointer is. The menu key and
 * Shift+F10 send a click with no pointer (0, 0 in some browsers): the menu then opens at the control.
 * @param event - the context menu event.
 * @returns the anchor.
 */
export function pointAnchor(event: { clientX: number; clientY: number; currentTarget: HTMLElement }): SheetAnchor {
  const { clientX: left, clientY: top } = event
  return left === 0 && top === 0 ? event.currentTarget : { getBoundingClientRect: () => ({ left, top, bottom: top }) }
}

/** Open sheets, the most recent last: only the top one takes Escape and keeps focus. */
const stack: HTMLElement[] = []

/** What can take focus inside the sheet. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

/**
 * The controls Tab moves between inside an element.
 * @param root - the element.
 * @returns its focusable descendants, in document order.
 */
function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => !el.hasAttribute('inert') && el.getAttribute('aria-hidden') !== 'true')
}

/**
 * Render a sheet while open, and through its exit animation after.
 * @param props - sheet props.
 * @returns the portal, or null when closed.
 */
export function Sheet({ open, onClose, title, label, children, className, detents, closeLabel = 'Close', anchor }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(open)
  const [detent, setDetent] = useState<Detent | undefined>(detents?.[0])
  const drag = useRef<{ startY: number; height: number; offset: number; tracker: VelocityTracker } | undefined>(undefined)
  const close = useRef(onClose)
  close.current = onClose
  const [place, setPlace] = useState<CSSProperties | undefined>(undefined)
  const anchorRef = useRef(anchor)
  anchorRef.current = anchor

  // Opening shows the sheet at once (during render, so there is no empty frame); closing keeps it for the exit.
  if (open && !shown) {
    setShown(true)
    setDetent(detents?.[0])
  }

  useEffect(() => {
    if (open || !shown) return undefined
    const timer = window.setTimeout(() => { setShown(false) }, prefersReducedMotion() ? DUR_BASE_MS : DUR_SLOW_MS)
    return () => { window.clearTimeout(timer) }
  }, [open, shown])

  // The popover sits under its anchor, kept inside the window, or above it when there is no room below.
  useLayoutEffect(() => {
    if (anchor == null) { setPlace(undefined); return undefined }
    // Closing keeps the place, so the exit runs where the popover was.
    if (!open) return undefined
    const measure = (): void => {
      const size = { width: panel.current?.offsetWidth ?? 0, height: panel.current?.offsetHeight ?? 0 }
      setPlace(popoverProperties(placePopover(anchor.getBoundingClientRect(), size, { width: window.innerWidth, height: window.innerHeight })) as CSSProperties)
    }
    measure()
    window.addEventListener('resize', measure)
    // Content that arrives after opening (a catalogue still loading) changes the height: place it again.
    const observer = typeof ResizeObserver === 'function' && panel.current !== null ? new ResizeObserver(measure) : undefined
    if (panel.current !== null) observer?.observe(panel.current)
    return () => { window.removeEventListener('resize', measure); observer?.disconnect() }
  }, [open, anchor])

  // Noted while rendering the opening, for when an `autoFocus` field in the sheet has the focus by the time effects run.
  const focusedBefore = useRef<HTMLElement | undefined>(undefined)
  const wasOpen = useRef(false)
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    const active = document.activeElement
    focusedBefore.current = active instanceof HTMLElement && active !== document.body ? active : undefined
  }
  wasOpen.current = open

  useEffect(() => {
    const sheet = panel.current
    if (!open || sheet === null) return undefined
    const active = document.activeElement
    const outside = active instanceof HTMLElement && active !== document.body && !sheet.contains(active) ? active : undefined
    const opener = outside ?? focusedBefore.current ?? (anchorRef.current instanceof HTMLElement ? anchorRef.current : undefined)
    // A sheet reopened during its exit drops the exit's flick timing.
    sheet.style.animationDuration = ''
    sheet.style.animationTimingFunction = ''
    if (backdrop.current !== null) backdrop.current.style.animationDuration = ''
    stack.push(sheet)
    // A field that asked for the focus keeps it, so a name can be typed at once.
    if (!sheet.contains(document.activeElement)) sheet.focus()
    const top = (): boolean => stack[stack.length - 1] === sheet
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && top()) { event.stopPropagation(); close.current() }
    }
    // Focus that leaves the top sheet (a click on the page behind, a screen reader's swipe) comes back to it.
    const onFocusIn = (event: FocusEvent): void => {
      if (top() && event.target instanceof Node && !sheet.contains(event.target)) sheet.focus()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onFocusIn)
      const at = stack.indexOf(sheet)
      if (at >= 0) stack.splice(at, 1)
      opener?.focus()
    }
  }, [open])

  if ((!open && !shown) || typeof document === 'undefined') return null
  const closing = !open

  const onTab = (event: ReactKeyboardEvent): void => {
    const sheet = panel.current
    if (event.key !== 'Tab' || sheet === null) return
    const items = focusables(sheet)
    const first = items[0]
    const last = items[items.length - 1]
    if (first === undefined || last === undefined) { event.preventDefault(); return }
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === sheet)) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus() }
  }

  const paint = (offset: number, height: number): void => {
    const sheet = panel.current
    if (sheet === null) return
    sheet.style.transform = offset === 0 ? '' : `translateY(${String(rubberBand(offset))}px)`
    if (backdrop.current !== null) backdrop.current.style.opacity = String(1 - dragProgress(offset, height))
  }

  const onDown = (event: ReactPointerEvent): void => {
    const sheet = panel.current
    if (sheet === null || closing || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return
    if (typeof window.matchMedia === 'function' && !window.matchMedia(PHONE_QUERY).matches) return
    const tracker = new VelocityTracker()
    tracker.add(event.clientY, event.timeStamp)
    drag.current = { startY: event.clientY, height: sheet.getBoundingClientRect().height, offset: 0, tracker }
    sheet.dataset.dragging = ''
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  }
  const onMove = (event: ReactPointerEvent): void => {
    const state = drag.current
    if (state === undefined) return
    state.offset = event.clientY - state.startY
    state.tracker.add(event.clientY, event.timeStamp)
    paint(state.offset, state.height)
  }
  const onUp = (event: ReactPointerEvent): void => {
    const state = drag.current
    const sheet = panel.current
    if (state === undefined || sheet === null) return
    drag.current = undefined
    delete sheet.dataset.dragging
    const outcome = event.type === 'pointercancel'
      ? { kind: 'settle' as const, detent }
      : releaseOutcome({ offset: state.offset, velocity: state.tracker.velocity(), detent, detents })
    if (outcome.kind === 'close') {
      // The exit starts from where the finger left the sheet and keeps the flick's speed.
      const motion = exitMotion(state.height - Math.max(0, state.offset), state.tracker.velocity())
      sheet.style.animationDuration = `${String(motion.duration)}ms`
      sheet.style.animationTimingFunction = motion.easing
      if (backdrop.current !== null) backdrop.current.style.animationDuration = `${String(motion.duration)}ms`
      close.current()
      return
    }
    setDetent(outcome.detent)
    paint(0, state.height)
  }

  return createPortal(
    <div className={clsx(css.layer, closing && css.closing, anchor != null && css.popover)} data-vesta-sheet="" data-vesta-popover={anchor != null ? '' : undefined} style={place}>
      <div ref={backdrop} className={css.backdrop} onClick={() => { if (!closing) close.current() }} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? (typeof title === 'string' ? title : undefined)}
        tabIndex={-1}
        className={clsx(css.sheet, className)}
        data-detent={detent}
        onKeyDown={onTab}
      >
        <div className={css.handleArea} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className={css.grabber} aria-hidden="true" />
          <div className={css.header}>
            {title !== undefined ? <div className={css.title}>{title}</div> : null}
            <button
              type="button"
              className={css.close}
              aria-label={closeLabel}
              title={closeLabel}
              onPointerDown={event => { event.stopPropagation() }}
              onClick={() => { if (!closing) close.current() }}
            >
              <Icon name="x" weight="bold" />
            </button>
          </div>
        </div>
        <div className={css.body}>{children}</div>
      </div>
    </div>,
    document.body,
  )
}
