/**
 * The phone's screens in the browser's history, so the system back gesture or button goes from a chat to the chat list
 * (and from the right panel to its chat) instead of leaving the app. Each screen over the list adds one history entry
 * (same address, marked in its state); going back in the browser pops it and shows the screen under it; the frame's own
 * back button and edge swipe go back through the history too, so the entry never lingers. Going forward again shows the
 * chat, or the panel. DSH's web app keeps no history of its own (one address, no router), so the entries are the
 * frame's alone.
 */
import { PHONE_MAX, type FrameController } from './state.ts'

/** The key marking the frame's entries in `history.state`. */
export const SCREEN_KEY = 'vestaScreen'

/** The screens over the chat list, from the list up. */
const SCREENS = ['chat', 'panel'] as const

/** The parts of `window` the tracker uses. */
export interface HistoryHost {
  readonly history: { readonly state: unknown; pushState(data: unknown, unused: string): void; back(): void; go(delta: number): void }
  addEventListener(type: 'popstate', listener: () => void): void
  removeEventListener(type: 'popstate', listener: () => void): void
}

/** Opens and closes the right panel (DSH's own buttons, frame/side-panel.ts). */
export interface PanelSwitch {
  open(): void
  close(): void
}

/**
 * How many screens over the chat list a history entry stands for.
 * @param state - `history.state`.
 * @returns 0 for the list (or an entry that is not the frame's), 1 for a chat, 2 for a chat's right panel.
 */
export function entryDepth(state: unknown): number {
  if (typeof state !== 'object' || state === null) return 0
  return SCREENS.indexOf((state as Record<string, unknown>)[SCREEN_KEY] as typeof SCREENS[number]) + 1
}

/**
 * Keep the browser's history in step with the phone's screens.
 * @param controller - the frame's state.
 * @param host - the window (its history and `popstate`).
 * @param panel - the right panel's switch.
 * @returns a function that stops tracking.
 */
export function trackHistory(controller: FrameController, host: HistoryHost, panel: PanelSwitch): () => void {
  const phone = (): boolean => controller.frame.getSnapshot().width < PHONE_MAX
  /** The screens over the list now; 0 on desktop, which keeps no history. */
  const depth = (): number => {
    const state = controller.frame.getSnapshot()
    if (!phone() || state.listOpen) return 0
    return state.rightbar.shown ? 2 : 1
  }
  /** Give every screen on show above the current entry its own. */
  const push = (): void => {
    for (let at = entryDepth(host.history.state); at < depth(); at++) host.history.pushState({ [SCREEN_KEY]: SCREENS[at] }, '')
  }
  let was = depth()
  let wasPhone = phone()
  // Set while the frame follows the history, so the change it makes is not written back to it.
  let following = false
  // Our own steps back whose popstate has not arrived yet.
  let leaving = 0

  const off = controller.frame.subscribe(() => {
    const now = depth()
    const stayedPhone = wasPhone && phone()
    wasPhone = phone()
    if (now === was) return
    was = now
    if (following) return
    const entry = entryDepth(host.history.state)
    // A screen came to the front. (After a reload on a chat its entry is already the current one.)
    if (now > entry) push()
    // Back by the frame's own button or swipe, or the panel's: leave its entry the same way the browser would. While
    // such a step is on its way its popstate settles the rest.
    else if (now < entry && stayedPhone && leaving === 0) {
      leaving += 1
      if (entry - now === 1) host.history.back()
      else host.history.go(now - entry)
    }
  })

  const onPop = (): void => {
    if (leaving > 0) {
      // The answer to the frame's own step back. What changed in the meantime is settled now: a screen opened since
      // gets its entry, one closed since takes another step.
      leaving -= 1
      const behind = depth() - entryDepth(host.history.state)
      if (behind > 0) push()
      else if (behind < 0 && phone()) {
        leaving += 1
        host.history.go(behind)
      }
      return
    }
    if (!phone()) return
    const to = entryDepth(host.history.state)
    following = true
    try {
      const { shown } = controller.frame.getSnapshot().rightbar
      if (to === 0) controller.showList()
      else {
        controller.showChat()
        // DSH reports the panel's change later; by then it agrees with the entry, so nothing more is written.
        if (to === 1 && shown) panel.close()
        if (to === 2 && !shown) panel.open()
      }
    } finally {
      following = false
    }
  }
  host.addEventListener('popstate', onPop)
  return () => { off(); host.removeEventListener('popstate', onPop) }
}
