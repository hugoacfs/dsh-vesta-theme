// @vitest-environment jsdom
/** The panels the composer statistics open are sheets like the composer's other menus: a raised card with the theme's
 * corner and a dimmed screen around it, a centred title, the figures as one grouped list. The markup mirrors DSH's
 * portaled panels (ui-chat's statistics dialogs, ui-conversation's context breakdown). */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, expect, it } from 'vitest'

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/menus.css'), 'utf8')
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

const panels = {
  stats: '<div role="dialog" id="panel"><div id="title"><span>Session statistics</span><span>9 turns</span></div><div aria-hidden="true" id="rule"></div><dl data-session-stats-details id="list"><dt>LLM time</dt><dd>2m</dd></dl></div>',
  usage: '<div role="dialog" id="panel"><div id="title"><span>Token usage</span><span>8 tok</span></div><div aria-hidden="true" id="rule"></div><dl data-session-stats-usage id="list"><dt>Output</dt><dd>8 tok</dd></dl></div>',
  context: '<div role="dialog" id="panel"><div id="title"><span></span><span>30%</span><span>of context used</span><span>~45K / 150K</span></div><div><div></div></div><dl id="list"><div><dt><span aria-hidden="true"></span>Messages</dt><dd>28K</dd></div></dl></div>',
}

it('draws each statistics panel as a sheet over the theme\'s scrim (a real element, not a spread shadow)', () => {
  for (const markup of Object.values(panels)) {
    document.body.innerHTML = `<div data-vesta-shell=""><button id="under">Back</button></div><div data-vesta-scrim="" id="scrim"></div>${markup}`
    const panel = getComputedStyle(document.getElementById('panel')!)
    expect(panel.borderRadius).toBe('var(--vesta-radius-menu)')
    expect(panel.boxShadow).not.toContain('100vmax')
    expect(getComputedStyle(document.getElementById('scrim')!).visibility).toBe('visible')
    // The frame takes no taps while the panel is open: a press on the dim reaches the scrim, not Back.
    expect(getComputedStyle(document.getElementById('under')!).pointerEvents).toBe('none')
    const list = getComputedStyle(document.getElementById('list')!)
    expect(list.borderRadius).toBe('var(--vesta-radius-card)')
    expect(list.display).toBe('grid')
  }
})

it('centres the statistics\' title and drops its rule', () => {
  document.body.innerHTML = panels.stats
  expect(getComputedStyle(document.getElementById('title')!).alignItems).toBe('center')
  expect(getComputedStyle(document.getElementById('rule')!).display).toBe('none')
})

it('leaves other dialogs alone', () => {
  document.body.innerHTML = '<div role="dialog" id="panel"><dl id="list"><dt>Other</dt><dd>x</dd></dl></div>'
  expect(getComputedStyle(document.getElementById('panel')!).borderRadius).not.toBe('22px')
})
