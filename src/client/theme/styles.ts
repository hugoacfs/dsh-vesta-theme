import type { Context } from '@deepseek-ai/cordis'
import sheet from '../../styles/theme.css?inline'
import settingsSheet from '../../styles/settings.css?inline'
import settingsPagesSheet from '../../styles/settings-pages.css?inline'

/**
 * Mount the theme's global sheets (the phone shell, Settings as grouped lists) for exactly the theme's lifetime.
 * @param ctx - the theme's context.
 */
export function installThemeStyles(ctx: Context): void {
  if (typeof document === 'undefined') return
  ctx.effect(() => {
    const tag = document.createElement('style')
    tag.dataset.vestaCss = 'theme.css'
    tag.textContent = sheet
    document.head.appendChild(tag)
    const settings = document.createElement('style')
    settings.dataset.vestaCss = 'settings.css'
    settings.textContent = settingsSheet
    document.head.appendChild(settings)
    // Settings' pages other than General, after the sheet that draws the window they sit in.
    const pages = document.createElement('style')
    pages.dataset.vestaCss = 'settings-pages.css'
    pages.textContent = settingsPagesSheet
    document.head.appendChild(pages)
    return () => { tag.remove(); settings.remove(); pages.remove() }
  }, 'vesta-theme: theme.css, settings.css and settings-pages.css')
}
