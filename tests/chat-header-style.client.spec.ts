// @vitest-environment jsdom
/**
 * The chat header: no line under it, the chat scrolling under a fade; the views in a squared frosted
 * capsule, centred on the title's line when the header is wide. The markup mirrors DSH's (ui-conversation's header).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, expect, it } from 'vitest'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

const header = `<header data-window-drag="true" id="header"><div data-conversation-header-leading=""></div>
  <div data-slot="conversation.session.header"><div id="row"><div id="cluster"><nav aria-label="Session hierarchy">Title</nav></div></div>
  <div id="views"><div role="tablist" data-conversation-tabs="" id="tablist"><button role="tab" aria-selected="true" id="on">Chat</button><button role="tab" aria-selected="false" id="off">Trajectory</button></div>
  <span><button aria-label="More conversation views" aria-haspopup="menu" id="more"></button></span></div></div></header>`

it('draws no line under the header; the chat slides under its fade and starts where it did', () => {
  document.body.innerHTML = header
  const h = getComputedStyle(document.getElementById('header')!)
  expect([h.borderBottomStyle === 'none' || h.borderBottomWidth === '0px', h.marginBottom, h.paddingBottom]).toEqual([true, '-20px', '20px'])
  expect(css).toMatch(/\[data-conversation-scroll\] \{\s*padding-top: 20px;/)
})

it('draws the views as a squared capsule: 30px views with the control corner, the one in use raised', () => {
  document.body.innerHTML = header
  const view = getComputedStyle(document.getElementById('on')!)
  expect([view.height, view.borderRadius]).toEqual(['30px', '9px'])
  // DSH shows as many views as fit floor((row - 48) / 120): the row keeps room for three.
  expect(css).toMatch(/\[data-slot='conversation\.session\.header'\] > :has\(> \[data-conversation-tabs\]\) \{[^}]*width: min\(408px, 100%\);/)
  expect(css).toMatch(/\[data-conversation-tabs\] > \[role='tab'\]\[aria-selected='true'\]::before \{[^}]*background: var\(--vesta-accent\);/)
})

it('centres the capsule on the title\'s line on a wide header and keeps the title clear of it, without nesting :has()', () => {
  expect(css).toMatch(/@container \(min-width: 720px\) \{\s*\[data-slot='conversation\.session\.header'\] > :has\(> \[data-conversation-tabs\]\) \{\s*position: absolute;/)
  expect(css).toContain("[data-slot='conversation.session.header']:has(> * > [data-conversation-tabs]) > :first-child > :first-child")
  // A:has() inside a:has() is dropped whole by browsers (nested relational selectors are invalid).
  expect(css).not.toMatch(/:has\([^)]*:has\(/)
})

it('keeps the header\'s buttons at the right edge once the title is capped (they slid under the capsule)', () => {
  document.body.innerHTML = `<header data-window-drag="true"><div data-conversation-header-leading=""></div><div data-slot="conversation.session.header"><div><div>Title</div><div id="utilities"></div><div id="corner"></div></div><div><div data-conversation-tabs=""></div></div></div></header>`
  expect(getComputedStyle(document.getElementById('utilities')!).marginLeft).toBe('auto')
})

it('centres the views capsule on its own line too (it sat at the left with both side panels open)', () => {
  const rule = css.slice(css.indexOf("[data-slot='conversation.session.header'] > :has(> [data-conversation-tabs]) {"))
  expect(rule.slice(0, rule.indexOf('}'))).toMatch(/margin: 6px auto 0;/)
})
