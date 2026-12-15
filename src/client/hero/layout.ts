const COMPOSER_GAP = 12
const OUTLINE_GAP = 4
const RESERVE = '--vesta-hero-composer-reserve'
const COLUMN_LEFT = '--vesta-hero-column-left'
const COLUMN_RIGHT = '--vesta-hero-column-right'

/**
 * Put the screen's content on the composer card's two edges: the one column the conversation, the composer and this
 * screen share. The stylesheet centres the column in the pane until this has measured; DSH's scroll body keeps a
 * scrollbar gutter, so the card itself sits a little off the pane's centre, by an amount that differs per browser.
 */
function alignToColumn(root: HTMLElement, greeting: HTMLElement, composer: HTMLElement): void {
  const card = composer.querySelector<HTMLElement>('[data-composer-card]')
  const column = card?.getBoundingClientRect()
  if (column === undefined || column.width === 0) {
    greeting.style.removeProperty(COLUMN_LEFT)
    greeting.style.removeProperty(COLUMN_RIGHT)
    return
  }
  const pane = root.getBoundingClientRect()
  greeting.style.setProperty(COLUMN_LEFT, Math.max(0, column.left - pane.left) + 'px')
  greeting.style.setProperty(COLUMN_RIGHT, Math.max(0, pane.right - column.right) + 'px')
}

/** The strips of cards on the screen, top to bottom (one, several or none), or a function that finds them on each fit. */
export type HeroStrips = HTMLElement | readonly HTMLElement[] | (() => readonly HTMLElement[]) | null

/** How many rows of the theme's own cards outrank other plugins' readings when the screen is short. */
export const OWN_ROWS_KEPT = 2

/** One row of a strip as it is laid out now: the cards that share a top edge. */
interface HeroRow { strip: HTMLElement; buttons: HTMLElement[]; bottom: number }

/** The rows showing now, strip by strip, top to bottom. */
function rowsOf(strips: readonly HTMLElement[]): HeroRow[] {
  const rows: HeroRow[] = []
  for (const strip of strips) {
    const byTop = new Map<number, HeroRow>()
    for (const button of Array.from(strip.children) as HTMLElement[]) {
      if (button.hidden || button.getClientRects().length === 0) continue
      const rect = button.getBoundingClientRect()
      const top = Math.round(rect.top)
      const row = byTop.get(top) ?? { strip, buttons: [], bottom: rect.bottom }
      row.buttons.push(button)
      row.bottom = Math.max(row.bottom, rect.bottom)
      if (!byTop.has(top)) { byTop.set(top, row); rows.push(row) }
    }
  }
  return rows
}

/**
 * Fit the new-chat content above the composer, on the composer card's column, and keep only rows that fit in full.
 * When the screen is short, rows go one at a time, the least needed first, measured again after each (a row that goes
 * lets the ones under it move up):
 * 1. the theme's own rows after the first {@link OWN_ROWS_KEPT}, from the bottom up (the starters before what is in
 *    motion; on a phone, where the cards stack, the third and fourth Continue cards);
 * 2. other plugins' readings (`data-home-cards-strip`), from the bottom up: a group is one compact row, so it outlasts
 *    those, but never the theme's first rows;
 * 3. the theme's first rows, from the bottom up.
 */
export function fitHero(root: HTMLElement, greeting: HTMLElement, composer: HTMLElement | null, cards: HeroStrips): void {
  if (composer !== null) {
    const reserve = Math.max(0, root.getBoundingClientRect().bottom - composer.getBoundingClientRect().top + COMPOSER_GAP)
    greeting.style.setProperty(RESERVE, reserve + 'px')
    alignToColumn(root, greeting, composer)
  }
  const strips: readonly HTMLElement[] = cards === null ? [] : cards instanceof HTMLElement ? [cards] : typeof cards === 'function' ? cards() : cards
  if (strips.length === 0) return

  // Measure every row on every pass so a row can return as the available space grows.
  for (const strip of strips) {
    strip.hidden = false
    for (const button of Array.from(strip.children) as HTMLElement[]) button.hidden = false
  }

  const bottom = greeting.getBoundingClientRect().bottom - OUTLINE_GAP
  const isExtra = (row: HeroRow): boolean => row.strip.dataset.homeCardsStrip !== undefined
  // At most one pass per row: every pass hides one.
  for (let rows = rowsOf(strips); rows.some(row => row.bottom > bottom); rows = rowsOf(strips)) {
    const own = rows.filter(row => !isExtra(row))
    const extra = rows.filter(isExtra)
    const gone = own.length > OWN_ROWS_KEPT || extra.length === 0 ? own.at(-1) : extra.at(-1)
    if (gone === undefined) break
    for (const button of gone.buttons) button.hidden = true
    gone.strip.hidden = (Array.from(gone.strip.children) as HTMLElement[]).every(button => button.hidden)
  }
}

/** Follow the composer, the viewport and the intrinsic size of the new-chat content. */
export function trackHeroLayout(root: HTMLElement, greeting: HTMLElement, cards: HeroStrips): () => void {
  const composer = root.querySelector<HTMLElement>('[data-composer-seat]')
  const fit = () => fitHero(root, greeting, composer, cards)
  fit()

  if (typeof ResizeObserver === 'undefined') {
    window.addEventListener('resize', fit)
    return () => { window.removeEventListener('resize', fit) }
  }

  // Fit outside resize delivery. Hiding a grid row changes the observed grid size.
  let frame: number | undefined
  const observer = new ResizeObserver(() => {
    frame ??= window.requestAnimationFrame(() => { frame = undefined; fit() })
  })
  observer.observe(root)
  if (composer !== null) observer.observe(composer)
  for (const child of greeting.children) observer.observe(child)

  return () => {
    observer.disconnect()
    if (frame !== undefined) window.cancelAnimationFrame(frame)
  }
}
