// @vitest-environment jsdom
/** The live card's look: the working card carries the circling light, and DSH's running line is kept for screen readers only. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, expect, it } from 'vitest'

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  document.head.append(style)
})

it('never shows DSH\'s running line ("Deep diving"), with the live card or before it, but keeps it for screen readers', () => {
  for (const markup of ['<div data-step-process="true" data-vesta-live=""></div>', '<div data-step-process="true"></div>', '']) {
    document.body.innerHTML = `${markup}<div data-chat-running="" id="line"><span role="status">Deep diving</span></div>`
    const line = getComputedStyle(document.getElementById('line')!)
    expect(line.position).toBe('absolute')
    expect(line.clipPath).toBe('inset(50%)')
    expect(line.display).not.toBe('none')
  }
})

it('sets the live row off from the steps, its speed hidden until text streams', () => {
  document.body.innerHTML = '<div data-step-process="true" data-vesta-live=""><div data-vesta-live-row=""><span data-live-meta><span data-live-speed id="speed"></span></span></div></div>'
  expect(getComputedStyle(document.querySelector('[data-vesta-live-row]')!).marginTop).toBe('6px')
  expect(getComputedStyle(document.getElementById('speed')!).opacity).toBe('0')
})

it('leaves a gap before the first pending steering bubble below the hidden running line', () => {
  document.body.innerHTML = '<div data-chat-flow><div data-chat-running></div><div data-pending-steering id="first"></div><div data-pending-steering id="second"></div></div>'
  const gap = (id: string) => getComputedStyle(document.getElementById(id)!).getPropertyValue('--dsh-chat-flow-gap')
  expect(gap('first')).toBe('var(--vesta-space-12)')
  expect(gap('second')).toBe('')
})

it('rings the running step\'s circle in amber and lets it glow', () => {
  document.body.innerHTML = '<div data-step-process-content><div data-state="running"><div data-disclosure-row><span id="step-icon"></span></div></div></div>'
  expect(getComputedStyle(document.getElementById('step-icon')!).boxShadow).toBe('inset 0 0 0 1.5px var(--vesta-accent-ink), inset 0 0 0 calc(var(--vesta-step-dot) / 2) var(--vesta-glow), 0 0 0 4px var(--vesta-glow)')
})

it('cools a finished step to its kind\'s calm tint, never amber; live work stays amber, errors red', () => {
  document.body.innerHTML = `<div data-step-process-content>
    <div data-chat-flow-kind="tool-call" data-vesta-kind="search"><div data-state="ok"><div data-disclosure-row id="ok-row"><span id="ok"></span></div></div></div>
    <div data-chat-flow-kind="tool-call"><div data-state="running"><div data-disclosure-row id="live-row"><span id="live"></span></div></div></div>
    <div data-chat-flow-kind="tool-call"><div data-state="error"><div data-disclosure-row><span id="error"></span></div></div></div></div>`
  const style = (id: string) => getComputedStyle(document.getElementById(id)!)
  expect(style('ok').color).toBe('var(--vesta-label-2)')
  expect(style('ok').boxShadow).toBe('inset 0 0 0 0 transparent, inset 0 0 0 calc(var(--vesta-step-dot) / 2) var(--vesta-step-tint), 0 0 0 0 transparent')
  expect(style('live').color).toBe('var(--vesta-accent-ink)')
  expect(style('live-row').color).toBe('var(--vesta-accent-text)')
  expect(style('ok-row').color).toBe('var(--vesta-label-1)')
  expect(style('error').color).toBe('var(--vesta-error)')
  // The change from live to finished crossfades over the long duration (circle and title).
  expect(style('ok').transition).toContain('var(--vesta-dur-linger)')
  expect(style('ok-row').transition).toContain('var(--vesta-dur-linger)')
})

it('folds the live row away while the card settles, instead of cutting it', () => {
  document.body.innerHTML = '<div data-step-process="true" data-vesta-live="" data-vesta-settling=""><div data-vesta-live-row="" id="row"></div></div>'
  const row = getComputedStyle(document.getElementById('row')!)
  expect([row.maxHeight, row.opacity, parseFloat(row.paddingTop)]).toEqual(['0px', '0', 0])
})

it('tints the working card from the live mark, and drops the tint with the light when it settles', () => {
  document.body.innerHTML = `<div data-step-process data-vesta-live id="live"></div><div data-step-process data-vesta-live data-vesta-settling id="settling"></div>`
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  expect(css).toMatch(/\[data-step-process\]\[data-vesta-live\]:not\(\[data-vesta-settling\]\) \{\s*background: var\(--vesta-accent-soft\);/)
  expect(css).not.toContain(':has(~ [data-chat-running])')
})

it('keeps the first glyph of the live words clear of the clip', () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  expect(css).toMatch(/\[data-vesta-live-row\] \[data-live-words\] \{[^}]*padding-left: var\(--vesta-space-2\);[^}]*overflow: hidden;/)
})

it('sets the step rows in callout type over a quiet detail line, their tags in caption, and the turn\'s line as a chip', () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  expect(css).toMatch(/\[data-chat-flow-kind='compaction'\] button\) \{\s*color: var\(--vesta-label-1\);\s*\/\*[^*]*\*\/\s*font-size: var\(--vesta-fs-callout\);/)
  expect(css).toMatch(/\[data-tone\] \{\s*font-size: var\(--vesta-fs-caption\);/)
  const header = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/conversation/TurnHeader.module.css'), 'utf8')
  // A desktop control: 32px tall, the control corner, the surface with the hairline finish, subhead type at 500.
  expect(header).toMatch(/\.header \{[^}]*display: inline-flex;[^}]*height: 32px;[^}]*border-radius: var\(--vesta-radius-control\);[^}]*background: var\(--vesta-surface\);[^}]*box-shadow: inset 0 0 0 var\(--vesta-hairline, 1px\)[^}]*font-size: var\(--vesta-fs-subhead\);[^}]*font-weight: 500;/)
})

it('draws a tool\'s output as a mono panel like her code blocks: the code edge, a header on a hairline, copy always shown', () => {
  document.body.innerHTML = `<div data-step-process-content><div data-chat-flow-kind="tool-call"><div data-open><div data-disclosure-header></div>
    <div id="panel"><div data-read><div data-code-block-banner id="banner"><div></div><div><button id="copy">Copy</button></div></div><div></div></div></div></div></div></div>`
  const style = (id: string) => getComputedStyle(document.getElementById(id)!)
  expect(style('panel').boxShadow).toBe('0 0 0 1px var(--vesta-code-edge)')
  expect(style('panel').borderRadius).toBe('var(--vesta-radius-lg)')
  expect(document.getElementById('banner')).not.toBeNull()
  expect(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')).toMatch(/\[data-search\] > \[data-code-block-banner\]\) \{\s*box-sizing: border-box;\s*min-height: var\(--vesta-target\);\s*border-bottom: 1px solid var\(--vesta-code-edge\);/)
  expect(style('copy').opacity).toBe('1')
  expect(style('copy').visibility).toBe('visible')
})

it('keeps Bash announcements hidden and styles only the disclosure icon or legacy glyph', () => {
  for (const state of ['running', 'preparing', 'error', 'stopped']) {
    document.body.innerHTML = `<div data-step-process-content>
      <div data-variant="bash" data-state="${state}"><span id="status">Running</span>
        <div data-disclosure-row><span id="glyph"><svg></svg></span></div>
      </div>
      <div data-variant="bash"><span id="legacy"><svg></svg></span></div>
    </div>`
    expect(getComputedStyle(document.getElementById('status')!).position).not.toBe('relative')
    for (const id of ['glyph', 'legacy']) expect(getComputedStyle(document.getElementById(id)!).display).toBe('inline-grid')
  }
})

it('wraps the checkpoint text without revealing the hidden preview action', () => {
  for (const kind of ['compaction', 'manual-compaction']) {
    document.body.innerHTML = `<div data-chat-flow-kind="${kind}"><button data-compaction-seq="1">
      <span></span><span>Context compacted</span><span aria-hidden="true"></span><span id="detail">History</span>
      <span id="action" style="position:absolute">View summary</span></button></div>`
    expect(getComputedStyle(document.querySelector('button')!).height).toBe('auto')
    expect(getComputedStyle(document.getElementById('detail')!).whiteSpace).toBe('normal')
    expect(getComputedStyle(document.getElementById('action')!).position).toBe('absolute')
  }
})

it('keeps terminal details readable and the retry disclosure separate from its status text', () => {
  document.body.innerHTML = `
    <div data-chat-flow-kind="model-retry"><div data-retry-row>
      <span role="status">Retrying</span><div data-disclosure-row role="button" aria-expanded="false">Retry details</div>
    </div></div>
    <div data-chat-flow-kind="turn-error"><div role="status" id="failure">
      <span data-state="error" aria-hidden="true"></span>
      <div><span>Turn failed</span><span>Connection unavailable</span></div><code>TRANSPORT</code>
    </div></div>`
  expect(getComputedStyle(document.querySelector('[data-disclosure-row]')!).minHeight).toBe('32px')
  expect(getComputedStyle(document.getElementById('failure')!).display).toBe('grid')
  expect(getComputedStyle(document.querySelector('code')!).overflowWrap).toBe('anywhere')
})
