// @vitest-environment jsdom
/**
 * Her answers: a real heading scale relative to the content size, inline code that stays
 * inline, calmer code blocks, tidy tables, the meta as a quiet caption, and every row's actions always in view, quiet. The
 * markup mirrors DSH's (ui-chat's flow rows and turn tail, ui-primitives' markdown and code card).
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

const answer = (inner: string) => `<div data-chat-flow-kind="assistant-step"><div><div class="markdown" data-text-interaction-source id="md">${inner}</div></div></div>`
const style = (id: string) => getComputedStyle(document.getElementById(id)!)

it('sets headings at whole-pixel steps above the reading size, in the display sans (h1 and h2 rounded), balanced', () => {
  document.body.innerHTML = answer('<h1 id="h1">A</h1><h2 id="h2">B</h2><h3 id="h3">C</h3><h4 id="h4">D</h4>')
  expect(['h1', 'h2', 'h3', 'h4'].map(id => style(id).fontSize)).toEqual(['var(--vesta-reading-h1)', 'var(--vesta-reading-h2)', 'var(--vesta-reading-h3)', 'var(--vesta-reading-size)'])
  // At the default 15px reading size: 28 (title-1, 700), 22 (title-2), 17 (headline), 15 (body), 600 below title-1.
  expect(css).toContain('--vesta-reading-h1: calc(var(--vesta-reading-size) + 13px);')
  expect(css).toContain('--vesta-reading-h2: calc(var(--vesta-reading-size) + 7px);')
  expect(css).toContain('--vesta-reading-h3: calc(var(--vesta-reading-size) + 2px);')
  expect([style('h1').fontWeight, style('h2').fontWeight, style('h3').fontWeight]).toEqual(['700', '600', '600'])
  // Line heights snap to the 4px grid.
  expect(style('h2').lineHeight).toBe('round(nearest, calc(var(--vesta-reading-h2) * 1.27), 4px)')
  expect(style('h1').fontFamily).toMatch(/^ui-rounded, 'SF Pro Rounded', var\(--vesta-font-display\)$/)
  expect(style('h3').fontFamily).toBe('var(--vesta-font-display)')
  expect(css).toMatch(/:is\(h1, h2, h3, h4\) \{[^}]*text-wrap: balance;/)
})

it('sets her answers in the reading serif, a step above the content size, leading snapped to 4px, hung and evenly wrapped', () => {
  document.body.innerHTML = answer('<p id="p">Hello</p>')
  const md = style('md')
  expect(md.fontFamily).toBe('var(--vesta-reading-face)')
  expect([md.fontSize, md.lineHeight]).toEqual(['var(--vesta-reading-size)', 'var(--vesta-reading-leading)'])
  expect([md.fontVariantNumeric, md.getPropertyValue('hanging-punctuation'), md.getPropertyValue('text-wrap')]).toEqual(['tabular-nums', 'first', 'pretty'])
  expect(css).toContain("--vesta-reading-face: var(--vesta-font-reading, ui-serif, 'New York', 'Iowan Old Style', Georgia, serif);")
  expect(css).toContain('--vesta-reading-size: round(nearest, calc(var(--dsh-content-font-size, 1rem) + 0.0625rem), 1px);')
  // Content size × 1.6 on a desktop (1.55 on a phone), to the nearest 4px.
  expect(css).toContain('--vesta-reading-leading: round(nearest, calc(var(--vesta-reading-size) * var(--vesta-reading-ratio)), 4px);')
  expect(css).toMatch(/\[data-chat-flow\] \{\s*--vesta-reading-face[^}]*--vesta-reading-ratio: 1\.6;/)
  expect(css).toMatch(/@media \(max-width: 600px\) \{\s*\[data-chat-flow\] \{\s*--vesta-reading-ratio: 1\.55;/)
})

it('keeps every vertical gap in an answer on the rhythm (8, 12, 16, 24, 32)', () => {
  const at = css.indexOf('/* ── Her answers: the reading face')
  const section = css.slice(at, css.indexOf('/* Message meta:', at))
  const gaps = [...section.matchAll(/margin(?:-block|-top)?: ([^;]+);/g)].map(m => m[1])
  expect(gaps.length).toBeGreaterThan(8)
  for (const value of gaps) expect(value, value).toMatch(/^(0|var\(--vesta-space-(8|12|16|24|32)\)( 0 var\(--vesta-space-8\))?)$/)
})

it('puts the answers back in the UI face when the readingFont setting is sans', () => {
  expect(css).toMatch(/:root\[data-vesta-reading='sans'\] \[data-chat-flow\] \{\s*--vesta-reading-face: var\(--dsw-font-family, inherit\);\s*--vesta-reading-size: var\(--dsh-content-font-size, 1rem\);/)
})

it('underlines links at all times in the accent text colour, firmer under the pointer or focus', () => {
  document.body.innerHTML = answer('<p><a href="#x" id="a">a link</a></p>')
  const link = style('a')
  expect(link.color).toBe('var(--vesta-accent-text)')
  // Not only on hover: the resting rule underlines (jsdom does not expand the shorthand, so read the rule).
  expect(css).toMatch(/\[data-text-interaction-source\] a \{\s*color: var\(--vesta-accent-text\);\s*text-decoration: underline;/)
  expect(css).toMatch(/a:is\(:hover, :focus-visible\) \{\s*text-decoration: underline;\s*text-decoration-color: var\(--vesta-accent-text\);\s*text-decoration-thickness: 2px;/)
})

it('sets quotes on a warm rule in the italic, lists with quiet markers', () => {
  document.body.innerHTML = answer('<blockquote id="q"><p>Quote</p></blockquote><ul id="ul"><li id="li">A</li></ul>')
  expect([style('q').fontStyle, style('q').color]).toEqual(['italic', 'var(--vesta-label-2)'])
  expect(style('ul').paddingInlineStart).toBe('var(--vesta-space-24)')
  expect(css).toMatch(/li::marker \{\s*color: var\(--vesta-label-3\);/)
})

it('leaves the steps inside a step card alone (their thinking is not her answer)', () => {
  document.body.innerHTML = `<div data-step-process-content>${answer('<h1 id="h1">A</h1>')}</div>`
  expect(style('h1').fontSize).not.toBe('1.375em')
})

it('keeps inline code inline, a small chip that wraps with its line', () => {
  document.body.innerHTML = answer('<p>Run <code id="code">FAIL: expected density</code> now</p>')
  const code = style('code')
  expect([code.display, code.borderRadius]).toEqual(['inline', 'var(--vesta-radius-xs)'])
  // Mono beside the serif: a little smaller than DSH's 0.875em.
  expect(code.fontSize).toBe('var(--vesta-reading-code)')
  expect(code.lineHeight).toBe('var(--vesta-lh-caption, 16px)')
  expect(css).toContain('box-decoration-break: clone;')
})

it('draws a block with no language without a header band: actions in its top corner, even padding', () => {
  const block = (lang: string, highlighted: boolean) => `<div class="md-code-block" id="${lang}"><div id="${lang}-wrapper"><div data-code-block-banner><div id="${lang}-heading"><span id="${lang}-label">${lang}</span></div><div><button aria-pressed="true" id="${lang}-wrap"></button><button id="${lang}-copy"></button></div></div></div><pre${highlighted ? ' class="shiki"' : ''} id="${lang}-pre"><code>x</code></pre></div>`
  document.body.innerHTML = answer(block('plain', false) + block('python', true))
  expect(style('plain-heading').display).toBe('none')
  expect(style('plain-wrapper').position).toBe('absolute')
  expect(css).toMatch(/:not\(:has\(pre\.shiki\)\) :where\(pre\) \{\s*padding: var\(--vesta-space-8\) calc\(var\(--vesta-space-64\) \+ var\(--vesta-space-8\)\) var\(--vesta-space-8\) var\(--vesta-space-16\);/)
  expect(style('python-heading').display).not.toBe('none')
  expect(style('python-wrapper').position).not.toBe('absolute')
  expect(style('python-label').color).toBe('var(--vesta-label-3)')
  // The code follows the text size, two whole pixels under the prose, on the 4px grid (13/20 at the default).
  expect([style('python-pre').fontSize, style('python-pre').lineHeight]).toEqual(['var(--vesta-reading-code)', 'var(--vesta-reading-code-leading)'])
  // One header row, 36px; the actions are the kit's small icon buttons: 28px, a 16px glyph, 8px apart.
  expect(css).toMatch(/\[data-code-block-banner\] \{\s*box-sizing: border-box;\s*min-height: var\(--vesta-h-36, 36px\);/)
  expect([style('python-copy').width, style('python-copy').height, style('python-copy').padding, style('python-copy').borderRadius]).toEqual(['var(--vesta-h-28, 28px)', 'var(--vesta-h-28, 28px)', '0px', 'var(--vesta-radius-sm, 8px)'])
  // The finish (hairline edge and top highlight) is drawn over the panel's painted parts.
  expect(css).toMatch(/\.md-code-block::after \{[^}]*box-shadow: var\(--vesta-finish, inset 0 0 0 1px var\(--vesta-code-edge\)\);[^}]*pointer-events: none;/)
})

it('always shows a code block\'s actions, quiet; a touch screen drops the wrap toggle', () => {
  expect(css).not.toMatch(/\.md-code-block \[data-code-block-banner\] button \{\s*opacity: 0;/)
  expect(css).toMatch(/@media \(hover: none\) \{\s*\[data-chat-flow-kind='assistant-step'\]:not\(\[data-step-process-content\] > \*\) \.md-code-block \[data-code-block-banner\] button\[aria-pressed\] \{\s*display: none;/)
})

it('sets tables in a panel: the UI face, a subhead header row, hairline rows without zebra, figures in columns, 36px rows', () => {
  document.body.innerHTML = answer('<div id="wrap"><table id="table"><tr><th id="th">Check</th></tr><tr><td id="td">58</td></tr></table></div>')
  expect(style('th').color).toBe('var(--vesta-label-2)')
  expect(css).toContain('font: 500 var(--vesta-fs-subhead) / var(--vesta-reading-ui-leading) var(--dsw-font-family, inherit);')
  expect([style('td').fontSize, style('td').lineHeight]).toEqual(['var(--vesta-reading-size)', 'var(--vesta-reading-ui-leading)'])
  expect(css).toMatch(/:is\(th, td\) \{\s*padding: var\(--vesta-space-8\) var\(--vesta-space-16\) var\(--vesta-space-8\) 0;/)
  // Hairlines inside the cell, so rows stay whole pixels.
  expect(css).toMatch(/ td \{\s*border: 0;\s*box-shadow: inset 0 calc\(-1 \* var\(--vesta-hairline, 1px\)\) 0 var\(--vesta-separator\);/)
  expect([style('wrap').borderRadius, style('wrap').boxShadow]).toEqual(['var(--vesta-radius-lg)', 'var(--vesta-finish, inset 0 0 0 1px var(--vesta-code-edge))'])
  expect(css).not.toMatch(/tr:nth-child/)
  expect(style('table').fontVariantNumeric).toBe('tabular-nums')
  expect(style('table').fontFamily).toBe('var(--dsw-font-family, inherit)')
})

it('sets the time and usage as one quiet caption line, the usage as the meta pill', () => {
  document.body.innerHTML = '<div data-turn-tail="1" data-actions-reveal="always"><div data-clock="end"><button></button><span id="meta"><span><button id="usage"><span id="usage-text">Usage 76K tok</span></button></span><span>12/10 17:37</span></span></div></div>'
  const meta = style('meta')
  expect([meta.color, meta.fontSize, meta.fontVariantNumeric]).toEqual(['var(--vesta-label-3)', 'var(--vesta-fs-caption)', 'tabular-nums'])
  // The usage reading is caption text too, not DSH's 15px button label.
  expect([style('usage').fontSize, style('usage-text').fontSize, style('usage').color]).toEqual(['var(--vesta-fs-caption)', 'var(--vesta-fs-caption)', 'var(--vesta-label-3)'])
  expect([style('usage').height, style('usage').borderRadius]).toEqual(['var(--vesta-space-24)', 'var(--vesta-radius-sm)'])
  expect(css).toMatch(/\[data-clock='end'\] > :last-child button \{[^}]*padding: 0 var\(--vesta-space-8\);/)
})

it('keeps every message\'s actions in view, quiet (information is never hover-only)', () => {
  // DSH fades earlier rows' actions to 0 under a mouse until hovered; the theme keeps them at full opacity, everywhere.
  document.body.innerHTML = `<div data-chat-flow-kind="turn-tail"><div data-actions-reveal="hover"><div data-clock="end" id="tail"><button id="copy"></button></div></div></div>
    <div data-chat-flow-kind="user"><div data-clock="start" id="user"></div></div><div data-chat-flow-kind="user"></div>`
  expect([style('tail').opacity, style('user').opacity]).toEqual(['1', '1'])
  expect(style('tail').visibility).not.toBe('hidden')
  expect(style('copy').color).toBe('var(--vesta-label-3)')
  expect(css).not.toContain(':is(:hover, :active, :focus-within)')
  expect(css).not.toMatch(/:has\([^)]*:has\(/)
})

it('draws his message as a quiet amber bubble with the surface finish: scale corners, an 8px tail, label ink, about 80% wide', () => {
  document.body.innerHTML = '<div data-chat-flow-kind="user"><div id="stack"><div data-message-bubble id="bubble">Hi</div></div></div>'
  const bubble = style('bubble')
  expect(bubble.borderRadius).toBe('var(--vesta-radius-xl, 22px) var(--vesta-radius-xl, 22px) var(--vesta-radius-sm, 8px) var(--vesta-radius-xl, 22px)')
  expect(bubble.background).toBe('var(--vesta-bubble-user, color-mix(in srgb, var(--vesta-accent) 13%, var(--vesta-canvas)))')
  expect(bubble.boxShadow).toBe('var(--vesta-finish, inset 0 0 0 1px var(--vesta-separator))')
  expect([bubble.fontSize, bubble.lineHeight]).toEqual(['var(--vesta-reading-size)', 'var(--vesta-reading-ui-leading)'])
  expect(bubble.color).toBe('var(--vesta-label-1)')
  expect(css).toMatch(/\[data-message-bubble\] \{\s*padding: var\(--vesta-space-12\) var\(--vesta-space-16\);/)
  expect(style('stack').maxWidth).toBe('min(calc(var(--dsh-chat-content-width, 748px) * 0.8), 80%)')
})

it('draws the Latest pill once, solid on the tokens (the theme\'s pill, no glass), with no running dot of its own', () => {
  document.body.innerHTML = '<div data-chat-running=""></div><div><button aria-label="Back to bottom" id="latest"><svg></svg></button></div>'
  const pill = style('latest')
  expect([pill.borderRadius, pill.background, pill.height]).toEqual(['var(--vesta-radius-md)', 'var(--vesta-raised)', 'var(--vesta-latest-height)'])
  expect(pill.backdropFilter).toBe('none')
  // One definition of the pill, and the running state is the composer's pilot light alone.
  expect(css.match(/\nbutton\[aria-label='Back to bottom'\] \{/g)).toHaveLength(1)
  expect(css).not.toMatch(/\[data-chat-running\]\) button\[aria-label='Back to bottom'\]/)
})

it('hides a card of context injections while its turn header has it folded (TurnHeader.tsx folds it)', () => {
  document.body.innerHTML = `<div data-chat-flow-kind="turn-process"><button data-vesta-fold="closed"></button></div><div data-step-process="true" id="card"></div>
    <div data-chat-flow-kind="turn-process"><button data-vesta-fold="open"></button></div><div data-step-process="true" id="open"></div>`
  expect(style('card').display).toBe('none')
  expect(style('open').display).not.toBe('none')
})

it('grounds the composer solidly from the card down (the statistics never sit on half-faded text), with a short fade in the strip above and no blur', () => {
  const at = css.indexOf("[data-composer-seat]:not(:has([data-slot^='conversation.hero']))::before {")
  const rule = css.slice(at, css.indexOf('}', at))
  expect(rule).toMatch(/inset: 0;/)
  expect(rule).toMatch(/background: linear-gradient\(to bottom, color-mix\(in srgb, var\(--vesta-canvas\) 0%, transparent\) 0, var\(--vesta-canvas\) var\(--vesta-space-24\)\);/)
  expect(rule).not.toContain('backdrop-filter')
  expect(rule).not.toContain('mask')
})

it('puts the transcript and the composer card on one column, --vesta-column wide, with the same edges', () => {
  expect(css).toMatch(/\[data-phase\] > \[data-conversation-content\] \{\s*--dsh-chat-content-width: var\(--dsh-chat-user-width, var\(--vesta-column, 720px\)\);\s*--dsh-composer-card-max-width: var\(--dsh-chat-content-width\);/)
  // The transcript's side room is the composer's side clearance (no 4px inset on a phone any more).
  expect(css).toMatch(/div:has\(> \[data-chat-flow\]\) \{\s*padding-inline: var\(--dsh-composer-side-clearance, 16px\);/)
  expect(css).toMatch(/@media \(max-width: 600px\) \{\s*\[data-chat-flow-kind='user'\] :has\(> \[data-message-bubble\]\) \{\s*max-width: min\(477px, 88%\);/)
})

it('makes every message action the kit\'s small icon button: 28px, 16px glyph, no browser font or padding, 44px on touch', () => {
  document.body.innerHTML = '<div data-chat-flow-kind="user"><div data-clock="start" id="clock"><span>19:41</span><button id="copy"><svg id="glyph"></svg></button></div></div>'
  expect([style('copy').width, style('copy').height, style('copy').padding, style('copy').borderRadius]).toEqual(['var(--vesta-h-28, 28px)', 'var(--vesta-h-28, 28px)', '0px', 'var(--vesta-radius-sm, 8px)'])
  expect([style('glyph').width, style('glyph').height]).toEqual(['var(--vesta-icon-16)', 'var(--vesta-icon-16)'])
  expect(style('clock').gap).toBe('var(--vesta-space-8)')
  expect(css).toMatch(/\[data-clock\]\[data-clock\] \{\s*gap: var\(--vesta-space-8\);/)
  // The user's row's last glyph stands on the column's right edge.
  expect(style('clock').marginInlineEnd).toBe('calc((var(--vesta-icon-16) - var(--vesta-h-28, 28px)) / 2)')
  // On touch the same selector (so the same weight) makes it 44px, a code panel's actions keep 28 with a 44px hit area.
  expect(css).toMatch(/@media \(pointer: coarse\) \{[^@]*:is\(\[data-clock\] > button, \[data-clock\] > \[data-slot\] > button\) \{\s*width: var\(--vesta-target, 44px\);/)
  expect(css).toMatch(/\[data-code-block-banner\] button::after \{\s*content: '';\s*position: absolute;\s*inset: calc\(\(var\(--vesta-h-28, 28px\) - var\(--vesta-target, 44px\)\) \/ 2\);/)
})
