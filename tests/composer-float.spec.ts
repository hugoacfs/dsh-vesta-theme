/** The composer floats: an edge and a lift in every state. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { PALETTES, paletteTokens } from '../src/client/theme/palettes.ts'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')

it('gives every palette a float edge and lift, softer in Light', () => {
  for (const p of Object.values(PALETTES)) {
    const tokens = paletteTokens(p)
    expect(tokens['--vesta-float-edge']).toMatch(/^rgba\(/)
    expect(tokens['--vesta-float-lift']).toMatch(/^0 \d+px \d+px rgba\(0, 0, 0, 0\.\d+\)$/)
    // Offset plus blur stays within the 32px under the composer, so the window's edge does not cut the shadow.
    const [, offset, blur] = /^0 (\d+)px (\d+)px/.exec(tokens['--vesta-float-lift'] ?? '') ?? []
    expect(Number(offset) + Number(blur)).toBeLessThanOrEqual(32)
  }
  expect(paletteTokens(PALETTES.light)['--vesta-float-lift']).not.toBe(paletteTokens(PALETTES.dark)['--vesta-float-lift'])
})

it('keeps the bubble’s lift and state-dependent outline under the corner marks', () => {
  expect(css).toMatch(/\[data-vesta-composer-corners\] \{[^}]*inset: var\(--vesta-composer-band\) 0 0;[^}]*pointer-events: none;/)
  const rules = css.match(/\[data-composer-card\][^{]*::before \{[^}]*box-shadow:[^;]*;/g) ?? []
  for (const color of ['float-edge', 'separator', 'accent', 'accent-soft']) {
    expect(rules.some(rule => rule.includes(`var(--vesta-${color},`) || rule.includes(`var(--vesta-${color})`))).toBe(true)
  }
  for (const rule of rules) expect(rule).toContain('var(--vesta-float-lift')
})

it('scales the bubble surface and its marks together on editor focus and animates only with motion enabled', () => {
  expect(css).toContain("[data-composer-card]:has([data-composer-input][contenteditable='true']:focus:not([aria-disabled='true'])) {\n  --vesta-composer-focus-scale: 1.02;")
  expect(css).toMatch(/\[data-composer-card\]::before,\s*\[data-vesta-composer-corners\] \{\s*scale: var\(--vesta-composer-focus-scale, 1\);/)
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\[data-composer-card\] \{\s*transition: --vesta-composer-focus-scale /)
})

it('offsets all four marks beyond the focused draft outline', () => {
  expect(css).toContain('--vesta-corner-inset: -6px;')
  for (const vertical of ['top', 'bottom']) {
    for (const horizontal of ['left', 'right']) {
      const rule = css.split(`[data-corner='${vertical}-${horizontal}'] {`)[1]?.split('}')[0]
      expect(rule).toContain(`${vertical}: var(--vesta-corner-inset)`)
      expect(rule).toContain(`${horizontal}: var(--vesta-corner-inset)`)
    }
  }
})
