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

it('draws the views as the kit\'s segmented control: a fill track, 32px views, the one in use raised and edged', () => {
  document.body.innerHTML = header
  const view = getComputedStyle(document.getElementById('on')!)
  expect([view.height, view.borderRadius]).toEqual(['var(--vesta-h-32, 32px)', 'calc(var(--vesta-radius-md) - var(--vesta-space-2))'])
  // Subhead 13/16 at 500, the one in use 600; 8 between a view's icon and label.
  expect(css).toMatch(/\[data-conversation-tabs\] > \[role='tab'\] \{[^}]*gap: var\(--vesta-space-8\);[^}]*line-height: var\(--vesta-space-16\);[^}]*font-weight: 500;/)
  // DSH shows as many views as fit floor((row - 48) / 120): the row keeps room for three.
  expect(css).toMatch(/\[data-slot='conversation\.session\.header'\] > :has\(> \[data-conversation-tabs\]\) \{[^}]*width: min\(408px, 100%\);/)
  // The kit's segmented control: a fill track round the views and the chevron, the view in use one grey step up with
  // the control edge (3:1 in Light), no accent dot, no glass.
  expect(view.background).toBe('var(--vesta-selected)')
  expect(view.boxShadow).toBe('inset 0 0 0 1px var(--vesta-control-edge), 0 1px 3px rgba(0, 0, 0, 0.12)')
  expect(view.fontWeight).toBe('600')
  expect(css).not.toContain("[aria-selected='true']::before")
  const capsule = css.slice(css.indexOf("[data-slot='conversation.session.header'] > :has(> [data-conversation-tabs]) > * {"))
  const rule = capsule.slice(0, capsule.indexOf('}'))
  expect(rule).toContain('background: var(--vesta-fill);')
  expect(rule).toContain('padding: var(--vesta-space-2);')
  // The track's two pieces (the views, the chevron) round only their outer ends, so they read as one control.
  expect(css).toMatch(/> :has\(> \[data-conversation-tabs\]\) > :first-child \{\s*border-start-start-radius: var\(--vesta-radius-md\);\s*border-end-start-radius: var\(--vesta-radius-md\);/)
  expect(css).toMatch(/> :has\(> \[data-conversation-tabs\]\) > :last-child \{\s*border-start-end-radius: var\(--vesta-radius-md\);\s*border-end-end-radius: var\(--vesta-radius-md\);/)
  expect(rule).not.toContain('backdrop-filter')
})

it('lets the header actions receive clicks through the empty sides of the views row', () => {
  document.body.innerHTML = header
  expect(getComputedStyle(document.getElementById('views')!).pointerEvents).toBe('none')
  expect(getComputedStyle(document.getElementById('tablist')!).pointerEvents).toBe('auto')
})

it('opens the views menu from a chevron, so the header has one "⋯" (More actions)', () => {
  document.body.innerHTML = header
  const more = document.getElementById('more')!
  more.innerHTML = '<svg id="glyph"></svg>'
  expect(getComputedStyle(document.getElementById('glyph')!).display).toBe('none')
  // The caret (a mask in the label colour; jsdom computes no pseudo-elements, so the rule is read).
  expect(css).toMatch(/button\[aria-label='More conversation views'\]\[aria-haspopup='menu'\]::before \{[^}]*mask: url\("data:image\/svg\+xml,[^"]*M213\.66,101\.66/)
})

it('sets the chat title as a 17px semibold headline, on desktop and the phone alike', () => {
  document.body.innerHTML = `<div data-slot="conversation.session.header"><div><div><nav><span><span id="title">Title</span></span></nav></div></div></div>`
  const title = getComputedStyle(document.getElementById('title')!)
  expect([title.fontSize, title.fontWeight, title.color]).toEqual(['var(--vesta-fs-headline)', '600', 'var(--vesta-label-1)'])
  // The folder crumb before it is set at the same size, so the two read as one line.
  const crumb = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/chats/FolderCrumb.module.css'), 'utf8')
  expect(crumb).toMatch(/\.folder \{[^}]*font-size: var\(--vesta-fs-headline\);/)
})

