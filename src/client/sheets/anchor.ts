/**
 * Pickers another plugin draws in DSH's dialog and opens from a pill on the composer's foot (the working profile's).
 * DSH centres every dialog; on a wide screen the theme opens these at the pill instead, as the kit Sheet opens the
 * model picker: a small popover under the control, or above it when there is no room below (kit/popover-place.ts).
 * This module finds the pill and gives the dialog's layer its place (`data-vesta-anchored` and the popover
 * properties); styles/profile.css draws the popover from them. On the phone, or when the pill is not found, nothing
 * is set and the picker stays the bottom sheet or the centred dialog styles/menus.css draws.
 */
import type { Context } from '@deepseek-ai/cordis'
import { placePopover, popoverProperties } from '../kit/popover-place.ts'
import { PHONE_QUERY } from '../kit/sheet-physics.ts'
import { MODAL } from './modal.ts'

/** The pickers the theme anchors: what the dialog holds, and the composer control that opens it. */
export const ANCHORED_PICKERS: readonly { readonly content: string; readonly opener: string }[] = [
  { content: '[data-profile-picker]', opener: '[data-composer-card] [data-working-profile]' },
]

/**
 * The control an open picker belongs to.
 * @param dialog - DSH's dialog.
 * @param doc - the page.
 * @returns the control that opened it (the one marked expanded, when several match), or undefined for any other dialog.
 */
export function anchorOf(dialog: HTMLElement, doc: Document = document): HTMLElement | undefined {
  for (const { content, opener } of ANCHORED_PICKERS) {
    if (dialog.querySelector(content) === null) continue
    return doc.querySelector<HTMLElement>(`${opener}[aria-expanded="true"]`) ?? doc.querySelector<HTMLElement>(opener) ?? undefined
  }
  return undefined
}

/**
 * Place an open picker at its control, or let it go when it should not be anchored.
 * @param dialog - DSH's dialog.
 * @param wide - whether the window is wider than a phone.
 * @returns true when the picker is anchored.
 */
export function anchorPicker(dialog: HTMLElement, wide: boolean): boolean {
  const layer = dialog.parentElement
  if (layer === null) return false
  const anchor = wide ? anchorOf(dialog, dialog.ownerDocument) : undefined
  if (anchor === undefined) {
    delete layer.dataset.vestaAnchored
    for (const name of ['--vesta-popover-left', '--vesta-popover-top', '--vesta-popover-origin']) layer.style.removeProperty(name)
    return false
  }
  // Marked first: the popover's own width and height (styles/profile.css) are what is measured.
  layer.dataset.vestaAnchored = ''
  const view = dialog.ownerDocument.defaultView
  const place = placePopover(anchor.getBoundingClientRect(), { width: dialog.offsetWidth, height: dialog.offsetHeight }, { width: view?.innerWidth ?? 0, height: view?.innerHeight ?? 0 })
  for (const [name, value] of Object.entries(popoverProperties(place))) layer.style.setProperty(name, value)
  return true
}

/**
 * Keep the anchored pickers at their controls while they are open.
 * @param ctx - the theme's context.
 */
export function applyPickerAnchors(ctx: Context): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
  ctx.effect(() => {
    const phone = typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_QUERY) : undefined
    let open: HTMLElement | undefined
    let sizes: ResizeObserver | undefined
    const place = (): void => {
      if (open !== undefined) anchorPicker(open, phone?.matches !== true)
    }
    const sync = (): void => {
      const dialog = document.querySelector<HTMLElement>(MODAL) ?? undefined
      if (dialog === open) return
      sizes?.disconnect()
      sizes = undefined
      open = dialog
      if (dialog === undefined) return
      place()
      // The picker's content changes while it is open (a note appears, the choices give way to a proposal).
      if (typeof ResizeObserver === 'function') {
        sizes = new ResizeObserver(place)
        sizes.observe(dialog)
      }
    }
    // DSH adds and removes the dialog's layer as a child of the page's body; the observer runs before the next paint,
    // so the picker is never seen centred first.
    const layers = new MutationObserver(sync)
    layers.observe(document.body, { childList: true })
    window.addEventListener('resize', place)
    phone?.addEventListener('change', place)
    sync()
    return () => {
      layers.disconnect()
      sizes?.disconnect()
      window.removeEventListener('resize', place)
      phone?.removeEventListener('change', place)
    }
  }, 'vesta-theme: pickers opened from the composer\'s pills open at the pill')
}
