/**
 * Contrast of the colours the kit and the menus draw controls with, in every palette with both accents. The destructive ink is derived in the stylesheet with
 * `color-mix(in srgb, …)`; this spec mixes the same way, checks the result, and checks the sheets use those tokens.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PALETTES, paletteTokens, withAccent } from '../src/client/theme/palettes.ts'

type Rgba = readonly [number, number, number, number]

function parse(colour: string): Rgba {
  if (colour.startsWith('#')) return [1, 3, 5].map(i => Number.parseInt(colour.slice(i, i + 2), 16)).concat(1) as unknown as Rgba
  const [r = 0, g = 0, b = 0, a = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number)
  return [r, g, b, a]
}
const over = (fg: Rgba, bg: Rgba): Rgba => [0, 1, 2].map(i => fg[i]! * fg[3] + bg[i]! * (1 - fg[3])).concat(1) as unknown as Rgba
const mix = (a: Rgba, b: Rgba, weight: number): Rgba => [0, 1, 2].map(i => a[i]! * weight + b[i]! * (1 - weight)).concat(1) as unknown as Rgba
function luminance(c: Rgba): number {
  const [r, g, b] = c.slice(0, 3).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const cases = Object.values(PALETTES).flatMap(p => (['amber', 'blue'] as const).map(accent => ({ p: withAccent(p, accent), label: `${p.id} ${accent}` })))

describe.each(cases)('palette $label', ({ p }) => {
  const surface = parse(p.surface)
  const raised = parse(p.raised)
  const grounds = { surface, raised, 'fill on surface': over(parse(p.fill), surface), 'fill on raised': over(parse(p.fill), raised) }

  it('draws the off switch edge and the on track at 3:1 or more on every ground', () => {
    const tokens = paletteTokens(p)
    for (const name of ['--vesta-switch-off', '--vesta-control-edge', '--vesta-switch-on'] as const) {
      for (const [ground, colour] of Object.entries(grounds)) expect(contrast(parse(tokens[name]!), colour), `${name} on ${ground}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('keeps destructive menu rows at 4.5:1 on the card, its hover and its pressed wash', () => {
    const ink = mix(parse(p.error), parse(p.label1), 0.65)
    for (const ground of [raised, over(parse(p.hover), raised), over(parse(p.pressed), raised)]) expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('the stylesheets use the checked formulas', () => {
  it('draws the edge and the on state from the checked tokens in the kit switch, and the Capabilities rows\' neutral one', () => {
    const kit = read('src/client/kit/Controls.module.css')
    expect(kit).toContain('box-shadow: inset 0 0 0 1px var(--vesta-switch-off);')
    expect(kit).toMatch(/background: var\(--vesta-switch-on\);/)
    expect(kit).toContain('background: var(--vesta-switch-thumb);')
    expect(kit).toContain('box-shadow: inset 0 0 0 1px var(--vesta-control-edge), ')
    // The Capabilities rows draw a neutral switch: the same off edge, the selection's fill and ring when on, no accent.
    const capabilities = read('src/client/composer/Capabilities.module.css')
    expect(capabilities).toContain('box-shadow: inset 0 0 0 1px var(--vesta-switch-off);')
    expect(capabilities).toContain('box-shadow: inset 0 0 0 1px var(--vesta-control-edge), inset 0 1px 0 var(--vesta-highlight);')
    expect(capabilities.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/accent|switch-on|warn-soft/)
  })

  it('draws destructive rows with the checked error mix', () => {
    expect(read('src/styles/menus.css')).toContain('color: color-mix(in srgb, var(--vesta-error) 65%, var(--vesta-label-1));')
  })
})
