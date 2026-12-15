/**
 * The phone's back swipe: a strip along a screen's left
 * edge. Dragging it right pulls the previous screen in under the finger;
 * letting go past a third of the width, or with a quick flick, goes back,
 * otherwise the screen springs back. The frame puts one on the chat (back to
 * the list); the chat list puts one on an open folder (back to the top level).
 * While the finger is down the target element carries `data-vesta-swiping` and
 * the `--vesta-swipe` progress (0 = where it was, 1 = back), which the owner's
 * stylesheet turns into positions; the progress is written to the element
 * directly so a drag never re-renders React.
 *
 * On release the screens settle from where the finger left them, in a time
 * scaled to the distance left (`--vesta-settle`, a share of the push time,
 * shorter still after a flick), so a release near the end does not crawl and a
 * flick keeps its pace. The target carries `data-vesta-settling` meanwhile.
 */
import { useRef } from 'react'
import type { PointerEvent, RefObject } from 'react'
import css from './Frame.module.css'

/** Share of the width past which a release goes back to the list. */
const COMMIT_SHARE = 1 / 3
/** Release speed (px per ms) that goes back however short the drag. */
const FLICK_SPEED = 0.45
/** The shortest settle, as a share of the full push time, so even a release at the very end reads as motion. */
const SETTLE_MIN = 0.35
/** A flick settles in this share of the time a slow release from the same place takes. */
const FLICK_SETTLE = 0.6
/** How long the settle marks stay on the target: past the longest settle (the push time, 320 ms). */
const SETTLE_CLEAR_MS = 400
/** Pending clean-ups of the settle marks, per target (a strip unmounts as its screen goes, before the settle ends). */
const settling = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>()

/** Props of the edge strip. */
export interface EdgeSwipeProps {
  /** The element whose screens move with the finger (it measures the width). */
  target: RefObject<HTMLElement | null>
  /** Go back; called once when a release goes back. */
  onBack: () => void
  /** The strip's own class, where it differs from the chat's strip. */
  className?: string | undefined
}

/**
 * Decide whether a release goes back to the list.
 * @param dx - horizontal travel in px since the finger went down (right is positive).
 * @param width - frame width in px.
 * @param speed - release speed in px per ms (right is positive).
 * @returns whether the list should open.
 */
export function swipeGoesBack(dx: number, width: number, speed: number): boolean {
  if (speed >= FLICK_SPEED && dx > 0) return true
  if (speed <= -FLICK_SPEED) return false
  return width > 0 && dx / width >= COMMIT_SHARE
}

/**
 * How long the screens take to settle after a release, as a share of the full push time.
 * @param progress - where the finger left the screens (0 = where they were, 1 = back).
 * @param goBack - whether the release goes back.
 * @param flick - whether the release was a flick.
 * @returns a share between {@link SETTLE_MIN} and 1.
 */
export function settleShare(progress: number, goBack: boolean, flick: boolean): number {
  const remaining = goBack ? 1 - progress : progress
  return Math.min(1, Math.max(SETTLE_MIN, remaining * (flick ? FLICK_SETTLE : 1)))
}

/**
 * Mark a target as settling for a while, at a share of the push time.
 * @param el - the target.
 * @param share - the settle share ({@link settleShare}).
 */
function markSettling(el: HTMLElement, share: number): void {
  const pending = settling.get(el)
  if (pending !== undefined) clearTimeout(pending)
  el.setAttribute('data-vesta-settling', '')
  el.style.setProperty('--vesta-settle', share.toFixed(3))
  settling.set(el, setTimeout(() => {
    settling.delete(el)
    el.removeAttribute('data-vesta-settling')
    el.style.removeProperty('--vesta-settle')
  }, SETTLE_CLEAR_MS))
}

/**
 * The strip; render it only while the chat screen is showing on a phone.
 * @param props - target ref, back callback and class.
 * @returns the strip.
 */
export function EdgeSwipe({ target, onBack, className }: EdgeSwipeProps) {
  const drag = useRef<{ id: number; x0: number; last: number; lastT: number; speed: number; progress: number } | null>(null)

  const setProgress = (dx: number): void => {
    const el = target.current
    /* v8 ignore next -- the owner renders this strip beside its target, so the element exists while the strip does. */
    if (el === null) return
    const width = el.getBoundingClientRect().width
    const progress = width > 0 ? Math.min(1, Math.max(0, dx / width)) : 0
    if (drag.current !== null) drag.current.progress = progress
    el.style.setProperty('--vesta-swipe', String(progress))
  }
  const end = (goBack: boolean): void => {
    const d = drag.current
    drag.current = null
    const el = target.current
    if (el !== null) {
      el.removeAttribute('data-vesta-swiping')
      el.style.removeProperty('--vesta-swipe')
      if (d !== null) markSettling(el, settleShare(d.progress, goBack, Math.abs(d.speed) >= FLICK_SPEED))
    }
    if (goBack) onBack()
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0 || drag.current !== null) return
    // A mouse drag would otherwise select the text it crosses.
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x0: e.clientX, last: e.clientX, lastT: e.timeStamp, speed: 0, progress: 0 }
    target.current?.setAttribute('data-vesta-swiping', '')
    setProgress(0)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const dt = e.timeStamp - d.lastT
    if (dt > 0) d.speed = (e.clientX - d.last) / dt
    d.last = e.clientX
    d.lastT = e.timeStamp
    setProgress(e.clientX - d.x0)
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const width = target.current?.getBoundingClientRect().width ?? 0
    end(swipeGoesBack(e.clientX - d.x0, width, d.speed))
  }
  const onPointerCancel = (e: PointerEvent<HTMLDivElement>): void => {
    if (drag.current?.id === e.pointerId) end(false)
  }

  return (
    <div
      className={className ?? css.edgeSwipe}
      data-vesta-edge-swipe=""
      aria-hidden="true"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
    />
  )
}
