/**
 * Drag down to close, on the phone, for the menus other plugins draw and the theme shows as sheets (the working-profile
 * picker and the Capabilities panel in DSH's dialog, the + menu in DSH's suggestion list, the composer statistics'
 * panels; see styles/menus.css) and for DSH's own menus, which the frame shows as bottom sheets on the phone
 * (frame/Frame.module.css). The theme's own Sheet has this built in; these sheets get it here, without changing their
 * plugins, and with the same physics (kit/sheet-physics.ts): a drag that starts on the sheet's top strip (the grabber
 * and title) moves the sheet with the finger, an upward pull stretches with resistance, and a release past the
 * threshold or a downward flick closes it the way Escape does, at the flick's speed; anything else springs back.
 */
import type { Context } from '@deepseek-ai/cordis'
import { DISMISS_DRAG, DUR_SLOW_MS, PHONE_QUERY, VelocityTracker, exitMotion, releaseOutcome, rubberBand } from '../kit/sheet-physics.ts'

export { DISMISS_DRAG }
/** Height of the strip at the sheet's top where a drag starts (a 44pt touch target). */
export const HANDLE_HEIGHT = 44
// DSH's app modals (Settings and the others opened by shortcut) are not pickers, though Settings holds radio groups.
const PICKER_DIALOG = '[role="presentation"] > [role="dialog"]:not([data-shortcut-modal])'
const PICKER_CONTENT = ':is([role="radiogroup"] > [role="radio"], dl, [data-vesta-capabilities])'
const ADD_SHEET = '[data-composer-card] [data-trigger-menu]'
// The composer statistics' panels (DSH's session statistics, token usage and context breakdown), found by their figure lists.
const STATS_SHEET = 'body > [role="dialog"]:is(:has(> dl[data-session-stats-details]), :has(> dl[data-session-stats-usage]), :has(> dl > div > dt > span[aria-hidden="true"]:first-child))'
// DSH's menus (portaled to body); bottom sheets only inside the theme's phone frame.
const DSH_MENU = 'body > [data-menu-material]'
const PHONE_FRAME = '[data-vesta-phone]'

/**
 * The bottom sheet a pointer-down landed in, if it is one of the restyled menus.
 * @param target - the element under the pointer.
 * @returns the sheet element, or undefined.
 */
export function restyledSheetOf(target: Element | null): HTMLElement | undefined {
  if (target === null) return undefined
  const dialog = target.closest<HTMLElement>(PICKER_DIALOG)
  if (dialog !== null && dialog.querySelector(PICKER_CONTENT) !== null) return dialog
  const menu = target.closest<HTMLElement>(ADD_SHEET)
  if (menu !== null && menu.closest('[data-composer-card]')?.querySelector('[data-lexical-text]') === null) return menu
  const stats = target.closest<HTMLElement>(STATS_SHEET)
  if (stats !== null) return stats
  const dshMenu = target.closest<HTMLElement>(DSH_MENU)
  if (dshMenu !== null && dshMenu.ownerDocument.querySelector(PHONE_FRAME) !== null) return dshMenu
  return undefined
}

/**
 * Whether a slow drag of this length closes the sheet (a flick closes from less; see `releaseOutcome`).
 * @param distance - downward pixels since the pointer went down.
 * @returns true past the threshold.
 */
export function dismisses(distance: number): boolean {
  return releaseOutcome({ offset: distance, velocity: 0 }).kind === 'close'
}

/**
 * Close a restyled sheet the way its plugin closes on Escape: the + menu listens on the composer's input, DSH's dialog,
 * menus and the statistics' panels on the document (the event bubbles there from the sheet). Focus may sit on neither
 * after a drag.
 * @param sheet - the sheet being closed.
 */
export function closeSheet(sheet: HTMLElement): void {
  const target = sheet.matches('[data-trigger-menu]')
    ? sheet.closest('[data-composer-card]')?.querySelector<HTMLElement>('[data-composer-input]') ?? sheet
    : sheet
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}

/**
 * Install drag-down-to-close for the restyled sheets.
 * @param ctx - the theme's context.
 */
export function applySheetDrag(ctx: Context): void {
  if (typeof document === 'undefined' || typeof window.matchMedia !== 'function') return
  const phone = window.matchMedia(PHONE_QUERY)
  ctx.effect(() => {
    const onDown = (event: PointerEvent): void => {
      if (!phone.matches || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
      const sheet = restyledSheetOf(event.target instanceof Element ? event.target : null)
      if (sheet === undefined) return
      const top = sheet.getBoundingClientRect().top
      if (event.clientY - top > HANDLE_HEIGHT) return
      const startY = event.clientY
      const tracker = new VelocityTracker()
      tracker.add(event.clientY, event.timeStamp)
      let distance = 0
      sheet.style.transition = 'none'
      const onMove = (move: PointerEvent): void => {
        if (move.pointerId !== event.pointerId) return
        distance = move.clientY - startY
        tracker.add(move.clientY, move.timeStamp)
        sheet.style.translate = `0 ${String(rubberBand(distance))}px`
      }
      const onEnd = (end: PointerEvent): void => {
        if (end.pointerId !== event.pointerId) return
        document.removeEventListener('pointermove', onMove, true)
        document.removeEventListener('pointerup', onEnd, true)
        document.removeEventListener('pointercancel', onEnd, true)
        const velocity = tracker.velocity()
        const outcome = end.type === 'pointerup' ? releaseOutcome({ offset: distance, velocity }) : { kind: 'settle' as const }
        if (outcome.kind === 'close') {
          // Off the bottom at the flick's speed (or the exit curve), then closed the plugin's way.
          const motion = exitMotion(sheet.getBoundingClientRect().height - Math.max(0, distance), velocity)
          sheet.dataset.vestaLeaving = ''
          sheet.style.transition = `translate ${String(motion.duration)}ms ${motion.easing}`
          sheet.style.translate = '0 100%'
          window.setTimeout(() => {
            closeSheet(sheet)
            // A sheet its plugin kept open comes back rather than staying out of sight.
            window.setTimeout(() => {
              if (!sheet.isConnected) return
              delete sheet.dataset.vestaLeaving
              sheet.style.translate = ''
              sheet.style.transition = ''
            }, DUR_SLOW_MS)
          }, motion.duration)
          return
        }
        sheet.style.transition = 'translate var(--vesta-dur-slow) var(--vesta-ease-spring)'
        sheet.style.translate = ''
        window.setTimeout(() => { sheet.style.transition = '' }, DUR_SLOW_MS + 20)
      }
      document.addEventListener('pointermove', onMove, true)
      document.addEventListener('pointerup', onEnd, true)
      document.addEventListener('pointercancel', onEnd, true)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => { document.removeEventListener('pointerdown', onDown, true) }
  }, 'vesta-theme: drag the restyled sheets down to close')
}
