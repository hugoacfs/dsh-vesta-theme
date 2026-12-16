// @vitest-environment jsdom
/**
 * DSH's right panel in the theme's look (styles/side-panel.css): the tab bar as a segmented control on the chat
 * header's line, the Start page's
 * entries as sidebar-style rows, Files, the document preview and the Browser in the field, row and button language of
 * the rest, nothing that shows only under a pointer, and on the phone a bar that leaves the back button its corner. The
 * markup mirrors DSH's (ui-sidebar-right, ui-dockkit, ui-sidebar-files, ui-sidebar-documentpreview, ui-sidebar-browser,
 * ui-sidebar-terminal's entry) with its hashed class names.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/side-panel.css'), 'utf8')
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '')

beforeAll(() => {
  // The theme's sheet first, then DSH's own rules, as a sheet it loads late: the theme's must outweigh them by weight.
  for (const text of [css, `
    ._tabStrip_1 { height: 28px; padding: 10px 6px 0 10px; }
    ._tab_1 { min-width: 80px; height: 28px; padding: 0 10px; }
    ._iconButton_1 { width: 28px; height: 28px; padding: 6px; }
    .x_header { height: 38px; } .x_tool { width: 28px; padding: 6px; }
    .x_searchField { border: 0.5px solid red; } .x_action { padding: 5px 10px; }
    .x_retry { height: 32px; background-color: transparent; } .x_body { font-family: monospace; }
  `]) {
    const style = document.createElement('style')
    style.textContent = text
    document.head.append(style)
  }
})
afterEach(() => { document.body.replaceChildren() })

/** Render a part of the panel inside DSH's root. */
const show = (html: string) => { document.body.innerHTML = `<div data-vesta-shell=""><div data-sidebar-right-session="s1">${html}</div></div>` }
const style = (id: string) => getComputedStyle(document.getElementById(id)!)
/** The declarations of the first rule whose selector holds this text. */
const block = (selector: string): string => {
  const at = rules.indexOf(selector)
  if (at < 0) throw new Error(`no rule holds: ${selector}`)
  return rules.slice(rules.indexOf('{', at), rules.indexOf('}', at))
}

describe('the tab bar', () => {
  const bar = `<div class="_tabStrip_1" role="tablist" data-dockkit-strip="pane1" id="bar">
    <div data-dockkit-strip-tabs="pane1" id="track"><div class="_tab_1" role="tab" data-dockkit-tab="t1" aria-selected="true" id="tab"><span data-dockkit-tab-title="true" id="title">Files</span><button type="button" data-dockkit-tab-close="t1" id="close"></button></div></div>
    <button type="button" data-dockkit-add-tab="pane1" id="add"></button>
    <span data-dockkit-split-control=""><button type="button" class="_iconButton_1" data-dockkit-split-button="pane1" id="split"><svg id="split-icon"></svg></button></span>
    <div data-dockkit-strip-chrome="" id="chrome"><button type="button" class="_iconButton_1" id="collapse"><svg></svg></button></div></div>`

  it('is as tall as the chat header\'s bar, its tabs the segmented track and its buttons the frame\'s', () => {
    show(bar)
    // jsdom keeps a custom property's name: the bar's height and the buttons' size are the frame's own, with fallbacks.
    expect(style('bar').height).toBe('var(--panel-bar)')
    expect(css).toContain('--panel-bar: var(--vesta-bar-height, var(--vesta-space-48));')
    expect(css).toContain('--panel-chrome: var(--vesta-chrome-button, var(--vesta-h-32));')
    expect([style('track').height, style('tab').height]).toEqual(['var(--vesta-h-36)', 'var(--vesta-h-32)'])
    for (const id of ['add', 'split', 'collapse']) expect([style(id).width, style(id).height], id).toEqual(['var(--panel-chrome)', 'var(--panel-chrome)'])
    expect(style('split-icon').width).toBe('var(--vesta-icon-20)')
  })

  it('shows Close on every tab with a mouse, not only on the one under the pointer', () => {
    const always = block('[data-dockkit-tab-close] {\n    opacity: 1;')
    expect(always).toMatch(/opacity: 1;\s*pointer-events: auto;/)
    expect(rules).not.toMatch(/:hover[^{}]*\{[^}]*opacity: 1/)
  })

  it('cuts a long name with an ellipsis, with no fade under the close button', () => {
    expect(block('[data-dockkit-tab-title][data-dockkit-tab-title]')).toMatch(/text-overflow: ellipsis;\s*mask-image: none;/)
  })

  it('draws the separators between tabs 1px wide, so none rounds away, and leaves DSH\'s drop caret its 2px', () => {
    expect(block(':not([role=\'tab\'], [data-dockkit-caret])::before')).toMatch(/width: 1px;\s*opacity: 0\.6;/)
  })

  it('never lays the bar out by whether a split fits: DSH measures the bar to decide it, and would loop', () => {
    expect(rules).not.toContain('data-dockkit-split-blocked')
  })
})

