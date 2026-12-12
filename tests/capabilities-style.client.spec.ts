// @vitest-environment jsdom
/**
 * Vesta's Capabilities (the vesta-capabilities plugin's composer button, panel and history line) in the theme's look: the panel is one of the theme's picker sheets (and drags closed on the phone), its groups
 * one grouped list with squared tiles, a larger accent switch and a lock on locked rows; the button is a band pill with
 * "N off" and a dot; the history line is a quiet centred note. The markup mirrors the plugin's (ui-vesta-capabilities)
 * inside DSH's Modal.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { restyledSheetOf } from '../src/client/sheets/drag.ts'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')

beforeAll(() => {
  for (const sheet of ['src/styles/menus.css', 'src/styles/conversation.css']) {
    const style = document.createElement('style')
    style.textContent = read(sheet)
    document.head.append(style)
  }
})
afterEach(() => { document.body.replaceChildren() })

const switchRow = (id: string, extra = '') =>
  `<div data-capability="${id}"${extra}><span id="tile-${id}"><svg></svg></span><span><span id="name-${id}">Home</span><span id="line-${id}">Lights</span></span><button role="switch" aria-checked="true" id="switch-${id}"><span id="thumb-${id}"></span></button></div>`
const panel = `<div role="presentation"><div role="dialog" aria-modal="true" id="dialog"><div><div><h2>Capabilities</h2><button aria-label="Close"></button></div><p>For this chat.</p><div>
  <div data-vesta-capabilities="" id="panel"><div id="list">${switchRow('home')}${switchRow('web', ' data-off=""')}</div><h3 id="always">Always on</h3><div data-locked=""><div data-capability="read" id="locked"><span></span><span><span>Read files</span><span>Always on</span></span></div></div><div aria-live="polite"></div></div>
</div></div><div><div><button class="x" id="reset">Reset to defaults</button></div></div></div></div>`

it('treats the Capabilities panel as one of the theme\'s sheets, which drag closed on the phone', () => {
  document.body.innerHTML = panel
  expect(restyledSheetOf(document.getElementById('always'))).toBe(document.getElementById('dialog'))
  expect(read('src/styles/menus.css')).toContain(":is([role='radiogroup'] > [role='radio'], dl, [data-vesta-capabilities])")
})

it('draws the groups as one grouped list: squared tiles, quiet lines, a larger accent switch, a lock on locked rows', () => {
  document.body.innerHTML = panel
  const list = getComputedStyle(document.getElementById('list')!)
  expect(list.borderRadius).toBe('var(--vesta-radius-card)')
  expect(getComputedStyle(document.getElementById('tile-home')!).borderRadius).toBe('30%')
  expect(getComputedStyle(document.getElementById('line-home')!).color).toBe('var(--vesta-label-3)')
  expect(getComputedStyle(document.getElementById('name-web')!).color).toBe('var(--vesta-label-2)')
  const sw = getComputedStyle(document.getElementById('switch-home')!)
  expect([sw.width, sw.height]).toEqual(['44px', '26px'])
  // jsdom resolves a background from a variable to transparent: the colours are read from the stylesheet.
  const menus = read('src/styles/menus.css')
  expect(menus).toMatch(/\[data-vesta-capabilities\] > div:not\(\[aria-live\]\) \{[^}]*background: var\(--vesta-surface\);/)
  expect(menus).toMatch(/\[role='switch'\]\[aria-checked='true'\] \{\s*background: var\(--vesta-accent\);/)
  expect(getComputedStyle(document.getElementById('thumb-home')!).transform).toBe('translateX(18px)')
  expect(getComputedStyle(document.getElementById('always')!).textTransform).toBe('uppercase')
  expect(read('src/styles/menus.css')).toMatch(/\[data-locked\] \[data-capability\]::after \{[^}]*mask: url\(/)
})

it('makes "Reset to defaults" a quiet accent action, not the sheet\'s full-width outlined button', () => {
  const menus = read('src/styles/menus.css')
  const at = menus.indexOf(":has(div[data-vesta-capabilities]) > div:not(:first-child) button[class] {")
  const block = menus.slice(at, menus.indexOf('}', at))
  for (const declaration of ['width: auto;', 'border: 0;', 'box-shadow: none;', 'background: transparent;', 'color: var(--vesta-accent-text);']) expect(block).toContain(declaration)
})

it('shows a change made while she replies in the accent', () => {
  document.body.innerHTML = panel.replace('<span id="line-home">', '<span id="line-home" data-pending="">')
  expect(getComputedStyle(document.getElementById('line-home')!).color).toBe('var(--vesta-accent-text)')
})

it('labels the button like its neighbours: "Capabilities" all on, "N off" in the accent and a dot when groups are off', () => {
  const chip = (restricted: boolean) => `<div data-composer-card=""><button data-vesta-chip="capabilities" data-composer-control="" id="chip"${restricted ? ' data-restricted=""' : ''}><svg></svg>${restricted ? '<span id="count">2 off</span><span aria-hidden="true" id="dot"></span>' : ''}</button></div>`
  document.body.innerHTML = chip(false)
  // jsdom does not compute pseudo-elements: the label is read from the stylesheet.
  expect(read('src/styles/conversation.css')).toMatch(/button\[data-vesta-chip='capabilities'\]:not\(\[data-restricted\]\)::after \{\s*content: 'Capabilities';/)
  document.body.innerHTML = chip(true)
  expect(getComputedStyle(document.getElementById('count')!).color).toBe('var(--vesta-accent-text)')
  const dot = getComputedStyle(document.getElementById('dot')!)
  expect([dot.position, dot.width]).toEqual(['absolute', '8px'])
})

it('keeps only the icon (and the dot) below 560px of composer width, as the model\'s label does', () => {
  // jsdom has no container queries: the rule is read from the stylesheet.
  const css = read('src/styles/conversation.css')
  const at = css.indexOf("@container (max-width: 560px) {\n  [data-composer-card] button[data-vesta-chip='capabilities']")
  expect(at).toBeGreaterThan(-1)
  const block = css.slice(at, css.indexOf('\n}\n', at))
  expect(block).toMatch(/width: var\(--vesta-composer-control\);/)
  expect(block).toMatch(/:not\(\[data-restricted\]\)::after \{\s*content: none;/)
  expect(block).toMatch(/\[data-restricted\] > span:not\(\[aria-hidden\]\) \{\s*display: none;/)
})

it('draws the history line as a quiet note in the chat\'s column, its icon on the first line (a listing is many lines)', () => {
  document.body.innerHTML = '<div role="note" data-vesta-capabilities-line="" id="line"><svg></svg><span>Capabilities in this conversation:\n- Home: off</span></div>'
  const line = getComputedStyle(document.getElementById('line')!)
  expect([line.justifyContent, line.alignItems, line.color]).toEqual(['flex-start', 'flex-start', 'var(--vesta-label-3)'])
})

it('gives styled command results breathing room without changing other flow rows', () => {
  document.body.innerHTML = '<div data-chat-flow-kind="command" id="styled"><details data-vesta-capabilities-snapshot></details></div><div data-chat-flow-kind="command" id="plain"></div>'
  expect(getComputedStyle(document.getElementById('styled')!).paddingBlock).toBe('5px')
  expect(getComputedStyle(document.getElementById('plain')!).paddingBlock).not.toBe('5px')
})
