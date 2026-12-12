/**
 * Drag down to close, on the phone, for the composer menus other plugins draw and the theme shows as sheets (the
 * working-profile picker and the Capabilities panel in DSH's dialog, the + menu in DSH's suggestion list, the composer
 * statistics' panels; see styles/menus.css). The theme's own Sheet has this built in; these sheets get it here, without changing their plugins: a drag that starts on the sheet's
 * top strip (the grabber and title) moves the sheet with the pointer, and a release past the threshold closes it the
 * way Escape does; a shorter drag springs back.
 */
import type { Context } from '@deepseek-ai/cordis'

/** Pixels of downward drag that close a sheet: the same as the theme's own Sheet. */
export const DISMISS_DRAG = 90
/** Height of the strip at the sheet's top where a drag starts (a 44pt touch target). */
export const HANDLE_HEIGHT = 44
/** Below this width the menus are bottom sheets (styles/menus.css). */
const PHONE_QUERY = '(max-width: 767.98px)'
// DSH's app modals (Settings and the others opened by shortcut) are not pickers, though Settings holds radio groups.
const PICKER_DIALOG = '[role="presentation"] > [role="dialog"]:not([data-shortcut-modal])'
const PICKER_CONTENT = ':is([role="radiogroup"] > [role="radio"], dl, [data-vesta-capabilities])'
const ADD_SHEET = '[data-composer-card] [data-trigger-menu]'
// The composer statistics' panels (DSH's session statistics, token usage and context breakdown), found by their figure lists.
const STATS_SHEET = 'body > [role="dialog"]:is(:has(> dl[data-session-stats-details]), :has(> dl[data-session-stats-usage]), :has(> dl > div > dt > span[aria-hidden="true"]:first-child))'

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
  return undefined
}

/**
 * Whether a drag of this length closes the sheet.
 * @param distance - downward pixels since the pointer went down.
 * @returns true past the threshold.
 */
export function dismisses(distance: number): boolean {
  return distance > DISMISS_DRAG
}

/**
 * Close a restyled sheet the way its plugin closes on Escape: the + menu listens on the composer's input, DSH's dialog
 * and the statistics' panels on the document (the event bubbles there from the sheet). Focus may sit on neither after a drag.
 * @param sheet - the sheet being closed.
 */
function close(sheet: HTMLElement): void {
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
      let distance = 0
      sheet.style.transition = 'none'
      const onMove = (move: PointerEvent): void => {
        if (move.pointerId !== event.pointerId) return
        distance = Math.max(0, move.clientY - startY)
        sheet.style.translate = `0 ${distance}px`
      }
      const onEnd = (end: PointerEvent): void => {
        if (end.pointerId !== event.pointerId) return
        document.removeEventListener('pointermove', onMove, true)
        document.removeEventListener('pointerup', onEnd, true)
        document.removeEventListener('pointercancel', onEnd, true)
        sheet.style.transition = 'translate 0.25s var(--vesta-ease-spring, ease)'
        if (end.type === 'pointerup' && dismisses(distance)) {
          sheet.style.translate = '0 100%'
          window.setTimeout(() => {
            close(sheet)
            // A sheet its plugin kept open comes back rather than staying out of sight.
            window.setTimeout(() => { if (sheet.isConnected) sheet.style.translate = '' }, 300)
          }, 180)
          return
        }
        sheet.style.translate = ''
        window.setTimeout(() => { sheet.style.transition = '' }, 260)
      }
      document.addEventListener('pointermove', onMove, true)
      document.addEventListener('pointerup', onEnd, true)
      document.addEventListener('pointercancel', onEnd, true)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => { document.removeEventListener('pointerdown', onDown, true) }
  }, 'vesta-theme: drag the restyled sheets down to close')
}