describe('the phone', () => {
  it('starts the bar after the frame\'s back button, from the moment the panel opens', () => {
    const phone = block('[data-vesta-phone] [data-sidebar-right-session] [data-dockkit-host=\'dock\']')
    expect(phone).toContain('padding-left: var(--vesta-back-clearance, calc(var(--vesta-target) + var(--vesta-space-8)));')
    // DSH reports the panel only once it has slid in; keyed on that, the tabs would jump at the end of the slide.
    expect(rules).not.toContain('data-rightbar-shown')
  })

  it('leaves out DSH\'s two buttons that repeat ‹ there, and only there', () => {
    const html = '<div data-sidebar-right-session="s1"><div data-dockkit-strip-chrome="" id="chrome"></div></div>'
    document.body.innerHTML = `<div data-vesta-shell="" data-vesta-phone="">${html}</div>`
    expect(style('chrome').display).toBe('none')
    document.body.innerHTML = `<div data-vesta-shell="">${html}</div>`
    expect(style('chrome').display).not.toBe('none')
  })
})

describe('what resizes', () => {
  it('always draws the grip of a split and of the file tree', () => {
    expect(block('[data-files-navigator-resize]::after')).toMatch(/opacity: 1;/)
    expect(block('[data-dockkit-float-resize]::after')).toMatch(/opacity: 1;/)
  })
})

describe('the Start page', () => {
  const guide = `<div data-sidebar-right-guide="">
    <span aria-hidden="true"><svg></svg></span>
    <div><button type="button" data-sidebar-right-guide-entry="files" id="files"><span id="files-icon"><svg></svg></span><span><span id="files-title">Workspace files</span><span id="files-line">Browse files</span></span><span id="keys"><kbd>P</kbd></span></button></div>
    <div><div data-sidebar-right-guide-entry="terminal" id="terminal"><button type="button" id="terminal-main"></button><span id="terminal-icon"><svg></svg></span><span><span><span>New terminal</span><span><button type="button" aria-haspopup="menu" id="variant"></button></span></span><span>Run commands</span></span></div></div>
    <span><button type="button" aria-haspopup="menu" id="more"><span><svg></svg></span><span><span>More tools</span></span></button></span>
  </div>`

  it('draws its entries as rows: no border or fill, the control corner, a squared icon tile', () => {
    show(guide)
    for (const id of ['files', 'terminal', 'more']) {
      expect([style(id).borderTopWidth, style(id).borderRadius, style(id).minHeight], id).toEqual(['0px', 'var(--vesta-radius-md)', 'calc(var(--vesta-h-28) * 2)'])
    }
    for (const id of ['files-icon', 'terminal-icon']) {
      expect([style(id).width, style(id).height, style(id).borderRadius], id).toEqual(['var(--vesta-space-32)', 'var(--vesta-space-32)', 'var(--vesta-radius-sm)'])
    }
    expect(style('files-line').whiteSpace).toBe('nowrap')
  })

  it('leaves New terminal\'s own variant menu alone (it once took the More card\'s row size)', () => {
    show(guide)
    expect(style('variant').minHeight).not.toBe(style('more').minHeight)
  })

  it('puts New terminal\'s menu at the row\'s end as a full target for a finger, out of the row\'s middle', () => {
    const at = rules.indexOf('[data-sidebar-right-guide-entry=\'terminal\'] > span:nth-of-type(2) > span:first-child > :has(> button')
    expect(rules.slice(rules.lastIndexOf('@media', at), at)).toContain('(pointer: coarse)')
    expect(block('[data-sidebar-right-guide-entry=\'terminal\'] > span:nth-of-type(2) > span:first-child > :has(> button')).toMatch(/position: absolute;[^}]*right:/)
    expect(block('[data-sidebar-right-guide-entry=\'terminal\'] > span:nth-of-type(2) > span:first-child button')).toMatch(/width: var\(--vesta-target\);\s*height: var\(--vesta-target\);/)
  })

  it('tints files and the terminal in the accent, the others neutral', () => {
    expect(css).toMatch(/\[data-sidebar-right-guide-entry='files'\], \[data-sidebar-right-guide-entry='terminal'\]\) > span:first-of-type \{\s*background: var\(--vesta-accent-soft\);/)
  })
})

