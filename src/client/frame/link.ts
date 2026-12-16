/**
 * What the frame and the chat list tell each other, wired once by the theme's entry: the list names the folder the
 * phone's back button returns to, asks the frame whether the desktop sidebar is open (to show a folder from the
 * chat header), and lends the frame its New chat action for the keyboard command.
 */
import type { Observable } from '../dsh.ts'

/** The link between the frame and the chat list. */
export interface FrameLink {
  /** The open folder's title on the list (null: the top level), for the phone's back button. */
  readonly backTitle: Observable<string | null>
  /** Set by the chat list. */
  setBackTitle: (title: string | null) => void
  /** Whether the desktop sidebar is open; the frame sets it (false until it does). */
  sidebarOpen: () => boolean
  /** Start a new chat, as the list's New chat does; the chat list sets it (the frame's ⌘⇧O runs it). */
  newChat?: (() => void) | undefined
}

/**
 * Make the link.
 * @returns a link with no folder named and the sidebar reported closed.
 */
export function createFrameLink(): FrameLink {
  let title: string | null = null
  const listeners = new Set<() => void>()
  return {
    backTitle: {
      getSnapshot: () => title,
      subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    },
    setBackTitle: (next) => {
      if (next === title) return
      title = next
      for (const listener of [...listeners]) listener()
    },
    sidebarOpen: () => false,
  }
}
