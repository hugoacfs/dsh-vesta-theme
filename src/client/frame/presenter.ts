/**
 * Puts the active theme on the page, a job DSH's own layout does and so the frame takes over when it stands in for it:
 * the root colour scheme, DSH's dark-theme and theme-source attributes (DSH's stylesheets key on them), the font size
 * and font family variables, the theme's tokens on `body`, and the browser's theme colour (the status bar on a phone).
 * The theme colour is the colour of the surface under the status bar (the list or the chat, which the frame reports),
 * in the current palette, so the bar matches the screen in front of it.
 *
 * Two rules keep the page from blinking:
 * - The page only ever shows a settled theme. DSH's theme service drops the in-memory Vesta palette whenever its
 *   settings scope reports a change (`ThemeRuntime.adopt` puts the saved light/dark/system preference back, and Vesta's
 *   palettes are never saved), and the theme part switches back a microtask later. A presenter that followed every
 *   `theme/change` would strip every `--vesta-*` token for that moment, and any style read in between (the status bar's
 *   own, for one) would start the page's colour transitions from DSH's fallbacks: a visible blink. {@link presentTheme}
 *   therefore presents the snapshot that stands once the change's own follow-ups have run, in the same task, before
 *   paint.
 * - Applying is a diff: a property is set only when its value changes and removed only when the new theme lacks it, so
 *   switching palettes never takes a token off the page that both palettes define.
 */
import type { FontRole, ThemeSnapshot } from '../dsh.ts'
import type { StatusSurface } from './state.ts'

/** DSH's attribute marking a dark palette on `body`. */
export const DARK_ATTRIBUTE = 'data-ds-dark-theme'
/** DSH's attribute recording whether the palette follows the system (on `html`). */
export const THEME_SOURCE_ATTRIBUTE = 'data-ds-theme-source'

const FONT_SIZE: Record<FontRole, string> = { text: '--dsh-content-font-size', code: '--dsh-code-font-size', terminal: '--dsh-terminal-font-size' }
const FONT_FAMILY: Record<FontRole, string> = { text: '--dsh-font-family-text', code: '--dsh-font-family-code', terminal: '--dsh-font-family-terminal' }
/** The palette token of each surface the status bar can sit over. */
export const SURFACE_TOKEN: Record<StatusSurface, string> = { sidebar: '--vesta-sidebar', canvas: '--vesta-canvas' }

/**
 * The properties a snapshot puts on `body`: the font variables, then the theme's tokens (a token of the same name wins).
 * @param snapshot - the theme snapshot.
 * @returns property name to value.
 */
function bodyProperties(snapshot: ThemeSnapshot): Map<string, string> {
  const wanted = new Map<string, string>()
  for (const role of Object.keys(FONT_SIZE) as FontRole[]) {
    const size = snapshot.fontSizes?.[role]
    if (typeof size === 'number') wanted.set(FONT_SIZE[role], `${size}px`)
  }
  for (const role of Object.keys(FONT_FAMILY) as FontRole[]) {
    const list = snapshot.fontFamilies?.[role] ?? ''
    if (list !== '') wanted.set(FONT_FAMILY[role], list)
  }
  for (const [name, value] of Object.entries(snapshot.active.tokens ?? {})) wanted.set(name, value)
  return wanted
}

/**
 * Set or remove an attribute only when it would change, so an unchanged theme makes no mutation.
 * @param element - the element.
 * @param name - the attribute.
 * @param value - its value, or null to remove it.
 */
function putAttribute(element: Element, name: string, value: string | null): void {
  if (element.getAttribute(name) === value) return
  if (value === null) element.removeAttribute(name)
  else element.setAttribute(name, value)
}

/** Applies theme snapshots to the document; one per frame lifetime. */
export class ThemePresenter {
  /** The properties this presenter has put on `body`, with the values it put. */
  private readonly applied = new Map<string, string>()
  private surface: StatusSurface = 'canvas'
  private readonly meta: HTMLMetaElement

  constructor() {
    this.meta = document.createElement('meta')
    this.meta.name = 'theme-color'
  }

