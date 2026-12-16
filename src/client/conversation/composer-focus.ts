const EDITOR = "[data-composer-input][contenteditable='true']:not([aria-disabled='true'])"

/** How long after a key press or pointer press a focus still counts as that gesture's. */
const GESTURE_MS = 500

/** Set on the composer card while Tab brought the focus into its editor: the stylesheet draws the focus ring. */
export const KEYBOARD_FOCUS = 'data-vesta-keyboard-focus'

/**
 * Set on the composer card while its editor is in use: the focus came from a press or Tab, or the user typed in it.
 * The stylesheet draws the text-field focus (the amber hairline) only then, so DSH's own focus (on load, on opening a
 * chat, after a send) leaves the card at rest.
 */
export const USER_FOCUS = 'data-vesta-user-focus'

/**
 * Mark the editor's focus by how it came:
 * - Tab into the editor: `data-vesta-keyboard-focus` (the full focus ring) and `data-vesta-user-focus`;
 * - a pointer press on the editor, or typing in it: `data-vesta-user-focus` (the text-field focus);
 * - any other focus (DSH's own, on load, on opening a chat and after a send): nothing, the card stays at rest.
 * Both marks go when the focus leaves the editor. Touch screens included: a hardware keyboard's Tab still gets the ring.
 * @returns a function that stops tracking and takes the marks away.
 */
export function trackComposerKeyboardFocus(): () => void {
  let tabAt = -Infinity
  let pressAt = -Infinity
  let pressed: Element | null = null
  let marked: Element | undefined

  const clear = (): void => {
    marked?.removeAttribute(KEYBOARD_FOCUS)
    marked?.removeAttribute(USER_FOCUS)
    marked = undefined
  }
  const cardOf = (target: EventTarget | null): Element | null => {
    const editor = target instanceof Element ? target.closest<HTMLElement>(EDITOR) : null
    if (editor === null || editor !== document.activeElement) return null
    return editor.closest('[data-composer-card]')
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    tabAt = event.key === 'Tab' ? performance.now() : -Infinity
  }
  const onPointerDown = (event: PointerEvent): void => {
    tabAt = -Infinity
    pressAt = performance.now()
    pressed = event.target instanceof Element ? event.target : null
  }
  const onFocus = (event: FocusEvent): void => {
    const now = performance.now()
    const byTab = now - tabAt < GESTURE_MS
    const byPress = now - pressAt < GESTURE_MS
    tabAt = -Infinity
    pressAt = -Infinity
    const card = cardOf(event.target)
    // A press counts only on the card itself: WebKit does not focus a pressed chat row, so DSH's focus of the
    // editor ~50ms after opening a chat would otherwise pass for the press's.
    const pressedHere = byPress && pressed !== null && card !== null && card.contains(pressed)
    pressed = null
    if (card === null || (!byTab && !pressedHere)) return
    card.setAttribute(USER_FOCUS, '')
    if (byTab) card.setAttribute(KEYBOARD_FOCUS, '')
    marked = card
  }
  // A press on an editor that already has DSH's focus moves no focus: the press itself marks it.
  const onPointerUp = (event: PointerEvent): void => {
    const card = cardOf(event.target)
    if (card === null) return
    card.setAttribute(USER_FOCUS, '')
    marked = card
  }
  const onInput = (event: Event): void => {
    const card = cardOf(event.target)
    if (card === null) return
    card.setAttribute(USER_FOCUS, '')
    marked = card
  }

  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('pointerup', onPointerUp, true)
  document.addEventListener('keydown', onKeyDown, true)
  document.addEventListener('focusin', onFocus, true)
  document.addEventListener('input', onInput, true)
  document.addEventListener('focusout', clear, true)
  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('pointerup', onPointerUp, true)
    document.removeEventListener('keydown', onKeyDown, true)
    document.removeEventListener('focusin', onFocus, true)
    document.removeEventListener('input', onInput, true)
    document.removeEventListener('focusout', clear, true)
    clear()
  }
}
