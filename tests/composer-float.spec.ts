/** The composer floats, as in the new-chat mockups: an edge and a lift in every state. */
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
    expect(tokens['--vesta-float-lift']).toMatch(/^0 \d+px \d+px rgba\(\d+, \d+, \d+, 0\.\d+\)$/)
    // Offset plus blur stays within the 32px under the composer, so the window's edge does not cut the shadow.
    const [, offset, blur] = /^0 (\d+)px (\d+)px/.exec(tokens['--vesta-float-lift'] ?? '') ?? []
    expect(Number(offset) + Number(blur)).toBeLessThanOrEqual(32)
  }
  expect(paletteTokens(PALETTES.light)['--vesta-float-lift']).not.toBe(paletteTokens(PALETTES.dark)['--vesta-float-lift'])
})

it('keeps the card’s lift under every state-dependent edge: the finish at rest, the warning\'s hairline at rest in a mode that asks first, the field focus on the text, one quiet edge while a turn runs', () => {
  // One shadow for every state: the state's edge, then the float shadow. It changes by transition only.
  const shadows = css.match(/\[data-composer-card\][^{]*::before \{[^}]*box-shadow:[^;]*;/g) ?? []
  expect(shadows).toHaveLength(1)
  expect(shadows[0]).toContain('box-shadow: var(--vesta-composer-edge), var(--vesta-shadow-float, 0 0 0 transparent);')
  const edges = css.match(/--vesta-composer-edge: [^;]*;/g) ?? []
  // Rest, an access mode that asks first (amber, or red for a danger mode), the text focused, a running turn, keyboard
  // focus: six edges and no more.
  expect(edges).toHaveLength(6)
  // A mode that asks first, at rest: the same hairline in the warning's colour, the top highlight under it.
  const elevated = edges.splice(1, 1)[0]!
  expect(elevated).toContain('inset 0 0 0 var(--vesta-hairline, 1px) color-mix(in srgb, var(--vesta-warn) 45%, transparent)')
  expect(elevated).toContain('inset 0 1px 0 var(--vesta-highlight,')
  expect(css).toContain("[data-composer-card]:has([data-vesta-chip='access'][data-elevated]) {\n  --vesta-composer-edge:")
  // A danger mode: the same hairline in the danger red.
  const danger = edges.splice(1, 1)[0]!
  expect(danger).toContain('color-mix(in srgb, var(--vesta-error) 45%, transparent)')
  // Rest: the finish of every raised surface (a hairline of one device pixel and the top highlight), drawn inset.
  expect(edges[0]).toContain('var(--vesta-finish, inset 0 0 0 var(--vesta-hairline, 1px) var(--vesta-edge,')
  expect(edges[0]).toContain('inset 0 1px 0 var(--vesta-highlight,')
  // The text focused: the text-field focus the search field uses (a 1px accent hairline and a soft 3px glow).
  expect(edges[1]).toContain('var(--vesta-field-focus, inset 0 0 0 1px var(--vesta-focus), 0 0 0 3px color-mix(in srgb, var(--vesta-accent) 20%, transparent))')
  // A running turn: a soft accent hairline, the same width as the rest edge.
  expect(edges[2]).toContain('inset 0 0 0 1px var(--vesta-accent-soft)')
  // Keyboard focus: the 2px ring, 2px off the card.
  expect(edges[3]).toContain('0 0 0 var(--vesta-focus-offset, 2px) var(--vesta-canvas)')
  expect(edges[3]).toContain('var(--vesta-focus)')
  // No heavy ring on the text's focus: nothing wider than 1px but the glow and the keyboard ring.
  expect(edges.join('\n')).not.toMatch(/1\.5px/)
})

it('draws no corner marks: the amber focus ring says the text has the focus', () => {
  expect(css).not.toContain('[data-vesta-composer-corners]')
  expect(css).not.toContain('@keyframes vesta-composer-corners')
})

it('does not move the card on focus: no scale, the edge alone changes', () => {
  expect(css).not.toContain('--vesta-composer-focus-scale')
})

it('puts the card and the statistics on the one column: DSH\'s content width, else --vesta-column', () => {
  expect(css).toMatch(/\[data-composer-card\] \{\s*container-type: inline-size;[^}]*max-width: var\(--dsh-chat-content-width, var\(--vesta-column, 720px\)\);/)
  expect(css).toMatch(/\[data-composer-dock\]\[data-composer-dock\]\[data-composer-dock\]\[data-composer-dock\] \{[^}]*max-width: var\(--dsh-chat-content-width, var\(--vesta-column, 720px\)\);/)
})

it('makes the new chat\'s workspace and mode controls the same pill as the foot\'s, on the column\'s left edge', () => {
  const row = "[data-composer-seat] div:has(> [data-slot='conversation.hero.workspace'])"
  const at = css.indexOf(`${row} :is(button[aria-haspopup='menu']:has(> svg[data-icon^='dsw-icon-folder']), [data-slot='conversation.hero.agentPreset'] button[aria-haspopup='menu']) {`)
  expect(at).toBeGreaterThan(-1)
  const rule = css.slice(at, css.indexOf('\n}\n', at))
  for (const declaration of ['height: var(--vesta-composer-pill);', 'gap: var(--vesta-space-8);', 'border-radius: var(--vesta-composer-control-radius);', 'font-size: var(--vesta-fs-subhead);', 'line-height: var(--vesta-lh-subhead);', 'background-color: var(--vesta-fill);']) expect(rule).toContain(declaration)
  // The row is the column: the card's width, centred, no inset of its own.
  expect(css).toMatch(/div:has\(> \[data-slot='conversation\.hero\.workspace'\]\) \{[^}]*max-width: min\(var\(--dsh-chat-content-width, var\(--vesta-column, 720px\)\), [^;]*;\s*gap: var\(--vesta-space-8\);\s*margin-inline: auto;\s*padding-inline: 0;/)
})

it('keeps the browser\'s own focus outline off the card itself (DSH focuses it after a refusal; WebKit drew a blue ring)', () => {
  expect(css).toMatch(/\[data-composer-card\]:focus \{\s*outline: none;\s*\}/)
})
