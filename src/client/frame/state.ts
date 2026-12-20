/**
 * The frame's state and the rules that change it, without React: the window width, which screen the phone shows,
 * whether the desktop sidebar is open, the right panel's presentation (as its occupant reports it) and the selected
 * main panel. The frame component renders from it; the `layout` service (DSH's layout contract) drives it.
 */
import type { Observable, PanelInfo } from '../dsh.ts'

/** Below this width the frame is the phone's two-screen stack. */
export const PHONE_MAX = 768
/** Below this width the desktop sidebar starts closed and the right panel overlays the chat. */
export const NARROW_DESKTOP = 1024
/** Desktop sidebar width. */
export const SIDEBAR_WIDTH = 300
/** Right panel: share of the window, and its bounds. */
export const RIGHTBAR_SHARE = 0.4
export const RIGHTBAR_MIN = 320
export const RIGHTBAR_MAX = 640
/** The narrowest chat column the right panel leaves beside it before it overlays the chat instead. */
export const CHAT_MIN = 420

/** Everything the frame renders from. */
export interface FrameState {
  /** Frame width in CSS pixels. */
  readonly width: number
  /** Phone: the chat list is showing (otherwise the chat). */
  readonly listOpen: boolean
  /** Desktop: the sidebar is open. */
  readonly sidebarOpen: boolean
  /** The right panel as its occupant reports it. */
  readonly rightbar: { readonly shown: boolean; readonly track: boolean; readonly fullscreen: boolean }
  /** Selected main panel: null is the conversation. */
  readonly panel: string | null
}

/** Layout derived from the state. */
export interface FrameLayout {
  phone: boolean
  /** Rendered sidebar width (0 when closed on desktop; the full width on the phone). */
  sidebarWidth: number
  /** The right panel's normal width, and whether the chat makes room for it. */
  rightbarWidth: number
  rightbarTrack: boolean
  /** Whether a normal right panel fits beside the minimum chat column. */
  rightbarFits: boolean
}

/**
 * Derive the layout.
 * @param state - frame state.
 * @returns widths and modes.
 */
export function layoutOf(state: FrameState, share?: number): FrameLayout {
  const phone = state.width < PHONE_MAX
  const sidebarWidth = phone ? state.width : state.sidebarOpen ? SIDEBAR_WIDTH : 0
  const defaultWidth = Math.round(Math.min(RIGHTBAR_MAX, Math.max(RIGHTBAR_MIN, state.width * RIGHTBAR_SHARE)))
  const available = state.width - (phone ? 0 : sidebarWidth)
  // A remembered wide split must never push the chat off screen.
  const rightbarWidth = share === undefined || available < RIGHTBAR_MIN + CHAT_MIN
    ? defaultWidth : Math.max(RIGHTBAR_MIN, Math.min(available - CHAT_MIN, Math.round(available * share)))
  const room = available - rightbarWidth
  const rightbarFits = !phone && room >= CHAT_MIN
  return {
    phone,
    sidebarWidth,
    rightbarWidth: phone ? state.width : rightbarWidth,
    rightbarTrack: state.rightbar.shown && state.rightbar.track && rightbarFits,
    rightbarFits,
  }
}

/** Which surface is at the top of the screen, under the status bar: the list's (sidebar) or the chat's (canvas). */
export type StatusSurface = 'sidebar' | 'canvas'

/**
 * The surface the status bar sits over. On the phone it is the screen in front (the list or the chat), so the bar
 * changes colour with a push, and Settings while its full-screen sheet covers both (it is drawn on the list's grouped
 * background); on desktop the chat's canvas spans the window.
 * @param state - frame state.
 * @param settingsOpen - whether DSH's Settings window is open.
 * @returns the surface whose colour the browser's theme colour should take.
 */
export function statusSurface(state: FrameState, settingsOpen = false): StatusSurface {
  return state.width < PHONE_MAX && (state.listOpen || settingsOpen) ? 'sidebar' : 'canvas'
}

/** The frame's state holder, the single writer of `FrameState`. */
export class FrameController {
  private state: FrameState
  private readonly listeners = new Set<() => void>()
  private navigation = new AbortController()
  private panelInfoValue: PanelInfo

