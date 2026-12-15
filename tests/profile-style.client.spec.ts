// @vitest-environment jsdom
/**
 * The working profile's control (the vesta-profiles plugin) in the theme's look: a quiet mark and name on the composer's foot, a small popover at the pill on
 * a wide screen, rows in the model picker's family and a calm proposal. The markup mirrors the plugin's
 * (ui-vesta-profiles) inside DSH's Modal.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { restyledSheetOf } from '../src/client/sheets/drag.ts'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/styles/profile.css')

beforeAll(() => {
  // The order the theme loads them in (conversation/index.ts).
  for (const css of [read('src/styles/conversation.css'), read('src/styles/menus.css'), sheet]) {
    const style = document.createElement('style')
    style.textContent = css
    document.head.append(style)
  }
})
afterEach(() => { document.body.replaceChildren() })

/** One declaration block of the sheet, found by the start of its selector. */
function block(selector: string, from = 0): string {
  const at = sheet.indexOf(selector, from)
  if (at < 0) throw new Error(`no rule starts with: ${selector}`)
  return sheet.slice(at, sheet.indexOf('}', at))
}

const mark = (id: string, attrs = '') => `<span data-profile-mark="" data-profile="${id}"${attrs} id="mark-${id}"><span><svg id="glyph-${id}"></svg></span></span>`
const pill = (attrs = '') => `<div data-composer-card=""><div data-slot="conversation.input.right"><span><button type="button" id="pill" data-composer-control="true" data-working-profile="true" data-profile="everyday"${attrs} aria-haspopup="dialog" aria-expanded="false">${mark('everyday')}<span>Everyday</span></button></span></div></div>`
const option = (id: string, attrs = '', tag = '') => `<button type="button" role="radio" id="row-${id}" data-profile-option="" data-profile="${id}"${attrs}><span data-profile-rail="" id="rail-${id}"><span data-profile-node="" id="node-${id}"></span></span><span data-profile-text="" id="text-${id}"><span><span data-profile-name="" id="name-${id}">${id}</span>${mark(id)}${tag === '' ? '' : `<span data-profile-tag="" id="tag-${id}">${tag}</span>`}</span><span data-profile-detail="" id="detail-${id}">One line of purpose.</span></span></button>`
const dialog = (body: string, footer = '') => `<div role="presentation" id="layer"><div aria-hidden="true"></div><div role="dialog" aria-modal="true" id="dialog"><div><div id="header"><h2 id="title">Working profile</h2><button aria-label="Close" id="close"></button></div><div id="body">${body}</div></div>${footer}</div></div>`
const picker = dialog(`<div data-profile-picker="choices" id="picker"><div role="radiogroup" id="group">${option('auto', ' aria-checked="true"')}${option('everyday', ' aria-checked="false" data-in-use=""', 'In use')}${option('research', ' aria-checked="false"')}${option('learning', ' aria-checked="false"')}</div><div aria-live="polite" id="notes"></div></div>`)
const proposal = dialog(`<div data-profile-picker="proposal"><div data-profile-proposal="" id="proposal"><div data-profile-proposal-head=""><span>${mark('everyday')}<span data-profile-route-line=""></span>${mark('research', ' data-active=""')}</span><div><p data-profile-name="" id="question">Switch to Research?</p><p data-profile-detail="" id="stays">Everyday stays until you accept.</p></div></div><dl id="reasons"><dt id="dt">Why change approach</dt><dd>Because.</dd></dl></div><div aria-live="polite"></div></div>`,
  '<div id="footer"><div data-profile-answers="" id="answers"><button class="x_outline" id="keep">Keep Everyday</button><button class="x_primary" id="use">Use Research</button></div></div>')

