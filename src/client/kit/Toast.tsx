/**
 * Toast (07-system-eng §4): a short note at the top of the screen, the same look as DSH's own toasts (styles/menus.css)
 * so both read as one. It slides in with the spring, leaves with the exit curve, and hides itself after `duration`.
 * A polite live region, or an alert for errors; it never takes focus. Rendered into `document.body`.
 */
import clsx from 'clsx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon, type IconName } from './Icon.tsx'
import { DUR_BASE_MS, prefersReducedMotion } from './sheet-physics.ts'
import css from './Toast.module.css'

/** Toast props. */
export interface ToastProps {
  open: boolean
  /** Called when the toast hides itself or its action runs. */
  onDismiss: () => void
  children: ReactNode
  /** `error` is announced at once (an alert) and carries the error ink on its icon. */
  tone?: 'neutral' | 'done' | 'error' | undefined
  icon?: IconName | undefined
  /** One action in the toast (for example Undo). */
  action?: { readonly label: string; readonly onClick: () => void } | undefined
  /** Milliseconds before it hides; 0 keeps it until `open` turns false. */
  duration?: number | undefined
  /** Draw in place rather than at the top of the screen (the gallery). */
  inline?: boolean | undefined
}

/** How long a toast stays by default. */
export const TOAST_DURATION = 4000

/**
 * Render a toast while open, and through its exit after.
 * @param props - toast props.
 * @returns the toast, or null.
 */
export function Toast({ open, onDismiss, children, tone = 'neutral', icon, action, duration = TOAST_DURATION, inline = false }: ToastProps) {
  const [shown, setShown] = useState(open)
  const dismiss = useRef(onDismiss)
  dismiss.current = onDismiss
  if (open && !shown) setShown(true)

  useEffect(() => {
    if (!open || duration <= 0) return undefined
    const timer = window.setTimeout(() => { dismiss.current() }, duration)
    return () => { window.clearTimeout(timer) }
  }, [open, duration])

  useEffect(() => {
    if (open || !shown) return undefined
    const timer = window.setTimeout(() => { setShown(false) }, prefersReducedMotion() ? 0 : DUR_BASE_MS)
    return () => { window.clearTimeout(timer) }
  }, [open, shown])

  if ((!open && !shown) || typeof document === 'undefined') return null
  const glyph = icon ?? (tone === 'error' ? 'warning' : tone === 'done' ? 'check' : undefined)
  const toast = (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={clsx(css.toast, inline && css.inline, !open && css.leaving)}
      data-vesta-toast=""
    >
      {glyph !== undefined ? <Icon name={glyph} weight="bold" className={clsx(css.icon, css[`icon-${tone}`])} /> : null}
      <span className={css.text}>{children}</span>
      {action !== undefined
        ? <button type="button" className={css.action} onClick={() => { action.onClick(); dismiss.current() }}>{action.label}</button>
        : null}
    </div>
  )
  return inline ? toast : createPortal(toast, document.body)
}
