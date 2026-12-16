/**
 * The composer's pilot light: one small element of the theme's own in every composer card, so that the light is a
 * layer that only ever changes opacity and transform (no repaint of the card or of the text while she works).
 *
 * - `span[data-vesta-pilot]`: the pilot light, an item on the card's first line before the text.
 *
 * It is the one sign of a running turn: the glow layer that once lay
 * under the card is gone. The stylesheet does the rest (conversation.css). DSH mounts a new card per composer, so the
 * cards are found as they arrive; a card that lost the element (a re-render that rebuilt its children) gets it back.
 */

const CARD = '[data-composer-card]'

/** The attribute of the pilot light. */
export const PILOT = 'data-vesta-pilot'

/**
 * Give a composer card its pilot light, once.
 * @param card - DSH's composer card.
 */
export function dressComposerCard(card: Element): void {
  if (card.querySelector(`:scope > [${PILOT}]`) !== null) return
  const pilot = document.createElement('span')
  pilot.setAttribute(PILOT, '')
  pilot.setAttribute('aria-hidden', 'true')
  // DSH locates the composer controls by their position as the last child: the theme's element goes first.
  card.prepend(pilot)
}

/**
 * Keep every composer card on the page dressed.
 * @returns a function that stops and takes the elements away.
 */
export function tendComposerHearth(): () => void {
  const sweep = (root: ParentNode): void => { for (const card of root.querySelectorAll(CARD)) dressComposerCard(card) }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      // The theme's element was taken out of a card that is still there.
      if (record.removedNodes.length > 0 && record.target instanceof Element && record.target.matches(CARD)) dressComposerCard(record.target)
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(CARD)) dressComposerCard(node)
        else if (node.firstElementChild !== null) sweep(node)
      }
    }
  })
  sweep(document)
  observer.observe(document.body, { childList: true, subtree: true })
  return () => {
    observer.disconnect()
    for (const element of document.querySelectorAll(`${CARD} > [${PILOT}]`)) element.remove()
  }
}
