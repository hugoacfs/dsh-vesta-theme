import type { Context } from '@deepseek-ai/cordis'
import sheet from '../../styles/theme.css?inline'
import settingsSheet from '../../styles/settings.css?inline'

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
    return () => { tag.remove(); settings.remove() }
  }, 'vesta-theme: theme.css and settings.css')
}
