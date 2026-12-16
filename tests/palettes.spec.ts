import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACCENTS, FONT_READING, PALETTES, asAccent, bubbleUser, mix, paletteTokens, withAccent, withAlpha, type Palette, type ToolTintId } from '../src/client/theme/palettes.ts'

// ── WCAG 2.x contrast, with alpha compositing ───────────────────────────────────────────────────────────────────────

type Rgb = readonly [number, number, number]

/** Parse `#rrggbb` or `rgb()/rgba()` into channels (0–255) and alpha. */
function parse(colour: string): { rgb: Rgb; alpha: number } {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour)
  if (hex) {
    const n = hex[1]!
    return { rgb: [0, 2, 4].map(i => Number.parseInt(n.slice(i, i + 2), 16)) as unknown as Rgb, alpha: 1 }
  }
  const fn = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(colour)
  if (!fn) throw new Error(`not a colour the test can read: ${colour}`)
  return { rgb: [Number(fn[1]), Number(fn[2]), Number(fn[3])], alpha: fn[4] === undefined ? 1 : Number(fn[4]) }
}

/** Paint a (possibly translucent) colour over an opaque ground; the result is opaque, unrounded. */
function over(top: string, ground: Rgb): Rgb {
  const { rgb, alpha } = parse(top)
  return rgb.map((c, i) => c * alpha + ground[i]! * (1 - alpha)) as unknown as Rgb
}

const solid = (colour: string): Rgb => {
  const { rgb, alpha } = parse(colour)
  if (alpha !== 1) throw new Error(`expected an opaque colour: ${colour}`)
  return rgb
}