it('makes the phone header one row: back, title, more (views and the panel move into more)', () => {
  const at = css.indexOf('@media (max-width: 600px) {\n  header[data-window-drag]')
  expect(at).toBeGreaterThan(-1)
  const block = css.slice(at, css.indexOf('\n}\n', at))
  expect(block).toMatch(/grid-template-columns: auto minmax\(0, 1fr\) auto auto auto;/)
  // DSH's title row gives up its box, so the title, the capsule and the buttons share the header's one row.
  expect(block).toMatch(/> :first-child \{\s*display: contents;/)
  expect(block).toMatch(/> :has\(> \[data-conversation-tabs\]\) \{\s*grid-row: 1;\s*grid-column: 3;\s*width: auto;/)
  // The title starts after the frame's back button (the chevron sat on it).
  expect(block).toMatch(/grid-column: 2;\s*container-type: inline-size;\s*margin-inline-start: max\(0px, calc\(var\(--dsh-frame-leading-clearance/)
  // With Chat in use and alone on show the capsule steps aside; the panel toggle is gone (both are rows of More actions).
  expect(block).toMatch(/:has\(> \[data-conversation-tabs\] > \[role='tab'\]\[aria-selected='true'\]:only-child\) \{\s*display: none;/)
  expect(block).toMatch(/\[data-conversation-header-corner\] \{\s*display: none;/)
})

it('centres the capsule on the title\'s line on a wide header and keeps the title clear of it, without nesting :has()', () => {
  expect(css).toMatch(/@container \(min-width: 720px\) \{\s*\[data-slot='conversation\.session\.header'\] > :has\(> \[data-conversation-tabs\]\) \{\s*position: absolute;/)
  // On the bar's middle line (24px of the frame's 48px bar), where the title and the buttons sit.
  expect(css).toMatch(/top: calc\(var\(--vesta-bar-height, 48px\) \/ 2\);[\s\S]{0,80}transform: translate\(-50%, -50%\);/)
  expect(css).toContain("[data-slot='conversation.session.header']:has(> * > [data-conversation-tabs]) > :first-child > :first-child")
  // A :has() inside a :has() is dropped whole by browsers (AGENTS.md, CSS traps).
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

it('desktop: starts the chat\'s title on the conversation column\'s left edge, or after the top-left controls', () => {
  // A registered length, so the header's cqw is resolved on the title row and the cluster inherits a plain length.
  expect(css).toMatch(/@property --vesta-title-start \{\s*syntax: '<length>';\s*inherits: true;/)
  expect(css).toContain("[data-vesta-shell]:not([data-vesta-phone]) [data-slot='conversation.session.header'] > :first-child {\n  --vesta-column-start: max(0px, calc((100cqw - var(--vesta-column, clamp(680px, calc((100cqw + var(--vesta-space-48)) * 0.64), 920px))) / 2));")
  expect(css).toMatch(/--vesta-title-start: max\(var\(--vesta-column-start\), calc\(var\(--dsh-frame-leading-clearance, 0px\) - var\(--vesta-space-20\)\)\);\s*box-sizing: border-box;\s*padding-inline-start: var\(--vesta-title-start\);/)
  // The title keeps clear of the centred views: its room shrinks by half of where it starts.
  expect(css).toContain('max-width: calc(50% - var(--vesta-views-half) - var(--vesta-title-start, var(--dsh-frame-leading-clearance, 0px)) / 2);')
  expect(css).toMatch(/:has\(\[data-conversation-tabs\] > \[role='tab'\]:nth-child\(3\)\) \{\s*--vesta-views-half: 172px;/)
  // The title: the headline, 17/24 at 600, -0.004em.
  expect(css).toMatch(/nav > span:last-of-type:not\(:has\(\[data-subagent-action\]\)\) > span:first-child \{\s*overflow: hidden;\s*color: var\(--vesta-label-1\);\s*font-weight: 600;\s*letter-spacing: -0\.004em;\s*text-overflow: ellipsis;\s*white-space: nowrap;/)
})

it('keeps the title clear of the capsule whatever the folder crumb before it measures', () => {
  // The room is measured back from the end of the title's row, not from a guess at the crumb's width. Half the header is
  // resolved on the title row: inside it, cqw is that row's own width (DSH makes it a size container).
  expect(css).toMatch(/@property --vesta-header-half \{\s*syntax: '<length>';/)
  expect(css).toMatch(/> :first-child \{\s*--vesta-column-start:[^;]*;\s*--vesta-header-half: 50cqw;/)
  expect(css).toMatch(/header:has\(\[data-vesta-folder-crumb\]\)[^{]*\{\s*max-width: max\(0px, calc\(100% - var\(--vesta-header-half\) \+ var\(--vesta-space-4\) - var\(--vesta-views-half\)\)\);/)
})

it('wraps the preset as a whole in direct and wrapped action slots', () => {
  for (const wrapped of [false, true]) {
    const label = '<span id="preset"><svg></svg>Standard mode</span>'
    document.body.innerHTML = `<div data-slot="conversation.session.header.actions">${wrapped ? `<div data-slot-item>${label}</div>` : label}</div>`
    expect(getComputedStyle(document.getElementById('preset')!).flexWrap).toBe('wrap')
  }
})