describe('the pill on the composer\'s foot', () => {
  it('is the foot\'s pill, whole, as its neighbours: the fill, the finish and the second ink', () => {
    document.body.innerHTML = pill()
    const style = getComputedStyle(document.getElementById('pill')!)
    expect(style.color).toBe('var(--vesta-label-2)')
    expect(style.height).toBe('var(--vesta-composer-control)')
    expect(style.fontSize).toBe('var(--vesta-fs-subhead)')
    expect(style.gap).toBe('var(--vesta-space-8)')
    // conversation.css draws it with the access, Capabilities and model pills, in one rule.
    const shared = read('src/styles/conversation.css')
    const at = shared.indexOf("[data-composer-card] :is([data-vesta-chip], [data-working-profile], [data-slot='conversation.input.permission'] button, [data-slot='conversation.input.model'] button) {\n  display: inline-flex;")
    expect(at).toBeGreaterThan(0)
    const rule = shared.slice(at, shared.indexOf('}', at))
    for (const declaration of ['background-color: var(--vesta-fill);', 'var(--vesta-finish', 'color: var(--vesta-label-2);', 'padding: 0 var(--vesta-space-12);']) expect(rule).toContain(declaration)
  })

  it('is not restyled by the profile\'s sheet: no fill, edge, ink or padding of its own, in any state', () => {
    const own = [...sheet.matchAll(/\[data-composer-card\] button\[data-composer-control\]\[data-working-profile\][^{]*\{([^}]*)\}/g)].map(m => m[1]!.trim())
    // One rule, one property: the surface the suggestion's dot is cut out of (the pill's fill).
    expect(own).toEqual(['--profile-ground: var(--vesta-fill);'])
    for (const state of [' data-pinned=""', ' data-suggested="research"']) {
      document.body.innerHTML = pill(state)
      expect(getComputedStyle(document.getElementById('pill')!).color).toBe('var(--vesta-label-2)')
    }
  })
})

