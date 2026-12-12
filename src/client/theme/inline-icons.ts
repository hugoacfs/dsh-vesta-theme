/**
 * Inline icons in the chosen pack: icons DSH and other plugins draw as their own `<svg>` (not through DSH's icon sprite,
 * which the palettes' replacements cover). Each is recognised by its path data (`kit/inline-icons.data.ts`) and repainted
 * with the pack's drawing over the element's own box: a one-colour drawing as a CSS mask in the element's text colour, a
 * full-colour drawing (Liquid glass) as a background image; its own drawing is hidden. Nothing in the page's markup
 * changes, so the components that drew the icon keep working as before (their own selectors, sizes and colours still
 * apply). The DSH pack adds no rules: DSH's drawings stay.
 */
import type { Context } from '@deepseek-ai/cordis'
import { NO_TINT, iconArt, iconPackStore, svgDocument, type IconPackId, type TintSpec } from '../kit/index.ts'
import { INLINE_ICONS, type InlineIcon } from '../kit/inline-icons.data.ts'

/** Inline SVGs the rules never touch: DSH's icon sprite and the theme's own icons. */
const SVG = 'svg:not([data-dsh-icon-sprite]):not([data-vesta-icon-pack])'

/**
 * A CSS string literal.
 * @param value - the text.
 * @returns the quoted literal.
 */
const quoted = (value: string): string => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

/**
 * The selector that recognises one inline icon.
 * @param icon - the inline icon.
 * @returns the selector.
 */
export function inlineIconSelector(icon: InlineIcon): string {
  const conditions = [
    ...(icon.paths ?? []).map(start => `:has(path[d^=${quoted(start)}])`),
    ...(icon.has ?? []).map(selector => `:has(${selector})`),
  ]
  return `${SVG}${conditions.join('')}`
}

/**
 * The stylesheet that repaints every inline icon in a pack.
 * @param pack - the pack.
 * @param tint - Liquid glass's tint.
 * @returns CSS text (empty for the DSH pack).
 */
export function inlineIconSheet(pack: IconPackId, tint: TintSpec = NO_TINT): string {
  if (pack === 'dsh') return ''
  const rules: string[] = []
  for (const icon of INLINE_ICONS) {
    const art = iconArt(pack, icon.name, icon.weight ?? 'regular', tint)
    if (art === undefined) continue
    // A mask image is painted outside the page, where currentColor is black; the mask reads only its alpha.
    // (A fetched pack not yet ready draws Phosphor's; the sheet is redrawn when it arrives, with the pack store.)
    const [, , width, height] = art.viewBox.split(' ')
    const document = svgDocument(art).replace('<svg ', `<svg width="${width}" height="${height}" `)
    const url = `url("data:image/svg+xml,${encodeURIComponent(document)}")`
    const size = icon.scale === undefined ? 'contain' : `${Math.round(icon.scale * 100)}%`
    const selector = inlineIconSelector(icon)
    rules.push(
      art.colour === true
        // An image is its own document, so the drawing's gradient ids cannot clash with the page's.
        ? `${selector}{background:${url} center/${size} no-repeat}`
        : `${selector}{-webkit-mask:${url} center/${size} no-repeat;mask:${url} center/${size} no-repeat;background-color:currentColor}`,
      `${selector}>*{visibility:hidden}`,
    )
  }
  return rules.join('\n')
}

/**
 * Keep the inline icons in the chosen pack for the theme's lifetime.
 * @param ctx - the theme's context.
 */
export function installInlineIcons(ctx: Context): void {
  if (typeof document === 'undefined') return
  ctx.effect(() => {
    const tag = document.createElement('style')
    tag.dataset.vestaCss = 'inline-icons'
    document.head.appendChild(tag)
    let drawn: unknown
    const render = (): void => {
      const now = iconPackStore.snapshot()
      if (now === drawn) return
      drawn = now
      tag.textContent = inlineIconSheet(now.pack, now.tint)
    }
    render()
    const off = iconPackStore.subscribe(render)
    return () => { off(); tag.remove() }
  }, 'vesta-theme: inline icons')
}
