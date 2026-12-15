/**
 * A chat opens at its end, and stays there while it settles. DSH scrolls a chat to its end when it opens, but in
 * WebKit a late relayout (the highlighted code block replacing the plain one, the composer's height changing) moves
 * the scroller up by 90–140px and DSH's follow-tail switches itself off, so the last answer's actions sit hidden under
 * the composer. For a short while after a chat opens, while the reader has not scrolled, the
 * theme keeps the conversation at its end whenever its size changes. Any wheel, touch, key or press on the scroller
 * hands control back at once.
 */

/** DSH's conversation scroller. */
const SCROLLER = '[data-conversation-scroll]'

/** How long after a chat opens the end is held. */
export const SETTLE_MS = 2500

/** Within this distance of the end, the scroller counts as at its end. */
const NEAR_END = 4

/**
 * Hold each newly opened chat at its end while it settles.
 * @param root - the document.
 * @param clock - the current time (tests).
 * @returns a function that stops watching.
 */
export function holdChatsAtEnd(root: Document, clock: () => number = () => performance.now()): () => void {
  let scroller: HTMLElement | null = null
  let until = -Infinity
  let resize: ResizeObserver | undefined

  const toEnd = (): void => {
    if (scroller === null || clock() > until) return
    const end = scroller.scrollHeight - scroller.clientHeight
    if (end - scroller.scrollTop > NEAR_END) scroller.scrollTop = end
  }
  const release = (): void => { until = -Infinity }
  const keys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])
  const onKey = (event: KeyboardEvent): void => { if (keys.has(event.key)) release() }

  const attach = (next: HTMLElement | null): void => {
    if (next === scroller) return
    resize?.disconnect()
    scroller?.removeEventListener('wheel', release)
    scroller?.removeEventListener('touchstart', release)
    scroller?.removeEventListener('pointerdown', release)
    scroller = next
    if (scroller === null || typeof ResizeObserver === 'undefined') return
    scroller.addEventListener('wheel', release, { passive: true })
    scroller.addEventListener('touchstart', release, { passive: true })
    scroller.addEventListener('pointerdown', release, { passive: true })
    resize = new ResizeObserver(toEnd)
    resize.observe(scroller)
    for (const child of scroller.children) resize.observe(child)
  }

  // A chat opens: the page title changes (DSH names the tab after the chat), or the scroller itself is new.
  let title = root.title
  const opened = (): void => {
    until = clock() + SETTLE_MS
    // Size changes inside the content are what move it; watch the scroller's children as they are now.
    if (scroller !== null && resize !== undefined) for (const child of scroller.children) resize.observe(child)
  }
  const observer = new MutationObserver(() => {
    const next = root.querySelector<HTMLElement>(SCROLLER)
    const isNew = next !== scroller
    attach(next)
    if (isNew && next !== null) opened()
    if (root.title !== title) {
      title = root.title
      opened()
    }
    toEnd()
  })
  observer.observe(root.documentElement, { subtree: true, childList: true, characterData: true })
  root.addEventListener('keydown', onKey, true)
  attach(root.querySelector<HTMLElement>(SCROLLER))
  if (scroller !== null) opened()

  return () => {
    observer.disconnect()
    root.removeEventListener('keydown', onKey, true)
    attach(null)
  }
}