describe('Files', () => {
  const tree = `<div data-files-page="true"><div class="x_header" id="header"><button type="button" class="x_tool" id="tool"></button></div>
    <aside data-files-navigator="pane1"><div class="x_searchBar"><div class="x_searchField" id="field"><input type="search" data-files-search="true"></div></div>
    <div data-files-body="true"><ul><li data-files-entry="directory"><div><button type="button" class="x_action" aria-expanded="true" id="folder"></button></div><ul id="level"><li data-files-entry="file"><div id="row"><button type="button" class="x_action" aria-current="true" id="file"></button></div></li></ul></li></ul></div></aside></div>`

  it('has one tools row, one row height and a level\'s step for the tree, and the field family for the search', () => {
    show(tree)
    expect(style('header').height).toBe('var(--vesta-h-44)')
    expect(style('tool').width).toBe('var(--panel-tool)')
    for (const id of ['folder', 'file']) expect(style(id).minHeight, id).toBe('var(--panel-row)')
    expect(style('level').paddingLeft).toBe('var(--vesta-space-20)')
    expect([style('field').borderTopWidth, style('field').boxShadow]).toEqual(['0px', 'var(--vesta-finish)'])
  })

  it('shows the caret\'s place once: the field\'s own glow, not a second ring round the input in it', () => {
    expect(block('[class*=\'_searchField\']:has(> input:focus)')).toContain('box-shadow: var(--vesta-field-focus);')
    expect(block('input:not([type=\'checkbox\']):focus-visible')).toContain('outline: none;')
  })

  it('grows its rows and controls to touch size for a finger', () => {
    const touch = rules.slice(rules.indexOf('@media (pointer: coarse)'))
    for (const line of ['--panel-tool: var(--vesta-h-36);', '--panel-row: var(--vesta-h-44);', '--panel-field: var(--vesta-h-44);']) expect(touch).toContain(line)
  })
})

describe('the document preview and the Browser', () => {
  it('draws an error and its button in the interface type and the kit\'s secondary, never a faint outline', () => {
    show(`<div data-textpreview-state="text"><div data-textpreview-body="" class="x_body"><div class="x_status" role="alert" id="alert"><span>No</span><button type="button" id="again">Retry</button></div></div>
      <div class="x_empty"><button type="button" class="x_retry" data-textpreview-retry="" id="retry">Retry</button></div></div>`)
    expect(style('alert').fontFamily).toBe('var(--dsw-font-family, inherit)')
    expect(style('alert').alignItems).toBe('center')
    for (const id of ['again', 'retry']) expect([style(id).backgroundColor, style(id).boxShadow, style(id).height], id).toEqual(['var(--vesta-fill)', 'var(--vesta-finish)', 'var(--vesta-h-36)'])
  })

  it('keeps the viewer\'s name whole: its button is as wide as the word, not an icon button', () => {
    show('<div data-textpreview-state="text"><div class="x_header"><button type="button" class="x_tool x_viewerTool" data-document-viewer-menu="" id="viewer">Markdown</button></div></div>')
    expect(style('viewer').width).toBe('auto')
  })

  it('keeps the zoom bar on show, with room under the last page', () => {
    show('<div data-document-zoom-controls="" id="zoom"></div>')
    expect([style('zoom').opacity, style('zoom').pointerEvents]).toEqual(['1', 'auto'])
    expect(block('[data-pdf-preview] {\n  padding')).toContain('var(--vesta-space-64)')
  })

  it('gives the address the field family and its focus, and the notices their wash with label 1 to read', () => {
    show(`<form class="x_toolbar"><div class="x_addressBox"><input class="x_address" id="address"></div></form>
      <div class="x_sandboxWarning" id="warning">Off</div><div class="x_failure" id="failure">No</div>`)
    expect(style('address').boxShadow).toBe('var(--vesta-finish)')
    expect(block('> input:is(:focus, :focus-visible)')).toMatch(/outline: none;\s*box-shadow: var\(--vesta-field-focus\);/)
    for (const id of ['warning', 'failure']) expect(style(id).color, id).toBe('var(--vesta-label-1)')
    expect(block('~ [class*=\'_failure\']')).toContain('background: var(--vesta-error-soft);')
    expect(block('~ [class*=\'_sandboxWarning\']')).toContain('background: var(--vesta-warn-soft);')
  })
})