  /** The state, as an observable the frame component binds. */
  readonly frame: Observable<FrameState> = {
    getSnapshot: () => this.state,
    subscribe: listener => this.listen(listener),
  }

  /** The selected main panel, as DSH's `usePanelInfo` standard prop reads it. */
  readonly panelInfo: Observable<PanelInfo> = {
    getSnapshot: () => this.panelInfoValue,
    subscribe: listener => this.listen(listener),
  }

  /**
   * @param width - the starting window width.
   */
  constructor(width: number) {
    // On a phone the chat list is the first screen; a narrow desktop starts with the sidebar closed.
    this.state = { width, listOpen: width < PHONE_MAX, sidebarOpen: width >= NARROW_DESKTOP, rightbar: { shown: false, track: false, fullscreen: false }, panel: null }
    this.panelInfoValue = { activePanelId: null }
  }

  private listen(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private update(next: Partial<FrameState>): void {
    const merged = { ...this.state, ...next }
    if (Object.keys(next).every(key => Object.is(merged[key as keyof FrameState], this.state[key as keyof FrameState]))) return
    this.state = merged
    if (this.panelInfoValue.activePanelId !== merged.panel) this.panelInfoValue = { activePanelId: merged.panel }
    for (const listener of [...this.listeners]) listener()
  }

  /**
   * The frame measured a new width. Crossing between phone and desktop resets the screens to that form's default.
   * @param width - frame width in CSS pixels.
   */
  setWidth(width: number): void {
    if (width <= 0 || width === this.state.width) return
    const wasPhone = this.state.width < PHONE_MAX
    const isPhone = width < PHONE_MAX
    if (wasPhone === isPhone) { this.update({ width }); return }
    this.update({ width, listOpen: false, sidebarOpen: width >= NARROW_DESKTOP })
  }

  /** DSH's sidebar toggle: on the phone, between the list and the chat; on desktop, the sidebar. */
  toggleSidebar(): void {
    if (this.state.width < PHONE_MAX) this.update({ listOpen: !this.state.listOpen })
    else this.update({ sidebarOpen: !this.state.sidebarOpen })
  }

  /** Phone: show the chat list. */
  showList(): void { this.update({ listOpen: true }) }

  /** Phone: show the chat (the browser went forward to it). */
  showChat(): void { if (this.state.width < PHONE_MAX) this.update({ listOpen: false }) }

  /** Desktop: open the sidebar. */
  openSidebar(): void { if (this.state.width >= PHONE_MAX) this.update({ sidebarOpen: true }) }

  /**
   * Select the main panel (null: the conversation). On the phone, choosing anything leaves the list for it.
   * @param panel - panel key or null.
   */
  selectPanel(panel: string | null): void {
    this.update({ panel, ...(this.state.width < PHONE_MAX ? { listOpen: false } : {}) })
  }

  /**
   * Drop a selected panel whose slot entry went away.
   * @param keys - the main slot's current keys.
   */
  retainPanels(keys: readonly string[]): void {
    if (this.state.panel !== null && !keys.includes(this.state.panel)) this.update({ panel: null })
  }

  /**
   * Start a navigation; the previous one's signal aborts.
   * @returns the new navigation's signal.
   */
  beginNavigation(): AbortSignal {
    this.navigation.abort()
    this.navigation = new AbortController()
    return this.navigation.signal
  }

  /**
   * The right panel's occupant reports its presentation.
   * @param track - whether its normal width should take room from the chat.
   * @param fullscreen - whether it covers the frame.
   */
  openRightbar(track: boolean, fullscreen: boolean): void {
    const current = this.state.rightbar
    if (current.shown && current.track === track && current.fullscreen === fullscreen) return
    this.update({ rightbar: { shown: true, track, fullscreen } })
  }

  /** The right panel closed. */
  closeRightbar(): void {
    if (this.state.rightbar.shown) this.update({ rightbar: { shown: false, track: false, fullscreen: false } })
  }

  /** End the controller: aborts the current navigation. */
  dispose(): void {
    this.navigation.abort()
    this.listeners.clear()
  }
}
