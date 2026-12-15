/**
 * DSH's menus as the theme shows them (styles/menus.css, frame/Frame.module.css):
 * - The ⋯ cards: a menu opened from the chat header's More actions or the views' More is tagged `data-vesta-card`
 *   (`actions` or `views`) while it is on the page, so the card look keys on the menu itself, not on the button's
 *   `aria-expanded`, which DSH clears the moment the menu starts to leave.
 * - The exit (03-motion P1-7): on the phone DSH's menus are bottom sheets that rise in dur-slow with the spring, but DSH
 *   takes them away with its own 80 ms popover fade, or at once on Escape. When one leaves, a copy of it (inert,
 *   hidden from assistive technology, `data-vesta-ghost`) slides off the bottom with the kit Sheet's exit, so every
 *   sheet leaves the way it came. A menu a drag already took off screen (`data-vesta-leaving`) needs no copy.
 */
import type { Context } from '@deepseek-ai/cordis'
import { DUR_BASE_MS, DUR_SLOW_MS, prefersReducedMotion } from '../kit/sheet-physics.ts'

/** The ⋯ buttons whose menus become cards, by the card's name. */
export const CARD_TRIGGERS = {
  actions: 'button[data-context-menu-trigger][aria-expanded="true"]',
  views: 'button[aria-label="More conversation views"][aria-expanded="true"]',
} as const

/**
 * Which ⋯ card a freshly opened menu is, from the button that is expanded now.
 * @param doc - the page.
 * @returns the card's name, or undefined for any other menu.
 */
export function cardOf(doc: Document = document): keyof typeof CARD_TRIGGERS | undefined {
  for (const [name, selector] of Object.entries(CARD_TRIGGERS) as [keyof typeof CARD_TRIGGERS, string][]) {
    if (doc.querySelector(selector) !== null) return name
  }
  return undefined
}

/**
 * Slide a copy of a leaving phone menu off the bottom.
 * @param menu - the menu DSH is removing (still laid out, or just removed).
 * @param parent - where the copy goes (the page's body).
 * @returns the copy, removed again when its exit ends.
 */
export function ghostOf(menu: HTMLElement, parent: HTMLElement): HTMLElement {
  const ghost = menu.cloneNode(true) as HTMLElement
  ghost.dataset.vestaGhost = ''
  ghost.dataset.menuPhase = 'vesta-exit'
  ghost.removeAttribute('id')
  for (const el of ghost.querySelectorAll('[id]')) el.removeAttribute('id')
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  parent.append(ghost)
  let done = false
  const remove = (): void => { if (!done) { done = true; ghost.remove() } }
  ghost.addEventListener('animationend', (event) => { if (event.target === ghost) remove() })
  // A fallback in case no animation runs (an old engine, a background tab).
  window.setTimeout(remove, (prefersReducedMotion() ? DUR_BASE_MS : DUR_SLOW_MS) + 80)
  return ghost
}

/**
 * Install the ⋯ card tags and the phone menus' exit.
 * @param ctx - the theme's context.
 */
export function applyMenus(ctx: Context): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
  ctx.effect(() => {
    const body = document.body
    const ghosted = new WeakSet<HTMLElement>()
    const phone = (): boolean => document.querySelector('[data-vesta-phone]') !== null
    const leave = (menu: HTMLElement): void => {
      if (ghosted.has(menu) || !phone() || menu.dataset.vestaLeaving !== undefined) return
      ghosted.add(menu)
      ghostOf(menu, body)
    }
    // DSH marks a menu that starts to leave with data-menu-phase="dismiss"; the copy starts then, the menu hides.
    const phases = new MutationObserver((records) => {
      for (const record of records) {
        const menu = record.target as HTMLElement
        if (menu.dataset.menuPhase === 'dismiss') leave(menu)
      }
    })
    const children = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement) || !node.hasAttribute('data-menu-material') || node.dataset.vestaGhost !== undefined) continue
          const card = cardOf()
          if (card !== undefined) node.dataset.vestaCard = card
          phases.observe(node, { attributes: true, attributeFilter: ['data-menu-phase'] })
        }
        for (const node of record.removedNodes) {
          if (node instanceof HTMLElement && node.hasAttribute('data-menu-material') && node.dataset.vestaGhost === undefined) leave(node)
        }
      }
    })
    children.observe(body, { childList: true })
    return () => { children.disconnect(); phases.disconnect() }
  }, 'vesta-theme: DSH menus as cards and sheets')
}
