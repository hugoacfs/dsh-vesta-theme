/**
 * A starter suggestion goes into DSH's composer as if typed: the composer is DSH's own editor (a content-editable
 * field marked `data-composer-input`), so the text is inserted through the browser's editing command, which the
 * editor hears like any other input. The person then finishes the sentence and sends it.
 */

/**
 * Put a text into the composer of this screen and leave the caret after it.
 * @param root - the new-chat screen (DSH's composer is inside it).
 * @param text - the suggestion.
 * @returns whether the text went in; without the field or the editing command, the field only takes the focus.
 */
export function fillComposer(root: HTMLElement, text: string): boolean {
  const input = root.querySelector<HTMLElement>('[data-composer-input]')
  if (input === null) return false
  input.focus()
  const doc = input.ownerDocument
  const selection = doc.defaultView?.getSelection() ?? null
  if (selection !== null) {
    // After a draft already there, never over it.
    selection.selectAllChildren(input)
    selection.collapseToEnd()
  }
  if (typeof doc.execCommand !== 'function') return false
  const draft = (input.textContent ?? '').trim()
  return doc.execCommand('insertText', false, draft === '' ? text : ` ${text}`)
}
