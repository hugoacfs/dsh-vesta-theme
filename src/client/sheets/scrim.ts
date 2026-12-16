/**
 * The scrim behind the theme-drawn DSH sheets (06-ios P0-2): DSH's menus shown as phone sheets, the ⋯ menus centred on
 * wide screens, the composer statistics' panels and the + sheet. Their dim used to be a spread box-shadow, which
 * catches no taps: a tap on it closed the sheet and also reached the control underneath (Back, a chat row, a message
 * action). Now:
 * - while one of them is open the frame (`[data-vesta-shell]`) takes no pointer events (styles/menus.css), so a press
 *   on the dim lands on the scrim, or on the page root for the + sheet, which lives inside the frame; either way it is
 *   outside the sheet, and the sheet's plugin closes it as for any outside press;
 * - the scrim is one real element (`[data-vesta-scrim]`) that fades in and out with the sheet (the body-level sheets;
 *   the + sheet keeps its own dim, since the frame's layers would cover it);
 * - the click that follows such a press is swallowed. iOS synthesises the click at touchend by hitting the page
 *   again, after the sheet has gone: without this it would still reach the control underneath.
 */
import type { Context } from '@deepseek-ai/cordis'

/** The sheets the scrim serves, when open: DSH's menus in the phone frame, the ⋯ cards, the statistics' panels, the + sheet. */
export const SCRIM_SHEETS = [
  'body > [data-menu-material]:not([data-vesta-ghost])',
  'body > [role="dialog"]:is(:has(> dl[data-session-stats-details]), :has(> dl[data-session-stats-usage]), :has(> dl > div > dt > span[aria-hidden="true"]:first-child))',
  '[data-composer-card] [data-trigger-menu]',
] as const

/** How long after an outside press its click may still arrive, in ms (iOS waits for touchend; a slow tap is longer). */
export const HOLD_MS = 700

/**
 * The open sheet the scrim serves, if any. DSH's menus count only in the phone frame or as a ⋯ card; the + menu only
 * while the composer is empty (with text typed it is the / or @ list above the composer, not a sheet).
 * @param doc - the page.
 * @returns the sheet, or undefined.
 */
export function openScrimSheet(doc: Document = document): HTMLElement | undefined {
  const phone = doc.querySelector('[data-vesta-phone]') !== null
  for (const menu of doc.querySelectorAll<HTMLElement>(SCRIM_SHEETS[0])) {
    if (phone || menu.hasAttribute('data-vesta-card')) return menu
  }
  const stats = doc.querySelector<HTMLElement>(SCRIM_SHEETS[1])
  if (stats !== null) return stats
  const add = doc.querySelector<HTMLElement>(SCRIM_SHEETS[2])
  if (add !== null && add.closest('[data-composer-card]')?.querySelector('[data-lexical-text]') === null) return add
  return undefined
}

/**
 * Whether an element is part of a sheet or layer drawn above the page (so a press on it is not a press on the dim).
 * @param target - the pressed element.
 * @returns true inside a menu, dialog, the + list or a kit sheet.
 */
function insideLayer(target: Element): boolean {
  return target.closest('[data-menu-material], [role="dialog"], [data-trigger-menu], [data-vesta-sheet], [role="presentation"]') !== null
}

/**
 * Install the scrim and its tap guard.
 * @param ctx - the theme's context.
 */
export function applyScrim(ctx: Context): void {
  if (typeof document === 'undefined') return
  ctx.effect(() => {
    const scrim = document.createElement('div')
    scrim.dataset.vestaScrim = ''
    scrim.setAttribute('aria-hidden', 'true')
    document.body.append(scrim)
    const root = document.documentElement
    let release: number | undefined
    const hold = (on: boolean): void => {
      window.clearTimeout(release)
      if (!on) { delete root.dataset.vestaScrimHold; return }
      root.dataset.vestaScrimHold = ''
      release = window.setTimeout(() => { delete root.dataset.vestaScrimHold }, HOLD_MS)
    }
    // Capture, and never stopped: the sheets' plugins close on this same press.
    const onDown = (event: PointerEvent): void => {
      if (!event.isPrimary || !(event.target instanceof Element)) return
      if (openScrimSheet() === undefined || insideLayer(event.target)) return
      hold(true)
    }
    const onClick = (event: MouseEvent): void => {
      if (root.dataset.vestaScrimHold === undefined) return
      hold(false)
      if (event.target instanceof Element && insideLayer(event.target)) return
      event.preventDefault()
      event.stopPropagation()
    }
    document.addEventListener('pointerdown', onDown, true)
    window.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('click', onClick, true)
      hold(false)
      scrim.remove()
    }
  }, 'vesta-theme: the scrim behind the theme-drawn DSH sheets')
}
