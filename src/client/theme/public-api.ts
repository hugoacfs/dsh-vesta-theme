/**
 * The theme's public face for other pages and plugins of the same origin, such as a call page in an iframe.
 * It is `window.vestaTheme`, versioned, plain data and functions, so a reader needs none of the theme's
 * code: read `window.parent.vestaTheme?.version === 1`, and keep your own icons when it is absent or returns nothing.
 *
 * `icons`:
 * - `pack()`: the pack shown (`phosphor`, `solar`, `liquid` or `dsh`).
 * - `names()`: the icon names it draws (the theme's meanings, such as `microphone`, `x`, `play`, `waveform`).
 * - `svg(name, weight?, idPrefix?)`: a complete SVG document for one icon in the pack and tint shown, or undefined for an
 *   unknown name. One-colour drawings paint with `currentColor`; full-colour ones (Liquid glass) carry their own colours
 *   and element ids, prefixed with `idPrefix` so several can share a page. In the DSH pack it is DSH's own drawing, read
 *   from DSH's icon sprite on this page. Size it with CSS (it has a viewBox, no size).
 * - `subscribe(listener)`: called when the pack, tint or palette accent changes; returns the unsubscribe function.
 * @module
 */
import type { Context } from '@deepseek-ai/cordis'
import { iconArt, iconPackStore, scopeIds, svgDocument, type IconPackId, type IconWeight } from '../kit/index.ts'
import { DSH_GLYPHS, KIT_ICON_NAMES } from '../kit/icons.generated.ts'
import { INLINE_ICONS } from '../kit/inline-icons.data.ts'

/** Version 1 of the icons part. */
export interface VestaThemeIcons {
  pack(): IconPackId
  names(): readonly string[]
  svg(name: string, weight?: IconWeight, idPrefix?: string): string | undefined
  subscribe(listener: () => void): () => void
}

/** What the theme publishes as `window.vestaTheme`. */
export interface VestaThemeApi {
  readonly version: 1
  readonly icons: VestaThemeIcons
}

/** Every icon name the packs draw. */
const NAMES: readonly string[] = [...new Set([...KIT_ICON_NAMES, ...Object.keys(DSH_GLYPHS), ...INLINE_ICONS.map(icon => icon.name)])].sort()

/** Root presentation attributes DSH's symbols carry (its stroke artwork sets the stroke on the root). */
const ROOT_ATTRIBUTES = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'] as const

/**
 * DSH's own drawing for a `<use>` of its sprite, as a complete document.
 * @param use The `<use href="#dsw-icon-…">` markup.
 * @param prefix Id prefix for the drawing's own ids.
 * @returns The document, or undefined when this page has no such symbol.
 */
function dshSymbolDocument(use: string, prefix: string): string | undefined {
  if (typeof document === 'undefined') return undefined
  const id = use.match(/href="#([^"]+)"/)?.[1]
  const symbol = id === undefined ? null : document.getElementById(id)
  const viewBox = symbol?.getAttribute('viewBox')
  if (!symbol || symbol.tagName.toLowerCase() !== 'symbol' || !viewBox) return undefined
  const attributes = ROOT_ATTRIBUTES.map(name => [name, symbol.getAttribute(name)] as const).filter(([, value]) => value !== null)
    .map(([name, value]) => ` ${name}="${value!.replace(/"/g, '&quot;')}"`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${attributes}>${scopeIds(symbol.innerHTML, prefix)}</svg>`
}

/**
 * Phosphor's drawing as a complete document.
 * @param name The icon name.
 * @param weight The weight.
 * @returns The document, or undefined.
 */
function phosphorDocument(name: string, weight: IconWeight): string | undefined {
  const art = iconArt('phosphor', name, weight)
  return art === undefined ? undefined : svgDocument(art)
}

/**
 * The API over the page's icon store.
 * @returns the API object.
 */
export function createVestaThemeApi(): VestaThemeApi {
  const icons: VestaThemeIcons = {
    pack: () => iconPackStore.get(),
    names: () => NAMES,
    svg: (name, weight = 'regular', idPrefix = 'vesta-icon') => {
      if (!NAMES.includes(name)) return undefined
      const { pack, tint } = iconPackStore.snapshot()
      const art = iconArt(pack, name, weight, tint)
      if (art === undefined) return undefined
      const prefix = idPrefix.replace(/[^a-zA-Z0-9_-]/g, '')
      // The DSH pack draws with DSH's sprite, which lives in this page only: other pages get the symbol's own drawing (DSH's),
      // or Phosphor's when this page has no such symbol.
      if (art.body.startsWith('<use ')) return dshSymbolDocument(art.body, prefix) ?? phosphorDocument(name, weight)
      return svgDocument({ ...art, body: art.colour === true ? scopeIds(art.body, prefix) : art.body })
    },
    subscribe: listener => iconPackStore.subscribe(listener),
  }
  return Object.freeze({ version: 1 as const, icons: Object.freeze(icons) })
}

/**
 * Publish `window.vestaTheme` for the theme's lifetime.
 * @param ctx - the theme's context.
 */
export function installVestaThemeApi(ctx: Context): void {
  if (typeof window === 'undefined') return
  ctx.effect(() => {
    const api = createVestaThemeApi()
    const host = window as unknown as { vestaTheme?: VestaThemeApi }
    host.vestaTheme = api
    return () => { if (host.vestaTheme === api) delete host.vestaTheme }
  }, 'vesta-theme: window.vestaTheme')
}
