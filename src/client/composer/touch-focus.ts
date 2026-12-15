/**
 * Touch screens: the composer takes the focus only when the user puts it there. DSH focuses the composer when a chat
 * opens (and on load); on a phone that is a keyboard jumping up on every chat, or a focused look with no keyboard.
 * A focus that arrives in the editor with nothing behind it (no press in the composer or in a menu or dialog, no key,
 * no other control handing the focus over) is given back.
 */

const EDITOR = '[data-composer-input]'

/** Where a press may lead to the editor's focus: the composer itself, and the menus and dialogs that return to it. */
const LEADS_TO_EDITOR = '[data-composer-card], [role="menu"], [role="listbox"], [role="dialog"]'

/** How long after a press or a key a focus still counts as its result. */
const GESTURE_MS = 1000

/**
 * Give back, on touch screens, an editor focus the user did not ask for.
 * @returns a function that stops.
 */
export function keepTouchFocusDeliberate(): () => void {
  const touch = window.matchMedia('(pointer: coarse)')
  let gestureAt = -Infinity
  let gaveBackAt = -Infinity

  const onPointerDown = (event: Event): void => {
    gestureAt = event.target instanceof Element && event.target.closest(LEADS_TO_EDITOR) !== null ? performance.now() : -Infinity
  }
  // A hardware keyboard: its shortcuts and Tab are the user's own way to the editor.
  const onKeyDown = (): void => { gestureAt = performance.now() }
  const onFocus = (event: FocusEvent): void => {
    if (!touch.matches || !(event.target instanceof HTMLElement) || !event.target.matches(EDITOR)) return
    const now = performance.now()
    if (now - gestureAt < GESTURE_MS) return
    // Another control handed the focus over (a menu closing, the add button): that started with the user.
    if (event.relatedTarget instanceof Element && event.relatedTarget !== document.body) return
    // Never fight a harness that insists: one give-back per gesture window.
    if (now - gaveBackAt < GESTURE_MS) return
    gaveBackAt = now
    event.target.blur()
  }

  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  document.addEventListener('focusin', onFocus, true)
  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeyDown, true)
    document.removeEventListener('focusin', onFocus, true)
  }
}
