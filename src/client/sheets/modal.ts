/**
 * Ways out of DSH's sheets and dialogs for keyboard and screen-reader users (05-a11y P0-2, P1-1):
 * - The + sheet and the composer statistics' panels get a Close button (`data-vesta-sheet-close`), styled as the kit
 *   Sheet's (styles/menus.css), which closes them the way Escape does. Before, VoiceOver on the iPhone had no way out
 *   but a drag. The pickers (working profile, Capabilities) show DSH's own Close again instead.
 * - DSH's modal dialogs (Settings and the pickers: `aria-modal` dialogs in DSH's presentation layer) are modal for the
 *   keyboard too: while one is open, the app behind it (`#root`, holding the theme's frame) is `inert`, so Tab cannot
 *   leave it; a picker that opens without moving focus inside gets it; on close, focus returns to what had it before.
 */
import type { Context } from '@deepseek-ai/cordis'
import { closeSheet } from './drag.ts'

/** The composer statistics' panels (DSH's session statistics, token usage and context breakdown). */
const STATS_SHEET = 'body > [role="dialog"]:is(:has(> dl[data-session-stats-details]), :has(> dl[data-session-stats-usage]), :has(> dl > div > dt > span[aria-hidden="true"]:first-child))'
/** The + sheet: DSH's suggestion list while the composer is empty. */
const ADD_SHEET = '[data-composer-card] [data-trigger-menu]'
/** What can take focus inside a dialog. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'

/**
 * Keep Tab inside a modal dialog: from its last control to its first, and back with Shift (the page behind is inert,
 * but without this Tab would still leave for the browser's own controls).
 * @param modal - the dialog.
 * @param event - the key press.
 * @returns true when the press was handled here.
 */
export function wrapTab(modal: HTMLElement, event: KeyboardEvent): boolean {
  if (event.key !== 'Tab') return false
  const items = [...modal.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => !el.closest('[inert], [aria-hidden="true"]') && el.getClientRects().length > 0)
  const first = items[0]
  const last = items[items.length - 1]
  if (first === undefined || last === undefined) return false
  const active = modal.ownerDocument.activeElement
  if (event.shiftKey && (active === first || active === modal)) { event.preventDefault(); last.focus(); return true }
  if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); return true }
  return false
}

/** DSH's modal dialogs. */
export const MODAL = 'body > [role="presentation"] > [role="dialog"][aria-modal="true"]'

/**
 * Give a sheet the theme's Close button, once.
 * @param sheet - the sheet.
 * @param label - the button's accessible name.
 * @returns the button.
 */
export function addCloseButton(sheet: HTMLElement, label = 'Close'): HTMLButtonElement {
  const existing = sheet.querySelector<HTMLButtonElement>(':scope > [data-vesta-sheet-close]')
  if (existing !== null) return existing
  const button = sheet.ownerDocument.createElement('button')
  button.type = 'button'
  button.dataset.vestaSheetClose = ''
  button.setAttribute('aria-label', label)
  button.title = label
  // Not a drag start, and not an outside press for the sheet's plugin.
  button.addEventListener('pointerdown', (event) => { event.stopPropagation() })
  button.addEventListener('click', () => { closeSheet(sheet) })
  sheet.append(button)
  return button
}

/**
 * The + sheet, if open as a sheet (the composer is empty).
 * @param doc - the page.
 * @returns the sheet, or undefined.
 */
export function openAddSheet(doc: Document = document): HTMLElement | undefined {
  const menu = doc.querySelector<HTMLElement>(ADD_SHEET)
  return menu !== null && menu.closest('[data-composer-card]')?.querySelector('[data-lexical-text]') === null ? menu : undefined
}

/**
 * Install the Close buttons and the modal focus rules.
 * @param ctx - the theme's context.
 */
export function applySheetAccess(ctx: Context): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
  ctx.effect(() => {
    const body = document.body
    let lastOutside: HTMLElement | undefined
    let inerted: HTMLElement | undefined

    const syncModal = (): void => {
      const modal = document.querySelector<HTMLElement>(MODAL)
      const app = document.getElementById('root')
      if (modal !== null && app !== null && !app.contains(modal)) {
        if (inerted === undefined) {
          inerted = app
          app.inert = true
          if (!modal.contains(document.activeElement)) modal.focus({ preventScroll: true })
        }
        return
      }
      if (inerted === undefined) return
      inerted.inert = false
      inerted = undefined
      // Focus back where it was, unless the dialog's plugin already put it somewhere on the page.
      const active = document.activeElement
      if (lastOutside?.isConnected === true && (active === null || active === body)) lastOutside.focus({ preventScroll: true })
    }

    const syncSheets = (): void => {
      for (const stats of document.querySelectorAll<HTMLElement>(STATS_SHEET)) addCloseButton(stats)
      const add = openAddSheet()
      if (add !== undefined) addCloseButton(add)
    }

    const children = new MutationObserver(() => { syncModal(); syncSheets() })
    children.observe(body, { childList: true })
    const onFocus = (event: FocusEvent): void => {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('[role="dialog"], [data-menu-material], [data-vesta-sheet]') === null) lastOutside = target
    }
    // The + sheet lives inside the composer: it opens on a press of the + button (click or keyboard).
    const onClick = (): void => { requestAnimationFrame(syncSheets) }
    const onKey = (event: KeyboardEvent): void => {
      if (inerted === undefined) return
      const modal = document.querySelector<HTMLElement>(MODAL)
      if (modal !== null) wrapTab(modal, event)
    }
    document.addEventListener('focusin', onFocus, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKey)
    syncModal()
    return () => {
      children.disconnect()
      document.removeEventListener('focusin', onFocus, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKey)
      if (inerted !== undefined) inerted.inert = false
    }
  }, 'vesta-theme: Close buttons and modal focus for DSH\'s sheets')
}
