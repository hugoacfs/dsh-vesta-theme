import { describe, expect, it } from 'vitest'
import { ACCENTS, PALETTES, asAccent, paletteTokens, withAccent, type Palette } from '../src/client/theme/palettes.ts'

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const surfaces = (p: Palette) => ({ canvas: p.canvas, sidebar: p.sidebar, surface: p.surface, raised: p.raised, control: p.control })

const blue = Object.values(PALETTES).map(p => ({ ...withAccent(p, 'blue'), label: `${p.id} blue` }))
const amber = Object.values(PALETTES).map(p => ({ ...p, label: p.id }))

describe.each([...amber, ...blue])('palette $label', (p) => {
  it.each(['label1', 'label2', 'label3', 'accentText', 'done', 'warn', 'error', 'info'] as const)(
    '%s reads at 4.5:1 or better on every surface', (ink) => {
      for (const [name, ground] of Object.entries(surfaces(p))) {
        expect(contrast(p[ink], ground), `${ink} on ${name}`).toBeGreaterThanOrEqual(4.5)
      }
    })

  it('puts ink on the accent fill, and its hover, that reads at 4.5:1 or better', () => {
    expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(p.onAccent, p.accentHover)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps the toast\'s action readable on its dark ground', () => {
    expect(contrast(p.scheme === 'dark' ? p.accentText : p.toastAction, p.scheme === 'dark' ? p.fill : '#2b2b2e')).toBeGreaterThanOrEqual(4.5)
  })

  it('maps every token from the palette and sets the fonts through the built-in-stack variables', () => {
    const tokens = paletteTokens(p)
    expect(tokens['--dsw-alias-bg-base']).toBe(p.canvas)
    expect(tokens['--dsw-alias-label-primary']).toBe(p.label1)
    expect(tokens['--dsw-alias-state-business-primary']).toBe(p.accent)
    expect(tokens['--dsh-font-family-text-default']).toMatch(/^-apple-system/)
    // A font chosen in Settings must still lead the stack, so the composite font variable is left to DSH.
    expect(tokens).not.toHaveProperty('--dsw-font-family')
  })
})

describe('the three palettes', () => {
  it('puts dark ink on the amber fill, because white on it fails the 4.5:1 text minimum', () => {
    for (const p of Object.values(PALETTES)) expect(contrast('#ffffff', p.accent)).toBeLessThan(4.5)
  })

  it('offers blue as Vesta\'s info blue, amber unchanged, and reads anything else as amber', () => {
    expect(withAccent(PALETTES.dark, 'blue').accent).toBe(PALETTES.dark.info)
    expect(withAccent(PALETTES.light, 'blue').accent).toBe(PALETTES.light.info)
    expect(withAccent(PALETTES.oled, 'blue').canvas).toBe('#000000')
    expect(withAccent(PALETTES.dark, 'amber')).toBe(PALETTES.dark)
    expect(paletteTokens(withAccent(PALETTES.light, 'blue'))['--vesta-ember-gradient']).toContain(ACCENTS.blue.light.ember1)
    expect([asAccent('blue'), asAccent('amber'), asAccent('green'), asAccent(undefined)]).toEqual(['blue', 'amber', 'amber', 'amber'])
  })

  it('keeps the amber accent of today in both dark palettes', () => {
    expect(PALETTES.dark.accent).toBe('#f39462')
    expect(PALETTES.oled.accent).toBe('#f39462')
  })

  it('makes OLED true black and Dark a neutral grey between GitHub and Claude', () => {
    expect(PALETTES.oled.canvas).toBe('#000000')
    expect(luminance(PALETTES.dark.canvas)).toBeGreaterThan(luminance('#0d1117'))
    expect(luminance(PALETTES.dark.canvas)).toBeLessThan(luminance('#22272e'))
  })

  it('separates cards from the canvas by the same step in OLED and Dark', () => {
    const step = (p: Palette) => contrast(p.surface, p.canvas)
    expect(Math.abs(step(PALETTES.oled) - step(PALETTES.dark))).toBeLessThan(0.05)
  })
})

describe('the corner scale', () => {
  it('gives cards the composer bubble\'s 16px and controls about 30% of their height, in every palette', () => {
    for (const p of Object.values(PALETTES)) {
      const t = paletteTokens(p)
      expect(t['--vesta-radius-card']).toBe('16px')
      expect(t['--vesta-radius-control']).toBe('10px')
      // DSH's card tokens follow the card corner; its control tokens stay small; its dialogs match the theme's sheets.
      expect([t['--dsw-radius-lg'], t['--dsw-radius-xl']]).toEqual(['16px', '16px'])
      expect([t['--dsw-radius-sm'], t['--dsw-radius-md']]).toEqual(['10px', '12px'])
      expect(t['--dsw-radius-panel']).toBe('22px')
    }
  })
})