  /**
   * Put a snapshot on the page, changing only what differs from what is there.
   * @param snapshot - the theme service's current snapshot.
   */
  apply(snapshot: ThemeSnapshot): void {
    const scheme = snapshot.active.colorScheme
    const root = document.documentElement
    const body = document.body
    if (root.style.colorScheme !== scheme) root.style.colorScheme = scheme
    putAttribute(root, THEME_SOURCE_ATTRIBUTE, snapshot.preference === 'system' ? 'system' : scheme)
    putAttribute(body, DARK_ATTRIBUTE, scheme === 'dark' ? '' : null)
    const wanted = bodyProperties(snapshot)
    for (const name of [...this.applied.keys()]) {
      if (wanted.has(name)) continue
      body.style.removeProperty(name)
      this.applied.delete(name)
    }
    for (const [name, value] of wanted) {
      if (this.applied.get(name) === value && body.style.getPropertyValue(name) !== '') continue
      body.style.setProperty(name, value)
      this.applied.set(name, value)
    }
    this.paintStatus()
  }

  /**
   * The frame's front screen changed: the status bar takes its colour.
   * @param surface - the surface now under the status bar.
   */
  setSurface(surface: StatusSurface): void {
    if (surface === this.surface && this.meta.isConnected) return
    this.surface = surface
    this.paintStatus()
  }

  /** Put the current surface's colour in the theme-color meta (the page background when the palette lacks the token). */
  private paintStatus(): void {
    const style = getComputedStyle(document.body)
    const colour = style.getPropertyValue(SURFACE_TOKEN[this.surface]).trim()
    const content = colour === '' ? style.backgroundColor : colour
    if (this.meta.content !== content) this.meta.content = content
    if (!this.meta.isConnected) document.head.append(this.meta)
  }

  /** Take everything back off the page. */
  dispose(): void {
    const body = document.body
    document.documentElement.style.removeProperty('color-scheme')
    document.documentElement.removeAttribute(THEME_SOURCE_ATTRIBUTE)
    body.removeAttribute(DARK_ATTRIBUTE)
    for (const name of new Set([...Object.values(FONT_SIZE), ...Object.values(FONT_FAMILY), ...this.applied.keys()])) body.style.removeProperty(name)
    this.applied.clear()
    this.meta.remove()
  }
}

/**
 * Whether a snapshot carries one of the theme's own palettes (its tokens include the theme's canvas).
 * @param snapshot - the snapshot.
 * @returns true for a Vesta palette, false for DSH's built-in themes.
 */
function isOwnPalette(snapshot: ThemeSnapshot): boolean {
  return typeof snapshot.active.tokens?.['--vesta-canvas'] === 'string'
}

/** The parts of DSH's context {@link presentTheme} uses. */
export interface ThemeSource {
  on(name: 'theme/change', listener: () => void): (() => void) | void
  theme: { getTheme(): ThemeSnapshot }
}

/**
 * Keep the page on the theme service's settled theme: present the current snapshot now, then after each change.
 *
 * A change is presented two microtasks after its `theme/change`: every follow-up the change's listeners queued (the
 * theme part's switch back to the Vesta palette after DSH drops it, among them) runs first, and the snapshot standing
 * then is the one presented, still in the same task and before paint. A snapshot replaced in between never reaches the
 * page, so the page cannot show (or start transitions from) DSH's built-in palette for a moment.
 * A snapshot carrying one of the theme's own palettes is presented at once as well (and again, unchanged, once
 * settled): it is never the passing fallback, and a listener that reads the page during the change (DSH's terminal)
 * then reads the new palette.
 * @param ctx - the context to follow (`theme/change` and `ctx.theme`).
 * @param presenter - the presenter to drive.
 * @returns stops following (the presenter itself stays; dispose it separately).
 */
export function presentTheme(ctx: ThemeSource, presenter: ThemePresenter): () => void {
  let queued = false
  let stopped = false
  presenter.apply(ctx.theme.getTheme())
  const off = ctx.on('theme/change', () => {
    if (stopped) return
    // One of the theme's own palettes is never the passing fallback: it is presented at once, before the change's
    // other listeners run. DSH's terminal reads its colours from the page in its commit for the change, and would
    // otherwise keep the old palette's until it is reopened (a switch to Light left a dark terminal).
    const now = ctx.theme.getTheme()
    if (isOwnPalette(now)) presenter.apply(now)
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queueMicrotask(() => {
        queued = false
        if (!stopped) presenter.apply(ctx.theme.getTheme())
      })
    })
  })
  return () => { stopped = true; if (typeof off === 'function') off() }
}
