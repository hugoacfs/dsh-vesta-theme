const COMPOSER_GAP = 12
const OUTLINE_GAP = 4
const RESERVE = '--vesta-hero-composer-reserve'

/** Fit the new-chat content above the composer and keep only rows that fit in full. */
export function fitHero(root: HTMLElement, greeting: HTMLElement, composer: HTMLElement | null, cards: HTMLElement | null): void {
  if (composer !== null) {
    const reserve = Math.max(0, root.getBoundingClientRect().bottom - composer.getBoundingClientRect().top + COMPOSER_GAP)
    greeting.style.setProperty(RESERVE, reserve + 'px')
  }
  if (cards === null) return

  // Measure both rows on every pass so a row can return as the available space grows.
  cards.hidden = false
  const buttons = Array.from(cards.children) as HTMLElement[]
  for (const button of buttons) button.hidden = false

  const bottom = greeting.getBoundingClientRect().bottom - OUTLINE_GAP
  const measured = buttons.filter(button => button.getClientRects().length > 0)
    .map(button => ({ button, rect: button.getBoundingClientRect() }))
  const clipped = measured.find(({ rect }) => rect.bottom > bottom)
  if (clipped === undefined) return
  const cutoff = clipped.rect.top
  for (const { button, rect } of measured) button.hidden = rect.top >= cutoff
  cards.hidden = measured.every(({ button }) => button.hidden)
}

/** Follow the composer, the viewport and the intrinsic size of the new-chat content. */
export function trackHeroLayout(root: HTMLElement, greeting: HTMLElement, cards: HTMLElement | null): () => void {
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