describe('the mark', () => {
  it('draws its ring one hairline wide and leaves its size to the plugin (16 in the pill, where the other pills\' icons stand; 24 in a row)', () => {
    document.body.innerHTML = pill()
    const style = getComputedStyle(document.getElementById('mark-everyday')!)
    expect(style.getPropertyValue('--profile-ring-width')).toBe('var(--vesta-hairline)')
    expect(style.getPropertyValue('--profile-mark')).toBe('')
    expect(style.getPropertyValue('--profile-glyph')).toBe('')
  })

  it('draws every profile the same way, in the stone ink, with no per-profile tint', () => {
    document.body.innerHTML = mark('research') + mark('learning', ' data-active=""')
    const rest = getComputedStyle(document.getElementById('mark-research')!)
    expect(rest.getPropertyValue('--profile-ring').replace(/,\s*/g, ', ')).toBe('color-mix(in srgb, var(--vesta-label-2) 40%, transparent)')
    expect(rest.getPropertyValue('--profile-ink')).toBe('')
    const active = getComputedStyle(document.getElementById('mark-learning')!)
    expect(active.getPropertyValue('--profile-ring')).toBe('var(--vesta-label-2)')
    expect(active.getPropertyValue('--profile-ink')).toBe('var(--vesta-label-1)')
    expect(active.getPropertyValue('--profile-wash')).toBe('var(--vesta-fill)')
    expect(sheet).not.toMatch(/data-profile='(research|learning)'\]\s*\{/)
    expect(sheet).not.toContain('--profile-tint')
    expect(block('[data-profile-mark][data-profile] {')).not.toContain('accent')
  })

  it('crossfades a change on the theme\'s base duration and curve, and not at all under reduced motion', () => {
    const fade = block('[data-profile-mark][data-profile] > span {')
    expect(fade).toContain('animation-duration: var(--vesta-dur-base);')
    expect(fade).toContain('animation-timing-function: var(--vesta-ease-standard);')
    const reduced = sheet.slice(sheet.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\[data-profile-mark\]\[data-profile\] \{\s*transition: none;/)
  })

  it('shows a waiting suggestion as the theme\'s dot, cut out of the surface under it', () => {
    const dot = block('[data-profile-mark][data-profile] > [data-profile-pending] {')
    expect(dot).toContain('--profile-pending: var(--vesta-accent-ink);')
    expect(dot).toContain('box-shadow: 0 0 0 var(--vesta-space-2) var(--profile-ground, var(--vesta-raised));')
  })
})

it('is its symbol alone on a narrow card, as its neighbours are, not a name cut to three letters', () => {
  const narrow = read('src/styles/conversation.css')
  expect(narrow).toMatch(/button\[data-composer-control\]\[data-working-profile\] > :not\(\[data-profile-mark\]\) \{\s*display: none;/)
})

describe('the picker', () => {
  it('is still one of the theme\'s sheets: on the phone it is the bottom sheet and drags closed', () => {
    document.body.innerHTML = picker
    expect(restyledSheetOf(document.getElementById('detail-auto'))).toBe(document.getElementById('dialog'))
    document.body.innerHTML = proposal
    expect(restyledSheetOf(document.getElementById('question'))).toBe(document.getElementById('dialog'))
  })

  it('opens at the pill on a wide screen as the kit\'s popover: no dim, 320 wide, the menu\'s corner, ground and shadow', () => {
    const at = sheet.indexOf('@media (min-width: 768px)')
    const wide = sheet.slice(at, sheet.indexOf('\n}\n', at))
    expect(wide).toMatch(/\[role='presentation'\]\[data-vesta-anchored\] > \[aria-hidden='true'\]::after \{\s*background: transparent;/)
    const frame = wide.slice(wide.indexOf("[role='presentation'][data-vesta-anchored]:has("))
    for (const declaration of [
      'position: fixed;', 'top: var(--vesta-popover-top, var(--vesta-space-48));', 'left: var(--vesta-popover-left, var(--vesta-space-48));',
      'width: min(320px, calc(100vw - var(--vesta-space-16)));', 'border-radius: var(--vesta-radius-menu);', 'background: var(--vesta-raised);',
      'box-shadow: var(--vesta-finish), var(--vesta-shadow-menu);', 'transform-origin: var(--vesta-popover-origin, top left);',
      'animation: vesta-menu-pop var(--vesta-dur-base) var(--vesta-ease-standard) both;',
    ]) expect(frame.slice(0, frame.indexOf('}'))).toContain(declaration)
    // No title bar: the title is an overline, and DSH's Close is not drawn (Escape or a press outside closes).
    expect(wide).toMatch(/h2 \{[^}]*font-size: var\(--vesta-fs-overline\);[^}]*text-transform: uppercase;/)
    expect(wide).toMatch(/h2 \+ button\[aria-label\] \{\s*display: none;/)
  })

  it('does not animate the popover under reduced motion (its rule outweighs the sheets\' own)', () => {
    expect(sheet).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\[role='presentation'\]\[data-vesta-anchored\]:has\([^{]*\{\s*animation: none;/)
  })

  // The profile menu and the access menu are one design.
  it('draws the choices as the access ladder: the same paddings, row, rail, node, type and phone measures', () => {
    const ladder = read('src/client/composer/AccessPanel.module.css')
    const ours = (selector: string) => block(selector).replace(/\s+/g, ' ')
    const group = "[role='presentation'] > [role='dialog']:not([data-shortcut-modal]) [data-profile-picker] > [role='radiogroup']:has(> [role='radio']) {"
    const row = "[role='presentation'] > [role='dialog']:not([data-shortcut-modal]) [role='radiogroup'] > [role='radio'][data-profile-option]"
    for (const declaration of ['padding: 0 var(--vesta-space-4) var(--vesta-space-4);', '--rung-pad-block: var(--vesta-space-8);', '--rung-pad-inline: var(--vesta-space-8);', '--rung-name-lh: var(--vesta-lh-body-desktop);', '--node: var(--vesta-space-8);']) {
      expect(ladder).toContain(declaration)
      expect(ours(group)).toContain(declaration)
    }
    for (const declaration of ['min-height: var(--vesta-h-36);', 'padding: var(--rung-pad-block) var(--rung-pad-inline);', 'border-radius: var(--vesta-radius-md);', 'column-gap: var(--vesta-space-8);']) {
      expect(ladder).toContain(declaration)
      expect(ours(row + ' {')).toContain(declaration)
    }
    const phone = sheet.slice(sheet.indexOf("/* The phone's sheet: the ladder's measures"))
    for (const declaration of ['--rung-pad-block: var(--vesta-space-12);', '--rung-pad-inline: var(--vesta-space-12);', '--rung-name-lh: var(--vesta-lh-body);', 'padding: var(--vesta-space-4) var(--vesta-space-12) var(--vesta-space-8);', 'min-height: var(--vesta-h-44);']) {
      expect(ladder).toContain(declaration)
      expect(phone).toContain(declaration)
    }
    document.body.innerHTML = picker
    expect(getComputedStyle(document.getElementById('row-research')!).display).toBe('grid')
    expect(getComputedStyle(document.getElementById('node-research')!).boxShadow).toBe('inset 0 0 0 var(--vesta-space-2) var(--vesta-label-3)')
    expect(getComputedStyle(document.getElementById('node-auto')!).boxShadow).toBe('none')
  })

  it('sets a row by the type table: the name is body, the purpose and the tag captions in the third ink', () => {
    document.body.innerHTML = picker
    const name = getComputedStyle(document.getElementById('name-research')!)
    expect([name.fontSize, name.lineHeight, name.fontWeight, name.color]).toEqual(['var(--vesta-fs-body-desktop)', 'var(--rung-name-lh)', 'var(--vesta-fw-body)', 'var(--vesta-label-1)'])
    for (const id of ['detail-research', 'tag-everyday']) {
      const caption = getComputedStyle(document.getElementById(id)!)
      expect([caption.fontSize, caption.lineHeight, caption.color]).toEqual(['var(--vesta-fs-caption)', 'var(--vesta-lh-caption)', 'var(--vesta-label-3)'])
    }
    expect(getComputedStyle(document.getElementById('name-auto')!).fontWeight).toBe('var(--vesta-fw-semibold)')
  })

  it('draws no strip under the rows while there is nothing to note', () => {
    const notes = block("[role='presentation'] > [role='dialog']:not([data-shortcut-modal]) [data-profile-picker] > [role='radiogroup'] ~ [aria-live] {")
    for (const declaration of ['padding: 0 var(--vesta-space-12);', 'background: transparent;', 'margin: 0;']) expect(notes).toContain(declaration)
  })

  it('shows a keyboard focus ring inside the row, on its corner', () => {
    const focus = block("[role='presentation'] > [role='dialog']:not([data-shortcut-modal]) [role='radiogroup'] > [role='radio'][data-profile-option]:focus-visible {")
    expect(focus).toContain('outline: var(--vesta-focus-width) solid var(--vesta-focus);')
    expect(focus).toContain('outline-offset: calc(-1 * var(--vesta-focus-width));')
  })
})

describe('the proposal', () => {
  it('is a calm card: plain reasons under a hairline, not a card inside the card', () => {
    document.body.innerHTML = proposal
    expect(getComputedStyle(document.getElementById('reasons')!).borderRadius).toBe('0px')
    const reasons = block("[role='presentation'] > [role='dialog']:not([data-shortcut-modal]) [data-profile-proposal] > dl {")
    for (const declaration of ['background: transparent;', 'box-shadow: inset 0 var(--vesta-hairline) 0 var(--vesta-separator);']) expect(reasons).toContain(declaration)
    expect(getComputedStyle(document.getElementById('question')!).fontWeight).toBe('var(--vesta-fw-semibold)')
    expect(getComputedStyle(document.getElementById('stays')!).color).toBe('var(--vesta-label-3)')
  })

  it('answers with two equal buttons side by side, 32 under a mouse and 44 on touch, never the large stacked pair', () => {
    document.body.innerHTML = proposal
    const answers = getComputedStyle(document.getElementById('answers')!)
    expect(answers.flexDirection).toBe('row')
    const keep = getComputedStyle(document.getElementById('keep')!)
    expect([keep.minHeight, keep.fontSize, keep.width]).toEqual(['var(--vesta-h-32)', 'var(--vesta-fs-subhead)', 'auto'])
    expect(sheet).toMatch(/div\[data-profile-answers\] button \{\s*flex: 1 1 0;/)
    expect(sheet).toMatch(/@media \(pointer: coarse\) \{\s*\[role='presentation'\][^{]*div\[data-profile-answers\] button \{\s*min-height: var\(--vesta-h-44\);/)
  })
})
