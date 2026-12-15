/**
 * The composer field's accessible name. The stylesheet draws "Ask Vesta" over DSH's two long default placeholders
 * (conversation.css), so the name a screen reader or Voice Control hears has to say the same words ("click Ask Vesta").
 * DSH's own text stays available as the field's description. Any other placeholder DSH shows (plan mode, steering a
 * queue, an unavailable chat) is not covered by the theme's words, and its field keeps DSH's name.
 */

/** DSH's default placeholders, the ones the theme's words stand in for (the same two the stylesheet matches). */
export const DEFAULT_PLACEHOLDERS: readonly string[] = [
  'Message or run a task, / commands, @ files or sessions',
  'Describe what you want to build, / commands, @ files or sessions',
]

/** Marks a field the theme named, with the name DSH gave it (empty when it had none), so it can be given back. */
const NAMED = 'data-vesta-named'

/**
 * Name one composer field after the words drawn in it, or give DSH's name back when they no longer apply.
 * @param field - DSH's `[data-composer-input]`.
 * @param name - the theme's placeholder.
 */
export function nameComposerField(field: Element, name: string): void {
  const hint = field.getAttribute('data-placeholder') ?? ''
  if (DEFAULT_PLACEHOLDERS.includes(hint)) {
    const current = field.getAttribute('aria-label')
    if (current === name) return
    if (!field.hasAttribute(NAMED)) field.setAttribute(NAMED, current ?? '')
    field.setAttribute('aria-label', name)
    field.setAttribute('aria-description', hint)
  } else if (field.hasAttribute(NAMED)) {
    const own = field.getAttribute(NAMED) ?? ''
    // DSH may have written its new name already; only the theme's is taken back.
    if (field.getAttribute('aria-label') === name) {
      if (own === '') field.removeAttribute('aria-label')
      else field.setAttribute('aria-label', own)
    }
    field.removeAttribute('aria-description')
    field.removeAttribute(NAMED)
  }
}

/**
 * Keep every composer field on the page named, as DSH mounts and re-renders them.
 * @param name - reads the theme's placeholder.
 * @returns the function to call when the placeholder changes, and one that stops and gives DSH's names back.
 */
export function nameComposerFields(name: () => string): { refresh: () => void; stop: () => void } {
  const refresh = (): void => { for (const field of document.querySelectorAll('[data-composer-input]')) nameComposerField(field, name()) }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target instanceof Element && record.target.matches('[data-composer-input]')) nameComposerField(record.target, name())
        continue
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches('[data-composer-input]')) nameComposerField(node, name())
        else if (node.firstElementChild !== null) for (const field of node.querySelectorAll('[data-composer-input]')) nameComposerField(field, name())
      }
    }
  })
  refresh()
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', 'data-placeholder'] })
  return {
    refresh,
    stop: () => {
      observer.disconnect()
      for (const field of document.querySelectorAll(`[${NAMED}]`)) {
        const own = field.getAttribute(NAMED) ?? ''
        if (own === '') field.removeAttribute('aria-label')
        else field.setAttribute('aria-label', own)
        field.removeAttribute('aria-description')
        field.removeAttribute(NAMED)
      }
    },
  }
}
