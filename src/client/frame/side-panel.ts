/**
 * The right panel as a screen on the phone. DSH's panel (ui-sidebar-right) covers the whole screen there, over the chat
 * it belongs to, so the frame treats it as one more screen of the stack: the back button, the swipe from the left edge
 * and the browser's own back return to the chat first, and only then to the chat list.
 *
 * The panel stays DSH's and keeps its own state: opening and closing it here presses DSH's own buttons (the panel's
 * "Collapse" and the chat header's "Expand"), found by their data attributes. Without them nothing is pressed, and back
 * goes to the chat list as before.
 */

/** DSH's button that closes the panel, in the panel of the chat on screen (other chats' panels stay mounted, hidden). */
export const CLOSE_PANEL = '[data-sidebar-right-open] button[data-sidebar-right-toggle]'
/** DSH's button that opens it, in the chat header's corner. */
export const OPEN_PANEL = 'header [data-conversation-header-corner] button[data-sidebar-right-expand]'
/** Marks the panel's region while a back swipe carries it off (Frame.module.css draws it). */
export const LEAVING_MARK = 'data-vesta-panel-leaving'
/** How long the mark stays: past the push (320 ms) and DSH's own slide, so the panel never shows again on its way out. */
export const LEAVING_MS = 480

/**
 * Press the first button a selector finds outside a hidden chat.
 * @param root - where to look.
 * @param selector - the button.
 * @returns whether one was pressed.
 */
function press(root: ParentNode, selector: string): boolean {
  const button = [...root.querySelectorAll<HTMLButtonElement>(selector)].find(found => found.closest('[hidden]') === null)
  button?.click()
  return button !== undefined
}

/**
 * Close the right panel of the chat on screen.
 * @param root - where to look.
 * @returns whether DSH's button was there.
 */
export const closePanel = (root: ParentNode): boolean => press(root, CLOSE_PANEL)

/**
 * Open the right panel of the chat on screen.
 * @param root - where to look.
 * @returns whether DSH's button was there.
 */
export const openPanel = (root: ParentNode): boolean => press(root, OPEN_PANEL)

/**
 * Close the panel after a back swipe: its region carries on off the screen from where the finger left it while DSH puts
 * the panel away.
 * @param region - the frame's right region.
 * @returns whether DSH's button was there.
 */
export function swipePanelAway(region: HTMLElement): boolean {
  if (!closePanel(region)) return false
  region.setAttribute(LEAVING_MARK, '')
  setTimeout(() => { region.removeAttribute(LEAVING_MARK) }, LEAVING_MS)
  return true
}
