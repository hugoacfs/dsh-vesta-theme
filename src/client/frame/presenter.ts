/**
 * Puts the active theme on the page, a job DSH's own layout does and so the frame takes over when it stands in for it:
 * the root colour scheme, DSH's dark-theme and theme-source attributes (DSH's stylesheets key on them), the font size
 * and font family variables, the theme's tokens on `body`, and the browser's theme colour (the status bar on a phone).
 */
import type { FontRole, ThemeSnapshot } from '../dsh.ts'

/** DSH's attribute marking a dark palette on `body`. */
export const DARK_ATTRIBUTE = 'data-ds-dark-theme'
/** DSH's attribute recording whether the palette follows the system (on `html`). */
export const THEME_SOURCE_ATTRIBUTE = 'data-ds-theme-source'

const FONT_SIZE: Record<FontRole, string> = { text: '--dsh-content-font-size', code: '--dsh-code-font-size', terminal: '--dsh-terminal-font-size' }
const FONT_FAMILY: Record<FontRole, string> = { text: '--dsh-font-family-text', code: '--dsh-font-family-code', terminal: '--dsh-font-family-terminal' }

/** Applies theme snapshots to the document; one per frame lifetime. */
export class ThemePresenter {
  private applied: string[] = []
  private readonly meta: HTMLMetaElement

  constructor() {
    this.meta = document.createElement('meta')
    this.meta.name = 'theme-color'
  }

  /**
   * Put a snapshot on the page.
   * @param snapshot - the theme service's current snapshot.
   */
  apply(snapshot: ThemeSnapshot): void {
    const scheme = snapshot.active.colorScheme
    const root = document.documentElement
    const body = document.body
    root.style.colorScheme = scheme
    root.setAttribute(THEME_SOURCE_ATTRIBUTE, snapshot.preference === 'system' ? 'system' : scheme)
    if (scheme === 'dark') body.setAttribute(DARK_ATTRIBUTE, '')
    else body.removeAttribute(DARK_ATTRIBUTE)
    for (const role of Object.keys(FONT_SIZE) as FontRole[]) {
      const size = snapshot.fontSizes?.[role]
      if (typeof size === 'number') body.style.setProperty(FONT_SIZE[role], `${size}px`)
    }
    for (const role of Object.keys(FONT_FAMILY) as FontRole[]) {
      const list = snapshot.fontFamilies?.[role] ?? ''
      if (list === '') body.style.removeProperty(FONT_FAMILY[role])
      else body.style.setProperty(FONT_FAMILY[role], list)
    }
    for (const name of this.applied) body.style.removeProperty(name)
    this.applied = []
    for (const [name, value] of Object.entries(snapshot.active.tokens ?? {})) {
      body.style.setProperty(name, value)
      this.applied.push(name)
    }
    this.meta.content = getComputedStyle(body).backgroundColor
    if (!this.meta.isConnected) document.head.append(this.meta)
  }

  /** Take everything back off the page. */
  dispose(): void {
    const body = document.body
    document.documentElement.style.removeProperty('color-scheme')
    document.documentElement.removeAttribute(THEME_SOURCE_ATTRIBUTE)
    body.removeAttribute(DARK_ATTRIBUTE)
    for (const name of [...Object.values(FONT_SIZE), ...Object.values(FONT_FAMILY), ...this.applied]) body.style.removeProperty(name)
    this.applied = []
    this.meta.remove()
  }
}
