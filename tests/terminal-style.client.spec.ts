// @vitest-environment jsdom
/**
 * DSH's Terminal (ui-sidebar-terminal, xterm.js in the right panel) in the theme's look: the well as its ground and
 * label 1 as its ink (DSH reads both from the screen into xterm), the warm selection wash, a steady cursor under
 * reduced motion, and the kit's buttons in its status row and empty state. The panel round it is
 * side-panel-style.client.spec.ts. The markup mirrors DSH's (terminal.tsx, TerminalTitle.tsx) and xterm's DOM renderer.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/styles/terminal.css')
const withoutComments = sheet.replace(/\/\*[\s\S]*?\*\//g, '')

beforeAll(() => {
  // DSH's own module rules, as the lazily loaded terminal chunk adds them after the theme's sheets.
  for (const css of [read('src/styles/conversation.css'), sheet, `
    ._x_root { padding-top: 8px; font-size: 13px; }
    ._x_screen { padding: 8px; }
    ._x_status { padding: 5px 12px; }
    ._x_button._x_primary { background-color: blue; min-height: 24px; }
    ._x_button._x_outline { background-color: transparent; }
  `]) {
    const style = document.createElement('style')
    style.textContent = css
    document.head.append(style)
  }
})
afterEach(() => { document.body.replaceChildren() })

/** One declaration block of the sheet, found by the start of its selector. */
function block(selector: string): string {
  const at = sheet.indexOf(selector)
  if (at < 0) throw new Error(`no rule starts with: ${selector}`)
  return sheet.slice(at, sheet.indexOf('}', at))
}

const running = `<section class="_x_root" data-sidebar-terminal="true" id="root">
  <div class="_x_status" role="status" id="status">Read-only <button type="button" class="_x_button _x_outline" id="control">Take control</button></div>
  <div class="_x_screen" id="screen"><div class="terminal xterm"><div class="xterm-viewport" id="viewport"></div>
    <div class="xterm-screen"><div class="xterm-rows"><div><span class="xterm-fg-2">ok</span><span class="xterm-decoration-top" style="background-color:#f7f1e8;color:#161310;" id="selected">picked</span></div></div>
    <div class="xterm-selection"><div id="layer"></div></div></div></div></div>
</section>`

const gone = `<section class="_x_root" data-sidebar-terminal="true"><div class="_x_empty" id="empty">
  <svg aria-hidden="true"><rect id="rect" fill="#17191d"></rect><path id="path" stroke="#fff"></path></svg>
  <p role="alert" id="message">This terminal is no longer available.</p>
  <button type="button" class="_x_button _x_primary" id="new">New terminal</button>
</div></section>`

describe('the ground and the ink xterm takes from the screen', () => {
  it('paints the section and the screen the well (the chat\'s terminal panels\' ground) with label 1, outweighing DSH\'s later sheet', () => {
    document.body.innerHTML = running
    const root = getComputedStyle(document.getElementById('root')!)
    expect([root.paddingTop, root.backgroundColor, root.color]).toEqual(['0px', 'var(--vesta-sidebar)', 'var(--vesta-label-1)'])
    // jsdom does not match :has(); the screen's rule is read from the sheet.
    const screen = block('[data-sidebar-terminal] > div:has(> .xterm) {')
    for (const declaration of ['padding: var(--vesta-space-12);', 'background-color: var(--vesta-sidebar);', 'color: var(--vesta-label-1);']) expect(screen).toContain(declaration)
    expect(getComputedStyle(document.getElementById('viewport')!).backgroundColor).toBe('var(--vesta-sidebar)')
  })

  it('leaves the sixteen ANSI colours to xterm and its contrast floor: no class rule recolours a subset of them', () => {
    expect(withoutComments).not.toMatch(/xterm-(?:fg|bg)-\d/)
  })
})

