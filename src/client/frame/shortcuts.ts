/**
 * The frame's two keyboard commands: Search chats (⌘K; Ctrl+K off the Mac) and New chat (⌘⇧O; Ctrl+Shift+O). Search
 * brings the chat list forward (opening the desktop sidebar, or the phone's list) and puts the caret in its search
 * field; New chat runs the chat list's own action. They are plain key handlers on the window: DSH's shortcuts service
 * does not take ⌘K as a web default, and with DSH's sidebar switched off nothing else answers these keys.
 * Neither runs while a modal window is open or another handler has taken the key.
 */

/** A command of the frame. */
export type FrameCommand = 'search' | 'newChat'

/** The parts of a key event the decision reads. */
export interface KeyLike {
  readonly code?: string
  readonly key: string
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
  readonly repeat?: boolean
  readonly isComposing?: boolean
}

/**
 * Which command a key press asks for.
 * @param event - the key press.
 * @param mac - whether the device is a Mac (the primary modifier is ⌘ there, Ctrl elsewhere).
 * @returns the command, or null.
 */
export function commandOf(event: KeyLike, mac: boolean): FrameCommand | null {
  if (event.repeat === true || event.isComposing === true || event.altKey) return null
  const primary = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  if (!primary) return null
  const letter = typeof event.code === 'string' && event.code.startsWith('Key') ? event.code.slice(3).toLowerCase() : event.key.toLowerCase()
  if (letter === 'k' && !event.shiftKey) return 'search'
  if (letter === 'o' && event.shiftKey) return 'newChat'
  return null
}

/**
 * Whether the device is a Mac (or an iPad or iPhone with a keyboard).
 * @param nav - the browser's navigator.
 * @returns true where ⌘ is the primary modifier.
 */
export function isMac(nav: { platform?: string; userAgent?: string }): boolean {
  return /mac|iphone|ipad|ipod/i.test(`${nav.platform ?? ''} ${nav.userAgent ?? ''}`)
}

/** What the commands do, supplied by the frame. */
export interface FrameCommands {
  /** Bring the chat list forward and focus its search field; false when there is no field to focus. */
  search: () => boolean
  /** Start a new chat; false when the chat list offers no such action. */
  newChat: () => boolean
}

/**
 * Listen for the frame's commands.
 * @param target - the window.
 * @param commands - what each command does.
 * @param mac - whether ⌘ is the primary modifier.
 * @returns a function that stops listening.
 */
export function installShortcuts(target: Pick<Window, 'addEventListener' | 'removeEventListener' | 'document'>, commands: FrameCommands, mac: boolean): () => void {
  const onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return
    const command = commandOf(event, mac)
    if (command === null) return
    // A modal window (Settings, a sheet) owns the keyboard while it is open.
    if (target.document.querySelector('[aria-modal="true"]') !== null) return
    if (commands[command]()) event.preventDefault()
  }
  target.addEventListener('keydown', onKey)
  return () => { target.removeEventListener('keydown', onKey) }
}
