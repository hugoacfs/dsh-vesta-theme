// @vitest-environment jsdom
/**
 * Vesta's Capabilities in the theme's look. The pill and its panel are the theme's own control (composer/
 * Capabilities.tsx, tests/capabilities.client.spec.tsx); this spec holds the stylesheets to that: nothing is left that
 * styles the plugin's own panel through its markup, the pill has its two voices, and the conversation's record is a
 * quiet centred run.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { restyledSheetOf } from '../src/client/sheets/drag.ts'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const bare = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, '')

beforeAll(() => {
  for (const sheet of ['src/styles/menus.css', 'src/styles/conversation.css']) {
    const style = document.createElement('style')
    style.textContent = read(sheet)
    document.head.append(style)
  }
})
afterEach(() => { document.body.replaceChildren() })

it('no longer styles the plugin\'s panel through its markup: only the shared sheet frame still knows it', () => {
  const menus = bare('src/styles/menus.css')
  // Every mention left is the picker frame's content list, which the plugin's own panel still gets if it ever shows.
  const mentions = menus.match(/[^\n]*data-vesta-capabilities[^\n]*/g) ?? []
  expect(mentions.length).toBeGreaterThan(0)
  for (const line of mentions) expect(line).toContain(":is([role='radiogroup'] > [role='radio'], dl, [data-vesta-capabilities])")
  expect(menus).not.toMatch(/data-capability\b|data-locked/)
  // …and that frame still drags closed on the phone.
  document.body.innerHTML = '<div role="presentation"><div role="dialog" aria-modal="true" id="dialog"><div><div data-vesta-capabilities=""><h3 id="always">Always on</h3></div></div></div></div>'
  expect(restyledSheetOf(document.getElementById('always'))).toBe(document.getElementById('dialog'))
})

it('leaves the pill to its own sheet: no label written by a pseudo-element, no accent count, no dot', () => {
  const conversation = bare('src/styles/conversation.css')
  expect(conversation).not.toContain("data-vesta-chip='capabilities'")
  expect(conversation).not.toContain('data-restricted')
  expect(conversation).not.toContain("content: 'Capabilities'")
})

it('wears the foot\'s pill at the defaults too, and steps its words up to the primary ink once something differs', () => {
  const css = bare('src/client/composer/Capabilities.module.css')
  // A pill without its fill stands out from its neighbours. Nothing here takes the fill,
  // the finish or the label-2 ink away from the pill at its default: no rule repaints it at all.
  expect(css).not.toMatch(/\.chip\[data-default\][^{]*\{[^}]*(background|box-shadow|color)\s*:/)
  expect(css).not.toMatch(/\.chip[^{]*\{[^}]*background(-color)?\s*:\s*transparent/)
  const changed = /\.chip\[data-changed\],\s*:global\(\[data-composer-card\]\) \.chip\[data-changed\] \{([^}]*)\}/.exec(css)?.[1] ?? ''
  expect(changed).toContain('color: var(--vesta-label-1);')
  // It keeps the foot's fill and finish, and is never in the warning's colours.
  expect(changed).not.toMatch(/background|box-shadow|warn/)
  // The base it shares with the access and model pills: the fill and label-2.
  const chips = bare('src/client/composer/Chips.module.css')
  const base = /\.chip \{([^}]*)\}/.exec(chips)?.[1] ?? ''
  expect(base).toContain('background-color: var(--vesta-fill);')
  expect(base).toContain('color: var(--vesta-label-2);')
})

