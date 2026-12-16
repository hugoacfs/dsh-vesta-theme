/** The chat list's look: New chat is the list's one filled amber, and the pilot light
 * breathes at one rhythm wherever the list shows it. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ACCENTS, PALETTES, withAccent, type AccentId } from '../src/client/theme/palettes.ts'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/client/chats/ChatList.module.css')
const source = read('src/client/chats/ChatList.tsx')
/** The declarations of one rule, by its exact selector. */
const rule = (selector: string) => {
  const start = sheet.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(start, sheet.indexOf('}', start))
}

describe('the chat list', () => {
  it('draws the list\'s tile and the phone\'s round compose in solid fire with the accent\'s own ink', () => {
    expect(rule('.barActions .compose::before')).toMatch(/border-radius: var\(--vesta-radius-full\);/)
    expect(rule('\n.rowTile')).toMatch(/background: var\(--vesta-accent-ink\);/)
    expect(rule('.barActions .compose::before')).toMatch(/background: var\(--vesta-accent-ink\);/)
    expect(rule('\n.rowTile')).toMatch(/color: var\(--vesta-on-accent\);/)
    expect(sheet).not.toMatch(/accent-soft/)
  })

  it('keeps the phone\'s compose round in every state: the target stays clear on hover and press, the hover deepens the circle, the focus ring is round', () => {
    expect(rule('.list[data-phone] .barActions > .compose')).toMatch(/border-radius: var\(--vesta-radius-full\);/)
    expect(rule('.barActions .compose.compose:is(:hover, :active)')).toMatch(/background-color: transparent;/)
    expect(rule('.barActions .compose:hover:not(:disabled)::before')).toMatch(/var\(--vesta-accent-ink\)/)
    expect(rule('.barActions .compose.compose:focus-visible')).toMatch(/outline-offset: calc\(var\(--vesta-focus-offset\) - var\(--vesta-space-4\)\);/)
  })

  it('draws the phone\'s compose as the same solid accent button', () => {
    const compose = source.match(/<IconButton icon="note-pencil"[^>]*>/g) ?? []
    expect(compose.length).toBe(2)
    for (const tag of compose) expect(tag).toContain('tone="accent"')
  })

  it('gives every pilot light one breath of 2.4s (three lingers), and holds it still without motion', () => {
    expect(sheet.match(/animation: vesta-pilot-breath [^;]+;/g)).toEqual(['animation: vesta-pilot-breath calc(3 * var(--vesta-dur-linger)) ease-in-out infinite;'])
    expect(sheet.match(/@keyframes vesta-pilot/g)).toHaveLength(1)
    // Cheap: the breath animates opacity alone (no box-shadow repaint per frame).
    const frames = sheet.slice(sheet.indexOf('@keyframes vesta-pilot-breath'), sheet.indexOf('}\n}', sheet.indexOf('@keyframes vesta-pilot-breath')))
    expect(frames).not.toMatch(/box-shadow|width|height|filter/)
    const reduced = sheet.slice(sheet.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.pilot \{\s*animation: none;/)
  })
})

// WCAG contrast, translucent washes painted over their ground.
type Rgb = readonly [number, number, number]
const parse = (colour: string): { rgb: Rgb; alpha: number } => {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour)
  if (hex) return { rgb: [0, 2, 4].map(i => Number.parseInt(hex[1]!.slice(i, i + 2), 16)) as unknown as Rgb, alpha: 1 }
  const fn = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(colour)!
  return { rgb: [Number(fn[1]), Number(fn[2]), Number(fn[3])], alpha: fn[4] === undefined ? 1 : Number(fn[4]) }
}
const over = (top: string, ground: Rgb): Rgb => {
  const { rgb, alpha } = parse(top)
  return rgb.map((c, i) => c * alpha + ground[i]! * (1 - alpha)) as unknown as Rgb
}
const luminance = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map(v => v / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

describe('Firefox scrollbars', () => {
  it('are thin and in the theme\'s scrollbar grey in the chat list and Settings, and only in Firefox', () => {
    const settings = read('src/styles/settings.css')
    for (const [css, selector] of [[sheet, '.list'], [settings, "[data-shortcut-modal='settings']"]] as const) {
      const at = css.indexOf('@supports (-moz-appearance: none) {')
      expect(at).toBeGreaterThan(-1)
      const block = css.slice(at, css.indexOf('\n}\n', at))
      expect(block).toContain(`${selector} {`)
      expect(block).toMatch(/scrollbar-width: thin;\s*scrollbar-color: var\(--dsw-alias-scrollbar-bg-l2, var\(--vesta-label-4\)\) transparent;/)
      // Outside the Firefox block the properties would switch off the scrollbar Chromium already styles.
      expect(css.replace(block, '')).not.toMatch(/scrollbar-(width|color):/)
    }
  })
})

describe('New chat\'s button and the rows\' ⋯ in every palette and accent', () => {
  for (const [id, base] of Object.entries(PALETTES)) {
    for (const accent of Object.keys(ACCENTS) as AccentId[]) {
      it(`${id}, ${accent}: the button's label reads 4.5:1 on its fill and hover fill; its edge stands 3:1 off the sidebar`, () => {
        const p = withAccent(base, accent)
        const sidebar = parse(p.sidebar).rgb
        for (const fill of [p.accent, p.accentHover]) expect(contrast(parse(p.onAccent).rgb, parse(fill).rgb)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(parse(p.accentInk).rgb, sidebar)).toBeGreaterThanOrEqual(3)
      })
    }
    it(`${id}: a row's ⋯ at rest (label 4) stands 3:1 off the sidebar and the open chat's row`, () => {
      const sidebar = parse(base.sidebar).rgb
      const ink = parse(base.label4).rgb
      for (const ground of [sidebar, over(base.selection, sidebar)]) expect(contrast(ink, ground)).toBeGreaterThanOrEqual(3)
    })
  }
})

describe('the tile and compose in every palette and accent', () => {
  for (const [id, base] of Object.entries(PALETTES)) {
    for (const accent of Object.keys(ACCENTS) as AccentId[]) {
      it(`${id}, ${accent}: the tile stands 3:1 off the sidebar, hover and selected row; its glyph 3:1 on it`, () => {
        const p = withAccent(base, accent)
        const tile = parse(p.accentInk).rgb
        const sidebar = parse(p.sidebar).rgb
        for (const ground of [sidebar, over(p.hover, sidebar), over(p.selection, sidebar)]) {
          expect(contrast(tile, ground)).toBeGreaterThanOrEqual(3)
        }
        expect(contrast(parse(p.onAccent).rgb, tile)).toBeGreaterThanOrEqual(3)
      })
    }
  }
})
