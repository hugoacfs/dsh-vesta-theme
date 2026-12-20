import { useRef } from 'react'
import { RIGHTBAR_MIN } from './state.ts'
import css from './Frame.module.css'

const key = 'vesta.frame.right-share.v1'
export function savedShare(): number | undefined {
  try {
    const value = Number(localStorage.getItem(key))
    if (value > 0 && value < 1) return value
  } catch { /* Local preferences may be disabled. */ }
  return undefined
}

export function PanelDivider({ width, available, max, change }: {
  width: number
  available: number
  max: number
  change: (share: number | undefined) => void
}) {
  const drag = useRef<{ pointer: number; origin: number; width: number; latest: number } | null>(null)
  const clamp = (px: number) => Math.max(RIGHTBAR_MIN, Math.min(max, Math.round(px)))
  function save(px?: number) {
    const share = px === undefined ? undefined : clamp(px) / available
    change(share)
    try {
      if (share === undefined) localStorage.removeItem(key)
      else localStorage.setItem(key, String(share))
    } catch { /* The current frame still keeps the choice. */ }
  }
  return <div className={css.divider} role="separator" aria-label="Right sidebar width" aria-orientation="vertical"
    aria-valuemin={RIGHTBAR_MIN} aria-valuemax={max} aria-valuenow={width} aria-valuetext={width + ' pixels'}
    title="Drag to resize · Double-click or press Home to reset" tabIndex={0} data-window-drag-controls=""
    onPointerDown={event => {
      if (event.button !== 0 || drag.current) return
      event.preventDefault()
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { pointer: event.pointerId, origin: event.clientX, width, latest: width }
    }}
    onPointerMove={event => {
      const start = drag.current
      if (!start || start.pointer !== event.pointerId) return
      start.latest = clamp(start.width + start.origin - event.clientX)
      change(start.latest / available)
    }}
    onLostPointerCapture={event => {
      const start = drag.current
      if (!start || start.pointer !== event.pointerId) return
      drag.current = null
      if (start.latest !== start.width) save(start.latest)
    }}
    onDoubleClick={() => save()}
    onKeyDown={event => {
      if (event.key === 'Home') save()
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        save(width + (event.key === 'ArrowLeft' ? 1 : -1) * (event.shiftKey ? 8 : 32))
      } else return
      event.preventDefault()
      event.stopPropagation()
    }}
  />
}
