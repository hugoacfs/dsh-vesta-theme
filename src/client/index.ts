/**
 * Vesta, browser half: one Cordis plugin that installs the theme's parts on the running DSH web app. Each part uses
 * only the DSH members in `dsh.ts`, through the compatibility module, so a part this DSH cannot host stays DSH's own
 * and is reported, and the rest still apply.
 */
import type { Context } from '@deepseek-ai/cordis'
import './dsh.ts'
import { createCompat } from './compat.ts'
import { applyChats } from './chats/index.ts'
import { applyComposer } from './composer/index.ts'
import { applyConversation } from './conversation/index.ts'
import { applySheetDrag } from './sheets/drag.ts'
import { applyCustom } from './custom/index.ts'
import mark from './assets/vesta-mark.svg?raw'
import type { BrandData } from './chats/ChatList.tsx'
import type { ConfigForm, Observable } from './dsh.ts'
import { applyFrame } from './frame/index.ts'
import { createFrameLink } from './frame/link.ts'
import { applyHero } from './hero/index.ts'
import { applyHiddenWorkspaces } from './workspaces.ts'
import { applyToolRows } from './tools/index.ts'
import { applyTheme, type ThemeSettings } from './theme/index.ts'

/** The theme's settings row: the id of its row in the profile (`cordis.patch.yml`). */
export const SETTINGS_ROW = 'vesta-theme'

/** The plugin's name. */
export const name = 'dsh-vesta-theme'
/** The DSH services the theme needs before it starts. */
export const inject = ['theme', 'locale', 'slots', 'configForms']

/**
 * Install the theme.
 * @param ctx - the client context.
 */
export function apply(ctx: Context): void {
  const compat = createCompat(ctx)
  const settings = ctx.configForms.get<ThemeSettings>(SETTINGS_ROW)
  const link = createFrameLink()
  applyFrame(ctx, { productTitle: () => brandTitle(settings.getSnapshot().value), link })
  applyTheme(ctx, settings, compat)
  applyConversation(ctx, compat)
  applySheetDrag(ctx)
  const markInUse = applyCustom(ctx, compat, settings, DEFAULT_MARK)
  const brand = brandSource(settings, markInUse)
  applyChats(ctx, compat, brand, settings, link)
  applyHiddenWorkspaces(ctx, settings)
  applyHero(ctx, brand, settings)
  applyToolRows(ctx, settings)
  applyComposer(ctx, compat, settings)
}

/**
 * The product title: the configured name, then the environment badge when there is one ("Vesta Stage").
 * @param value - the theme's saved settings.
 * @returns the title.
 */
export function brandTitle(value: Partial<ThemeSettings> | undefined): string {
  const name = value?.brandName?.trim() || 'Vesta'
  const badge = value?.environmentBadge?.trim()
  return badge ? `${name} ${badge}` : name
}

/** The theme's default mark (the Vesta emblem) as an image source. */
export const DEFAULT_MARK = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mark)}`

/**
 * The brand as the chat list shows it, following the theme's settings.
 * @param settings - the theme's settings row.
 * @returns an observable brand.
 */
function brandSource(settings: ConfigForm<ThemeSettings>, mark: Observable<string>): Observable<BrandData> {
  let cached: BrandData | undefined
  const read = (): BrandData => {
    const value = settings.getSnapshot().value
    const next = { name: value?.brandName?.trim() || 'Vesta', badge: value?.environmentBadge?.trim() ?? '', mark: mark.getSnapshot() }
    if (cached === undefined || cached.name !== next.name || cached.badge !== next.badge || cached.mark !== next.mark) cached = next
    return cached
  }
  return {
    getSnapshot: read,
    subscribe: (listener) => {
      const offs = [settings.subscribe(listener), mark.subscribe(listener)]
      return () => { for (const off of offs) off() }
    },
  }
}