/** WCAG relative luminance. */
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map(v => v / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two opaque colours. */
function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

// ── The grounds of a palette ────────────────────────────────────────────────────────────────────────────────────────

type Grounds = Record<string, Rgb>

/** Where a row, a card or a control can sit. */
const base = (p: Palette): Grounds => ({
  canvas: solid(p.canvas), sidebar: solid(p.sidebar), surface: solid(p.surface), raised: solid(p.raised),
})

/** Every opaque ground that carries running text and icons. */
const opaque = (p: Palette): Grounds => ({
  ...base(p), control: solid(p.control), fill: solid(p.fill), bubble: solid(p.bubble), selection: solid(p.selection),
  code: solid(p.code), codeBanner: solid(p.codeBanner),
})

/** The user's amber-tinted bubble. */
const userBubble = (p: Palette): Grounds => ({ bubbleUser: solid(bubbleUser(p)) })

/** The tool-step icon circles, over the grounds a timeline sits on (the canvas and a card). */
const toolCircles = (p: Palette): Grounds => Object.fromEntries(Object.entries(p.toolTints).flatMap(([tool, tint]) =>
  [['canvas', p.canvas], ['surface', p.surface]].map(([name, ground]) => [`${tool} tint over ${name}`, over(tint, solid(ground!))])))

/** A translucent wash over each base ground. */
function washed(p: Palette, name: string, wash: string): Grounds {
  return Object.fromEntries(Object.entries(base(p)).map(([ground, rgb]) => [`${name} over ${ground}`, over(wash, rgb)]))
}

const hovered = (p: Palette): Grounds => washed(p, 'hover', p.hover)
const pressed = (p: Palette): Grounds => washed(p, 'pressed', p.pressed)
const softs = (p: Palette): Grounds => ({
  ...washed(p, 'accentSoft', p.accentSoft), ...washed(p, 'doneSoft', p.doneSoft),
  ...washed(p, 'warnSoft', p.warnSoft), ...washed(p, 'errorSoft', p.errorSoft),
})

/**
 * The colour pairs of a palette: every text and icon role against every ground it can sit on.
 * `text` pairs must reach 4.5:1, `nonText` pairs (lines, icons, rings, control edges) 3:1.
 */
function pairs(p: Palette): { text: Record<string, Grounds>; nonText: Record<string, Grounds> } {
  const selected = { selected: solid(p.selected) }
  return {
    text: {
      // Primary and secondary text go anywhere, the selected segment and every wash included.
      label1: { ...opaque(p), ...selected, ...hovered(p), ...pressed(p), ...softs(p), ...userBubble(p), ...toolCircles(p) },
      // (label 2 is also the icon inside a tool circle)
      label2: { ...opaque(p), ...selected, ...hovered(p), ...pressed(p), ...softs(p), ...userBubble(p), ...toolCircles(p) },
      // Captions go on every ground and under a hover, but not on the selected segment or inside a state wash.
      // They also caption the user's bubble (its time, its attachments).
      label3: { ...opaque(p), ...hovered(p), ...userBubble(p) },
      // Links and plain accent buttons, on grounds, hovered, on the accent's own wash and in the user's bubble.
      accentText: { ...opaque(p), ...hovered(p), ...washed(p, 'accentSoft', p.accentSoft), ...userBubble(p) },
      // Answer text: wherever an answer is set (the canvas, a card, a sheet), and selected-row and code grounds beside it.
      readingInk: { ...opaque(p), ...hovered(p) },
      // State text, on grounds, hovered, and on its own wash (badges, destructive buttons, inside sheets too).
      done: { ...opaque(p), ...hovered(p), ...washed(p, 'doneSoft', p.doneSoft) },
      warn: { ...opaque(p), ...hovered(p), ...washed(p, 'warnSoft', p.warnSoft) },
      error: { ...opaque(p), ...hovered(p), ...washed(p, 'errorSoft', p.errorSoft) },
      info: { ...opaque(p), ...hovered(p) },
      // Ink on solid fills.
      onAccent: { accent: solid(p.accent), accentHover: solid(p.accentHover) },
      onFill: { infoFill: solid(p.infoFill), warnFill: solid(p.warnFill), dangerFill: solid(p.dangerFill) },
      onInverse: { inverse: solid(p.inverse) },
      toastAction: { inverse: solid(p.inverse) },
    },
    nonText: {
      // Lines, icons, the focus ring and the pilot light.
      accentInk: { ...opaque(p), ...selected, ...hovered(p), ...pressed(p), ...washed(p, 'accentSoft', p.accentSoft), ...userBubble(p) },
      // Chevrons, separators that carry meaning, disabled marks, at rest (a hover is passing, and the row's text carries it).
      label4: { ...base(p), control: solid(p.control), bubble: solid(p.bubble), selection: solid(p.selection) },
      // The edge of a field, a segment group and the selected segment (against the track, `fill`), the off switch.
      controlEdge: { ...base(p), control: solid(p.control), fill: solid(p.fill), bubble: solid(p.bubble) },
      // The switch's on track against its row, and the thumb against both tracks.
      switchOn: { ...base(p), thumb: solid(p.onFill) },
      // (the off track is `controlEdge`, checked against the grounds above)
      onFill: { 'switch off track': solid(p.controlEdge) },
    },
  }
}

/** The widest gap between a warm neutral's red and blue: clearly warm, far short of the accent (amber's is 145 and up). */
const WARM_SPREAD = 28

const amber = Object.values(PALETTES).map(p => ({ p, label: p.id }))
const blue = Object.values(PALETTES).map(p => ({ p: withAccent(p, 'blue'), label: `${p.id} blue` }))

describe.each([...amber, ...blue])('palette $label', ({ p }) => {
  const { text, nonText } = pairs(p)
  const ink = (role: string) => solid((p as unknown as Record<string, string>)[role]!)

  it.each(Object.keys(text))('%s reads at 4.5:1 or better on every ground it can sit on', (role) => {
    const failures = Object.entries(text[role]!)
      .map(([ground, rgb]) => ({ ground, ratio: contrast(ink(role), rgb) }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(({ ground, ratio }) => `${role} on ${ground}: ${ratio.toFixed(2)}`)
    expect(failures).toEqual([])
  })

  it.each(Object.keys(nonText))('%s (non-text) reaches 3:1 on every ground it can sit on', (role) => {
    const failures = Object.entries(nonText[role]!)
      .map(([ground, rgb]) => ({ ground, ratio: contrast(ink(role), rgb) }))
      .filter(({ ratio }) => ratio < 3)
      .map(({ ground, ratio }) => `${role} on ${ground}: ${ratio.toFixed(2)}`)
    expect(failures).toEqual([])
  })

  it('draws the focus ring, borders of selected things and the switch from colours the pairs above pin', () => {
    const t = paletteTokens(p)
    expect(t['--vesta-focus']).toBe(p.accentInk)
    expect(t['--vesta-accent-ink']).toBe(p.accentInk)
    expect(t['--dsw-focus-ring-color']).toBe(p.accentInk)
    expect(t['--vesta-pilot']).toBe(p.accentInk)
    expect(t['--vesta-control-edge']).toBe(p.controlEdge)
    expect(t['--vesta-switch-off']).toBe(p.controlEdge)
    expect(t['--vesta-switch-on']).toBe(p.switchOn)
    expect([t['--vesta-switch-thumb'], t['--dsw-alias-switch-thumb']]).toEqual([p.onFill, p.onFill])
    expect(t['--dsw-alias-border-selected']).toBe(p.label1)
    expect([t['--vesta-info-fill'], t['--vesta-warn-fill'], t['--vesta-danger-fill'], t['--vesta-on-fill']])
      .toEqual([p.infoFill, p.warnFill, p.dangerFill, p.onFill])
    expect([t['--dsw-alias-toast-bg'], t['--dsw-alias-toast-label'], t['--dsw-alias-toast-action'], t['--dsw-alias-tooltip-bg']])
      .toEqual([p.inverse, p.onInverse, p.toastAction, p.inverse])
  })

  it('washes selected text warm and keeps every ink readable on the wash', () => {
    const t = paletteTokens(p)
    expect(t['--vesta-text-selection']).toBe(withAlpha(p.accent, p.textSelectionAlpha))
    // Where text can be selected: the grounds of running text, the bubble and code. (The text keeps its own ink.)
    const grounds = { ...base(p), bubble: solid(p.bubble), code: solid(p.code), codeBanner: solid(p.codeBanner) }
    const failures: string[] = []
    for (const [name, ground] of Object.entries(grounds)) {
      const wash = over(t['--vesta-text-selection']!, ground)
      // The wash shows on its ground…
      if (contrast(wash, ground) < 1.15) failures.push(`wash on ${name}: ${contrast(wash, ground).toFixed(2)}`)
      // …primary text stays at 7:1, secondary at 4.5:1, captions, links and state text at 3:1 while selected.
      const floors = { label1: 7, label2: 4.5, label3: 3, accentText: 3, done: 3, warn: 3, error: 3, info: 3 } as const
      for (const [role, floor] of Object.entries(floors)) {
        const ratio = contrast(ink(role), wash)
        if (ratio < floor) failures.push(`${role} on selected ${name}: ${ratio.toFixed(2)}`)
      }
    }
    expect(failures).toEqual([])
  })

  it('edges what a grey step alone cannot show: code blocks, the OLED sidebar, the composer corner marks', () => {
    const t = paletteTokens(p)
    expect([t['--vesta-code-edge'], t['--vesta-sidebar-edge'], t['--vesta-composer-corner']]).toEqual([p.codeEdge, p.sidebarEdge, p.label4])
    // A code block is a step off the canvas and off a card (a clear one in Light, where it used to vanish; a small
    // one on black, where the hairline does the work), and carries a hairline that shows on both.
    for (const ground of [p.canvas, p.surface]) {
      expect(contrast(solid(p.code), solid(ground)), `code on ${ground}`).toBeGreaterThanOrEqual(p.scheme === 'light' ? 1.1 : 1.05)
      expect(contrast(over(p.codeEdge, solid(ground)), solid(ground)), `code edge on ${ground}`).toBeGreaterThanOrEqual(1.15)
    }
    // The sidebar has an edge exactly where it is the canvas's colour.
    const edge = contrast(over(p.sidebarEdge, solid(p.sidebar)), solid(p.canvas))
    if (p.sidebar === p.canvas) expect(edge).toBeGreaterThanOrEqual(1.3)
    else expect(parse(p.sidebarEdge).alpha).toBe(0)
    // The corner marks are a quiet warm neutral: far from the accent's strength, and 3:1 on the canvas and the composer's card.
    const [r, g, b] = solid(t['--vesta-composer-corner']!)
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(WARM_SPREAD)
  })

  it('tells a hovered row from the selected one, and both from their ground', () => {
    // Rows that can be selected sit on the sidebar (the chat list) and on the canvas.
    for (const [name, colour] of Object.entries({ sidebar: p.sidebar, canvas: p.canvas })) {
      const ground = solid(colour)
      const hover = over(p.hover, ground)
      expect(contrast(hover, ground), `hover on ${name}`).toBeGreaterThanOrEqual(1.05)
      expect(contrast(hover, solid(p.selection)), `hover against selection on ${name}`).toBeGreaterThanOrEqual(1.08)
      expect(contrast(over(p.pressed, ground), hover), `pressed against hover on ${name}`).toBeGreaterThanOrEqual(1.05)
    }
  })

  it('ends the greeting in fire: every stop of the gradient reaches 3:1 as large text, the last one the brightest', () => {
    const gradient = paletteTokens(p)['--vesta-ember-gradient']!
    const stops = [...gradient.matchAll(/#[0-9a-f]{6}/gi)].map(m => m[0])
    expect(stops).toHaveLength(3)
    expect(stops[0]).toBe(p.label1)
    for (const stop of stops) {
      for (const ground of [p.canvas, p.surface]) expect(contrast(solid(stop), solid(ground)), `${stop} on ${ground}`).toBeGreaterThanOrEqual(3)
    }
    if (p.scheme === 'light') {
      expect(stops).toEqual([p.label1, p.accentInk, p.ember1])
      // Amber, not brown: the bright end is lighter than the ink and well clear of the text colour.
      expect(luminance(solid(p.ember1))).toBeGreaterThan(luminance(solid(p.accentInk)))
      expect(contrast(solid(p.ember1), solid(p.label1))).toBeGreaterThanOrEqual(3.5)
    }
  })

  it('keeps selection neutral: no accent in the selected row, the selected segment or DSH\'s selection tokens', () => {
    const t = paletteTokens(p)
    const neutral = [
      t['--vesta-selection'], t['--vesta-selected'],
      t['--dsw-specific-sidebar-nav-item-active'], t['--dsw-specific-sidebar-nav-item-active-accent'], t['--dsw-alias-bg-multi-select'],
    ]
    expect(neutral).toEqual([p.selection, p.selected, p.selection, p.selection, p.selection])
    // A warm neutral (umber or parchment), whatever the accent: red over green over blue, never as strong as an accent.
    for (const colour of [p.selection, p.selected]) {
      const [r, g, b] = solid(colour)
      expect(r >= g && g >= b, colour).toBe(true)
      expect(r - b, colour).toBeLessThanOrEqual(WARM_SPREAD)
    }
    // And the accent still leads the primary button and links.
    expect([t['--dsw-alias-button-primary-fill'], t['--dsw-alias-link']]).toEqual([p.accent, p.accentText])
  })

  it('shows the selected row and the selected segment against what they sit on', () => {
    for (const [name, ground] of Object.entries({ canvas: p.canvas, sidebar: p.sidebar, surface: p.surface })) {
      expect(contrast(solid(p.selection), solid(ground)), `selection on ${name}`).toBeGreaterThanOrEqual(1.08)
    }
    // The selected segment is ringed by the control edge (3:1 on the track, above); in dark schemes it is lighter too.
    if (p.scheme === 'dark') expect(contrast(solid(p.selected), solid(p.fill))).toBeGreaterThanOrEqual(1.25)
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

  it('gives every colour token a value the browser and this test can read', () => {
    for (const [name, value] of Object.entries(paletteTokens(p))) {
      if (/^(#|rgba?\()/.test(value) && !value.includes('gradient')) expect(() => parse(value), name).not.toThrow()
    }
  })
})

describe('the three palettes', () => {
  it('puts dark ink on the amber fill, because white on it fails the 4.5:1 text minimum', () => {
    for (const p of Object.values(PALETTES)) expect(contrast(solid('#ffffff'), solid(p.accent))).toBeLessThan(4.5)
  })

  it('offers blue as Vesta\'s info blue, amber unchanged, and reads anything else as amber', () => {
    expect(withAccent(PALETTES.dark, 'blue').accent).toBe(PALETTES.dark.info)
    expect(withAccent(PALETTES.light, 'blue').accent).toBe(PALETTES.light.infoFill)
    expect(withAccent(PALETTES.oled, 'blue').canvas).toBe('#000000')
    expect(withAccent(PALETTES.dark, 'amber')).toBe(PALETTES.dark)
    expect(paletteTokens(withAccent(PALETTES.light, 'blue'))['--vesta-ember-gradient']).toContain(ACCENTS.blue.light.ember1)
    expect([asAccent('blue'), asAccent('amber'), asAccent('green'), asAccent(undefined)]).toEqual(['blue', 'amber', 'amber', 'amber'])
  })

  it('follows the chosen accent in the ink, the switch and the pilot glow', () => {
    const t = paletteTokens(withAccent(PALETTES.light, 'blue'))
    expect(t['--vesta-accent-ink']).toBe(ACCENTS.blue.light.accentInk)
    expect(t['--vesta-switch-on']).toBe(ACCENTS.blue.light.switchOn)
    expect(t['--vesta-pilot-glow']).toBe(withAlpha(ACCENTS.blue.light.accent, 0.35))
    expect(withAlpha('#f39462', 0.45)).toBe('rgba(243, 148, 98, 0.45)')
  })

  it('keeps the amber\'s character: today\'s fire in both dark palettes, a deeper one in Light, a deeper ink still', () => {
    expect(PALETTES.dark.accent).toBe('#f39462')
    expect(PALETTES.oled.accent).toBe('#f39462')
    expect(PALETTES.dark.accentInk).toBe(PALETTES.dark.accent)
    const l = PALETTES.light
    expect(luminance(solid(l.accent))).toBeLessThan(luminance(solid(PALETTES.dark.accent)))
    expect(luminance(solid(l.accentInk))).toBeLessThan(luminance(solid(l.accent)))
    expect(luminance(solid(l.accentText))).toBeLessThan(luminance(solid(l.accentInk)))
  })

  it('makes OLED true black with warm surfaces, Dark espresso with a deeper sidebar, Light cream paper under warm white cards', () => {
    const warmth = (colour: string): number => solid(colour)[0] - solid(colour)[2]
    const { oled, dark, light } = PALETTES
    expect([oled.canvas, oled.sidebar]).toEqual(['#000000', '#000000'])
    // Dark stays a dark theme (between GitHub's and Claude's dark greys in lightness)…
    expect(luminance(solid(dark.canvas))).toBeGreaterThan(luminance(solid('#0d1117')))
    expect(luminance(solid(dark.canvas))).toBeLessThan(luminance(solid('#22272e')))
    expect(luminance(solid(dark.sidebar))).toBeLessThan(luminance(solid(dark.canvas)))
    // …and the warmth is unmistakable: every ground is clearly brown or cream, not grey with a hint.
    for (const p of [dark, light]) {
      for (const key of ['canvas', 'sidebar', 'surface', 'raised', 'fill', 'selection', 'code'] as const) expect(warmth(p[key]), `${p.id} ${key}`).toBeGreaterThanOrEqual(6)
    }
    for (const key of ['surface', 'raised', 'fill', 'selection'] as const) expect(warmth(oled[key]), `oled ${key}`).toBeGreaterThanOrEqual(8)
    // The surfaces step lighter from the sidebar up.
    for (const p of [dark, oled]) {
      const steps = [p.sidebar, p.canvas, p.surface, p.raised, p.fill, p.selected].map(c => luminance(solid(c)))
      expect(steps, p.id).toEqual([...steps].sort((a, b) => a - b))
    }
    // Text is warm too.
    for (const p of [dark, oled, light]) {
      for (const key of ['label1', 'label2', 'label3', 'label4', 'readingInk'] as const) expect(warmth(p[key]), `${p.id} ${key}`).toBeGreaterThanOrEqual(10)
    }
  })

  it('separates cards from the canvas by the same step in every palette, and Light adds a hairline', () => {
    const step = (p: Palette) => contrast(solid(p.surface), solid(p.canvas))
    expect(Math.abs(step(PALETTES.oled) - step(PALETTES.dark))).toBeLessThan(0.05)
    expect(Math.abs(step(PALETTES.light) - step(PALETTES.dark))).toBeLessThan(0.05)
    expect(step(PALETTES.light)).toBeGreaterThanOrEqual(1.1)
    expect(parse(PALETTES.light.cardEdge).alpha).toBeGreaterThan(0)
    expect(parse(PALETTES.dark.cardEdge).alpha).toBe(0)
    // Light's sidebar and controls are their own steps, not the canvas or the card again.
    const l = PALETTES.light
    expect(new Set([l.canvas, l.sidebar, l.surface, l.control, l.fill, l.selection]).size).toBe(6)
  })

  it('keeps the neutrals warm: red at or above green at or above blue, and far short of an accent', () => {
    for (const p of Object.values(PALETTES)) {
      for (const key of ['sidebar', 'canvas', 'surface', 'raised', 'control', 'fill', 'selected', 'selection', 'bubble', 'code', 'codeBanner', 'label1', 'label2', 'label3', 'label4', 'readingInk', 'controlEdge'] as const) {
        const [r, g, b] = solid(p[key])
        expect(r >= g && g >= b, `${p.id} ${key} ${p[key]}`).toBe(true)
        expect(r - b, `${p.id} ${key} ${p[key]}`).toBeLessThanOrEqual(WARM_SPREAD)
      }
    }
  })
})

describe('the bold tokens', () => {
  const TOOLS: readonly ToolTintId[] = ['search', 'read', 'edit', 'run', 'web', 'think']

  it.each([...amber, ...blue])('$label: the user bubble is the accent washed over the canvas, with primary ink at 7:1', ({ p }) => {
    const t = paletteTokens(p)
    expect(t['--vesta-bubble-user']).toBe(mix(p.accent, p.canvas, p.bubbleUserAlpha))
    expect(t['--vesta-on-bubble-user']).toBe(p.label1)
    const bubble = solid(t['--vesta-bubble-user']!)
    expect(contrast(solid(p.label1), bubble)).toBeGreaterThanOrEqual(7)
    // It reads as a tinted bubble on the canvas and beside a card, and is not the neutral bubble again.
    expect(contrast(bubble, solid(p.canvas))).toBeGreaterThanOrEqual(1.12)
    expect(t['--vesta-bubble-user']).not.toBe(t['--vesta-bubble'])
    // Tinted with the accent: its strongest channel is the accent's.
    const strongest = (rgb: Rgb): number => rgb.indexOf(Math.max(...rgb))
    expect(strongest(bubble)).toBe(strongest(solid(p.accent)))
  })

  it.each(amber)('$label: answer text is softer than label 1 and still 7:1 on the canvas and a card', ({ p }) => {
    const t = paletteTokens(p)
    expect(t['--vesta-reading-ink']).toBe(p.readingInk)
    for (const ground of [p.canvas, p.surface]) {
      expect(contrast(solid(p.readingInk), solid(ground)), ground).toBeGreaterThanOrEqual(7)
      expect(contrast(solid(p.readingInk), solid(ground)), ground).toBeLessThan(contrast(solid(p.label1), solid(ground)))
    }
    // Clearly above secondary text: it is the main thing on the page.
    expect(contrast(solid(p.readingInk), solid(p.canvas))).toBeGreaterThan(contrast(solid(p.label2), solid(p.canvas)))
  })

  it.each(amber)('$label: every tool has a quiet warm circle that shows on the canvas and a card; none is the accent', ({ p }) => {
    const t = paletteTokens(p)
    for (const tool of TOOLS) {
      const tint = t[`--vesta-tool-tint-${tool}`]!
      expect(tint).toBe(p.toolTints[tool])
      const { rgb: [r, g, b], alpha } = parse(tint)
      // Warm (red at or above green, green above blue), a wash, never a solid fill.
      expect(r >= g && g > b, `${tool} ${tint}`).toBe(true)
      expect(alpha, tool).toBeLessThanOrEqual(0.2)
      for (const ground of [p.canvas, p.surface]) {
        expect(contrast(over(tint, solid(ground)), solid(ground)), `${tool} on ${ground}`).toBeGreaterThanOrEqual(1.08)
      }
    }
    // Search, edit and run are told apart by hue; the others are sand.
    const hues = new Set(TOOLS.map(tool => t[`--vesta-tool-tint-${tool}`]))
    expect(hues.size).toBe(TOOLS.length)
  })

  it('sets the reading face to the system serif and adds the 24px corner', () => {
    for (const p of Object.values(PALETTES)) {
      const t = paletteTokens(p)
      expect(t['--vesta-font-reading']).toBe("ui-serif, 'New York', 'Iowan Old Style', Georgia, serif")
      expect(t['--vesta-font-reading']).toBe(FONT_READING)
      expect(t['--vesta-radius-2xl']).toBe('24px')
      expect(t['--vesta-radius-xl']).toBe('22px')
    }
  })

  it('lifts every floating thing with one shadow, warm in Light', () => {
    for (const p of Object.values(PALETTES)) {
      const t = paletteTokens(p)
      expect(t['--vesta-float-lift']).toBe(t['--vesta-shadow-float'])
      if (p.scheme === 'light') {
        for (const name of ['--vesta-shadow-float', '--vesta-shadow-menu', '--vesta-shadow-sheet']) expect((t as Record<string, string>)[name], name).toContain('rgba(60, 40, 20,')
      }
    }
  })

  it('mixes two opaque colours', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080')
    expect(mix('#f39462', '#1c1815', 0)).toBe('#1c1815')
    expect(mix('#f39462', '#1c1815', 1)).toBe('#f39462')
  })
})

describe('the precision tokens', () => {
  const all = Object.values(PALETTES).map(p => ({ p, t: paletteTokens(p) as Record<string, string> }))
  const px = (value: string | undefined): number => Number(/^(\d+)px$/.exec(value ?? '')?.[1] ?? Number.NaN)

  it('sets the type table by hand: size, line height, weight and tracking per role, every line height on the 4px grid', () => {
    const TABLE: Record<string, [number, number, string, string]> = {
      'display': [34, 40, '700', '-0.022em'], 'title-1': [28, 36, '700', '-0.02em'], 'title-2': [22, 28, '600', '-0.012em'],
      'headline': [17, 24, '600', '-0.004em'], 'body': [17, 24, '400', '0em'], 'subhead': [13, 16, '500', '0em'],
      'caption': [12, 16, '400', '0.01em'], 'overline': [11, 16, '600', '0.08em'],
    }
    for (const { t } of all) {
      for (const [role, [size, line, weight, tracking]] of Object.entries(TABLE)) {
        expect([px(t[`--vesta-fs-${role}`]), px(t[`--vesta-lh-${role}`]), t[`--vesta-fw-${role}`], t[`--vesta-tr-${role}`]], role).toEqual([size, line, weight, tracking])
      }
      expect([t['--vesta-fs-body-desktop'], t['--vesta-lh-body-desktop'], t['--vesta-fs-greeting'], t['--vesta-lh-greeting']]).toEqual(['15px', '20px', '48px', '56px'])
      for (const [name, value] of Object.entries(t)) {
        if (name.startsWith('--vesta-lh-') && !value.startsWith('var(')) expect(px(value) % 4, name).toBe(0)
        if (name.startsWith('--vesta-fw-')) expect(['400', '500', '600', '700'], name).toContain(value)
      }
    }
  })

  it('allows four control heights, one column and four durations', () => {
    for (const { t } of all) {
      expect([t['--vesta-h-28'], t['--vesta-h-32'], t['--vesta-h-36'], t['--vesta-h-44'], t['--vesta-target']]).toEqual(['28px', '32px', '36px', '44px', '44px'])
      expect(t['--vesta-column']).toBe('720px')
      expect([t['--vesta-dur-press'], t['--vesta-dur-fast'], t['--vesta-dur-base'], t['--vesta-dur-slow']]).toEqual(['80ms', '120ms', '200ms', '320ms'])
      expect([t['--vesta-dur-80'], t['--vesta-dur-120'], t['--vesta-dur-200'], t['--vesta-dur-320']]).toEqual(['80ms', '120ms', '200ms', '320ms'])
      // The old names still answer.
      expect([t['--vesta-duration-fast'], t['--vesta-duration'], t['--vesta-duration-slow']]).toEqual(['120ms', '200ms', '320ms'])
    }
  })

  it('finishes every raised surface with one hairline edge and a top highlight, inset so layout never shifts', () => {
    for (const { p, t } of all) {
      expect(t['--vesta-hairline']).toBe('var(--vesta-hairline-device, 1px)')
      expect([t['--vesta-edge'], t['--vesta-float-edge']]).toEqual([p.edge, p.edge])
      expect(t['--vesta-highlight']).toBe(p.scheme === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.7)')
      expect(t['--vesta-finish']).toBe(`inset 0 0 0 var(--vesta-hairline-device, 1px) ${p.edge}, inset 0 1px 0 ${p.highlight}`)
      // The edge shows on the surfaces it finishes: a visible line on a card and on a sheet.
      for (const ground of [p.surface, p.raised]) expect(contrast(over(p.edge, solid(ground)), solid(ground)), `${p.id} edge on ${ground}`).toBeGreaterThanOrEqual(1.15)
    }
    const theme = readFileSync(join(import.meta.dirname, '..', 'src', 'styles', 'theme.css'), 'utf8')
    expect(theme).toMatch(/@media \(-webkit-min-device-pixel-ratio: 2\), \(min-resolution: 2dppx\) \{\s*:root \{\s*--vesta-hairline-device: 0\.5px;/)
  })

  it('gives every control the same states: +4% hover, +8% pressed, one press scale, one disabled opacity, one ring', () => {
    for (const { p, t } of all) {
      expect([parse(p.hover).alpha, parse(p.pressed).alpha]).toEqual([0.04, 0.08])
      expect([t['--vesta-hover'], t['--vesta-pressed']]).toEqual([p.hover, p.pressed])
      expect([t['--vesta-press-scale'], t['--vesta-disabled-opacity'], t['--vesta-focus-width'], t['--vesta-focus-offset']]).toEqual(['0.98', '0.4', '2px', '2px'])
    }
  })

  it.each([...amber, ...blue])('$label: a focused text field shows a 1px accent hairline (3:1) and a soft 3px glow at 20%', ({ p }) => {
    expect(paletteTokens(p)['--vesta-field-focus']).toBe(`inset 0 0 0 1px ${p.accentInk}, 0 0 0 3px ${withAlpha(p.accent, 0.2)}`)
  })
})

describe('the corner scale', () => {
  it('gives cards the composer bubble\'s 16px and controls about 30% of their height, in every palette', () => {
    for (const p of Object.values(PALETTES)) {
      const t = paletteTokens(p)
      expect(t['--vesta-radius-card']).toBe('16px')
      expect(t['--vesta-radius-control']).toBe('12px')
      // DSH's card tokens follow the card corner; its control tokens stay small; its dialogs match the theme's sheets.
      expect([t['--dsw-radius-lg'], t['--dsw-radius-xl']]).toEqual(['16px', '16px'])
      expect([t['--dsw-radius-sm'], t['--dsw-radius-md']]).toEqual(['10px', '12px'])
      expect(t['--dsw-radius-panel']).toBe('22px')
    }
  })
})

// ── The sheets follow rule 3: the fill amber is a fill, never an ink ────────────────────────────────────────────────

describe('the fill amber in the stylesheets', () => {
  const SRC = join(import.meta.dirname, '..', 'src')
  const sheets = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sheets(path)
    return entry.name.endsWith('.css') ? [path] : []
  })
  /** Declarations that draw a line, a glyph, a ring or text with the fill colour itself. */
  const INK = /(?<![\w-])(color|border(?:-[a-z-]+)?|outline(?:-color)?|box-shadow|fill|stroke|text-decoration(?:-color)?|caret-color)\s*:[^;{}]*var\(--vesta-accent\)[^;{}]*/g
  const uses = sheets(SRC).flatMap((path) => {
    const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [...css.matchAll(INK)].map(m => `${relative(SRC, path)}: ${m[0].trim()}`)
  })

  it('is never a text colour, a border, an outline or a ring: those use the accent ink (3:1 on Light grounds)', () => {
    expect(uses, uses.join('\n')).toEqual([])
  })

  it('draws the live step, the running dots, the spinner and the selected tabs from the checked tokens', () => {
    const conversation = readFileSync(join(SRC, 'styles', 'conversation.css'), 'utf8')
    const kit = readFileSync(join(SRC, 'client', 'kit', 'Controls.module.css'), 'utf8')
    expect(conversation).toContain('box-shadow: inset 0 0 0 1.5px var(--vesta-accent-ink), inset 0 0 0 calc(var(--vesta-step-dot) / 2) var(--vesta-glow), 0 0 0 4px var(--vesta-glow);')
    expect(conversation).toContain('color-mix(in srgb, var(--vesta-accent-ink) 95%, transparent) 86%')
    // The Capabilities pill carries no accent dot any more: what is off is said in words, in neutral ink.
    expect(conversation.match(/border-radius: 50%;\s*corner-shape: round;\s*background: var\(--vesta-accent-ink\);/g)).toBeNull()
    expect(kit).toContain('border: 2px solid var(--vesta-accent-ink);')
    expect(kit).toContain('border: 1.5px solid var(--vesta-accent-ink);')
    // The selected tab (the header capsule and the right panel's strip) is ringed by the control edge, 3:1 on the track.
    const panel = readFileSync(join(SRC, 'styles', 'side-panel.css'), 'utf8')
    for (const sheet of [conversation, panel]) expect(sheet.match(/\[aria-selected='true'\] \{\s*background(?:-color)?: var\(--vesta-selected\);\s*box-shadow: inset 0 0 0 1px var\(--vesta-control-edge\)[;,]/g)).toHaveLength(1)
    // Code panels carry the raised-surface finish, the code edge where the palette has no finish yet.
    expect(conversation).toMatch(/box-shadow: (0 0 0 1px var\(--vesta-code-edge\)|var\(--vesta-finish, inset 0 0 0 1px var\(--vesta-code-edge\)\));/)
    expect(readFileSync(join(SRC, 'client', 'frame', 'Frame.module.css'), 'utf8')).toMatch(/\.frame:not\(\[data-vesta-phone\]\) \.sidebar::after \{[^}]*width: 1px;\s*background: var\(--vesta-sidebar-edge, transparent\);/)
  })
})