describe('the selection', () => {
  it('is the warm wash under label 1, not DSH\'s full inverse written inline on the cell', () => {
    document.body.innerHTML = running
    expect(getComputedStyle(document.getElementById('layer')!).backgroundColor).toBe('var(--vesta-text-selection)')
    // The cell's inverse is written inline, which only an important rule outweighs (jsdom does not weigh them: read).
    const cell = block('[data-sidebar-terminal] .xterm-rows span.xterm-decoration-top {')
    expect(cell).toContain('background-color: transparent !important;')
    expect(cell).toContain('color: var(--vesta-label-1) !important;')
  })
})

describe('the cursor', () => {
  it('stops blinking under reduced motion', () => {
    const at = sheet.indexOf('@media (prefers-reduced-motion: reduce) {\n  [data-sidebar-terminal] .xterm .xterm-rows .xterm-cursor {')
    expect(at).toBeGreaterThan(0)
    expect(sheet.slice(at, sheet.indexOf('}', at))).toContain('animation: none !important;')
  })
})

describe('the status row, the error line and the empty state', () => {
  it('draws the status row as one 44px line in the second ink over a hairline, its outline button the kit\'s filled secondary', () => {
    document.body.innerHTML = running
    const status = getComputedStyle(document.getElementById('status')!)
    expect([status.minHeight, status.color]).toEqual(['var(--vesta-h-44)', 'var(--vesta-label-2)'])
    expect(block("[data-sidebar-terminal] > [role='status'] {")).toContain('padding: var(--vesta-space-4) var(--vesta-space-12);')
    expect(status.boxShadow).toContain('var(--vesta-separator)')
    const button = getComputedStyle(document.getElementById('control')!)
    expect([button.backgroundColor, button.color, button.minHeight, button.borderRadius]).toEqual(['var(--vesta-fill)', 'var(--vesta-label-1)', 'var(--vesta-h-28)', 'var(--vesta-radius-sm)'])
    expect(button.boxShadow).toBe('var(--vesta-finish)')
  })

  it('reads an error in label 1 on the error wash', () => {
    const rule = block("[data-sidebar-terminal] > p[role='alert'] {")
    expect(rule).toContain('background: var(--vesta-error-soft);')
    expect(rule).toContain('color: var(--vesta-label-1);')
  })

  it('draws a gone terminal\'s mark as the Start page\'s terminal tile and its one action as the kit\'s primary', () => {
    document.body.innerHTML = gone
    expect(block('[data-sidebar-terminal] > div:not([role]):not(:has(> .xterm)) > svg rect {')).toContain('fill: var(--vesta-accent-soft);')
    expect(block('[data-sidebar-terminal] > div:not([role]):not(:has(> .xterm)) > svg path {')).toContain('stroke: var(--vesta-accent-ink);')
    const button = getComputedStyle(document.getElementById('new')!)
    expect([button.backgroundColor, button.color, button.minHeight]).toEqual(['var(--vesta-accent)', 'var(--vesta-on-accent)', 'var(--vesta-h-36)'])
  })

  it('gives every button the kit\'s states: hover, press, focus ring, disabled', () => {
    for (const state of ['button:hover:not(:disabled) {', 'button:active:not(:disabled) {', 'button:focus-visible {', 'button:disabled {']) {
      expect(sheet).toContain(`[data-sidebar-terminal][data-sidebar-terminal] ${state}`)
    }
    expect(block('[data-sidebar-terminal][data-sidebar-terminal] button:focus-visible {')).toContain('outline: var(--vesta-focus-width) solid var(--vesta-focus);')
  })
})

describe('the tab', () => {
  it('draws the tab\'s rename field as the theme\'s text field, focused', () => {
    document.body.innerHTML = '<div role="tab" data-dockkit-tab="tab1"><span><input id="name" maxlength="120" aria-label="Rename"></span></div>'
    const field = getComputedStyle(document.getElementById('name')!)
    expect([field.height, field.boxShadow, field.color]).toEqual(['var(--vesta-h-28)', 'var(--vesta-field-focus)', 'var(--vesta-label-1)'])
  })
})

it('is loaded with the conversation\'s sheets', () => {
  expect(read('src/client/conversation/index.ts')).toContain("['terminal.css', terminal]")
})
