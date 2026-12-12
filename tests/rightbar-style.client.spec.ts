// @vitest-environment jsdom
/**
 * The right panel in the theme's look:
 * the Start page's entries as sidebar-style rows, the tab bar as a segmented control, and its buttons at the top bar's
 * size. The markup mirrors DSH's (ui-sidebar-right's guide, ui-sidebar-terminal's entry, ui-dockkit's strip).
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

const guide = `<div data-sidebar-right-guide="">
  <span aria-hidden="true"><svg></svg></span>
  <div><button type="button" data-sidebar-right-guide-entry="files" id="files"><span id="files-icon"><svg></svg></span><span><span id="files-title">Workspace files</span><span id="files-line">Browse files</span></span><span id="keys"><kbd>P</kbd></span></button></div>
  <div><div data-sidebar-right-guide-entry="terminal" id="terminal"><button type="button" id="terminal-main"></button><span id="terminal-icon"><svg></svg></span><span><span><span>New terminal</span><span><button type="button" aria-haspopup="menu" id="variant"></button></span></span><span>Run commands</span></span></div></div>
  <span><button type="button" aria-haspopup="menu" id="more"><span><svg></svg></span><span><span>More tools</span></span></button></span>
</div>`

it('draws the Start page\'s entries as rows: no border or fill, the control corner, a squared icon tile', () => {
  document.body.innerHTML = guide
  for (const id of ['files', 'terminal', 'more']) {
    const entry = getComputedStyle(document.getElementById(id)!)
    expect([entry.borderTopWidth, entry.borderRadius, entry.minHeight], id).toEqual(['0px', '10px', '56px'])
  }
  for (const id of ['files-icon', 'terminal-icon']) {
    const tile = getComputedStyle(document.getElementById(id)!)
    expect([tile.width, tile.height, tile.borderRadius], id).toEqual(['30px', '30px', '30%'])
  }
  expect(getComputedStyle(document.getElementById('files-line')!).whiteSpace).toBe('nowrap')
})

it('leaves New terminal\'s own variant menu alone (it once took the More card\'s row size)', () => {
  document.body.innerHTML = guide
  expect(getComputedStyle(document.getElementById('variant')!).minHeight).not.toBe('56px')
})

it('tints files and the terminal in the accent, the others neutral', () => {
  // jsdom resolves a background from a variable to transparent: the colours are read from the stylesheet.
  expect(css).toMatch(/\[data-sidebar-right-guide-entry='files'\], \[data-sidebar-right-guide-entry='terminal'\]\) > span:first-of-type \{\s*background: var\(--vesta-accent-soft\);/)
})

it('draws the tab bar as a segmented control and its buttons at the top bar\'s 36px', () => {
  document.body.innerHTML = `<div role="tablist" data-dockkit-strip="pane1"><div data-dockkit-strip-tabs="pane1" id="track"><div role="tab" aria-selected="true" id="tab"></div></div>
    <span data-dockkit-split-control=""><button type="button" data-dockkit-split-button="pane1" id="split"><svg id="split-icon"></svg></button></span>
    <div data-dockkit-strip-chrome=""><button type="button" id="collapse"><svg></svg></button></div></div>`
  expect(getComputedStyle(document.getElementById('track')!).borderRadius).toBe('10px')
  expect(getComputedStyle(document.getElementById('tab')!).height).toBe('30px')
  for (const id of ['split', 'collapse']) {
    const button = getComputedStyle(document.getElementById(id)!)
    expect([button.width, button.height], id).toEqual(['36px', '36px'])
  }
  expect(getComputedStyle(document.getElementById('split-icon')!).width).toBe('18px')
})

it('draws the separators between tabs 1px wide, so none rounds away', () => {
  expect(css).toMatch(/\[data-dockkit-strip-tabs\] > :not\(\[role='tab'\]\)::before \{\s*width: 1px;\s*opacity: 0\.6;/)
})