it('keeps the icon alone on a narrow card at the defaults, and the shortest words when something differs', () => {
  // jsdom has no container queries: the rule is read from the stylesheet.
  const css = bare('src/client/composer/Capabilities.module.css')
  const at = css.indexOf('@container (max-width: 560px) {')
  expect(at).toBeGreaterThan(-1)
  const block = css.slice(at, css.indexOf('\n}\n', at))
  expect(block).toMatch(/\.chip\[data-default\] \{\s*width: var\(--vesta-composer-control, var\(--vesta-h-32\)\);\s*justify-content: center;\s*padding: 0;/)
  expect(block).toMatch(/\.chip\[data-default\] \.chipLabel \{\s*display: none;/)
  // One group's name gives way to the count; the words of a changed pill are never hidden.
  expect(block).toMatch(/\.chipLabel:has\(\+ \.chipShort\) \{\s*display: none;/)
  expect(block).toMatch(/\.chipShort \{\s*display: inline;/)
  expect(block).not.toMatch(/\.chip\[data-changed\][^{]*\{[^}]*display: none/)
  // On a phone's card the words become a count on the glyph (tests/capabilities.client.spec.tsx): still said, never dropped.
  expect(css).toMatch(/@container \(max-width: 440px\) \{[\s\S]*\.chipBadge \{[^}]*display: block;/)
})

it('closes capability changes that follow one another into one run', () => {
  const row = (inner: string, id: string) => `<div data-chat-flow-kind="command" id="${id}"><div><div data-vesta-capabilities-change="" id="${id}-line">${inner}</div></div></div>`
  document.body.innerHTML = row('Home turned off', 'a') + row('Browser turned off', 'b') + row('Home turned on', 'c') + '<div data-chat-flow-kind="command" id="other"></div>'
  // jsdom does not expand the rows' `padding-block` into its sides, so a side reads '0px' only where a run's rule set it.
  const closed = (id: string) => { const style = getComputedStyle(document.getElementById(id)!); return [style.paddingTop === '0px', style.paddingBottom === '0px'] }
  // The first keeps the run's space above, the last its space below; inside, the rows give theirs up.
  expect(closed('a')).toEqual([false, true])
  expect(closed('b')).toEqual([true, true])
  expect(closed('c')).toEqual([true, false])
  expect(closed('b-line')[0]).toBe(true)
  expect(closed('a-line')[0]).toBe(false)
  // A lone change, and any other command row, keep their own spacing.
  document.body.innerHTML = row('Home turned off', 'a') + '<div data-chat-flow-kind="command" id="other"></div>'
  expect(closed('a')).toEqual([false, false])
  expect(closed('other')).toEqual([false, false])
})

it('draws the history line as a quiet note in the chat\'s column, its icon on the first line (a listing is many lines)', () => {
  document.body.innerHTML = '<div role="note" data-vesta-capabilities-line="" id="line"><svg></svg><span>Capabilities in this conversation:\n- Home: off</span></div>'
  const line = getComputedStyle(document.getElementById('line')!)
  expect([line.justifyContent, line.alignItems, line.color]).toEqual(['flex-start', 'flex-start', 'var(--vesta-label-3)'])
})

it('gives styled command results breathing room without changing other flow rows', () => {
  document.body.innerHTML = '<div data-chat-flow-kind="command" id="styled"><details data-vesta-capabilities-snapshot></details></div><div data-chat-flow-kind="command" id="plain"></div>'
  // On the 4px grid (it was 5px).
  expect(getComputedStyle(document.getElementById('styled')!).paddingBlock).toBe('var(--vesta-space-4)')
  expect(getComputedStyle(document.getElementById('plain')!).paddingBlock).not.toBe('var(--vesta-space-4)')
})

it('sets the Capabilities record on the type scale, quieter than her answers', () => {
  const module = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/conversation/CommandHistory.module.css'), 'utf8')
  const card = module.slice(module.indexOf('.card {'), module.indexOf('}', module.indexOf('.card {')))
  expect(card).toContain('font-size: var(--vesta-fs-callout);')
  expect(card).toContain('border-radius: var(--vesta-radius-md);')
  expect(module).toMatch(/\.summary strong \{ font-weight: 600; \}/)
  expect(module).not.toContain('--vesta-radius-row')
  expect(module).not.toContain('--dsh-content-font-size')
})
