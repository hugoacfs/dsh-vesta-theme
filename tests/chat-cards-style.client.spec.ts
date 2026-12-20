// @vitest-environment jsdom
/**
 * DSH's interactive cards in a chat, in Hearth (styles/chat-cards.css), read from the sheet and from the computed style
 * of markup that mirrors DSH's: the narrow yes has the accent, never a standing permission; a command keeps its lines;
 * nothing waits for a pointer to hover; the header's counts stay on one line; every target is full on touch.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/styles/chat-cards.css')
const code = sheet.replace(/\/\*[\s\S]*?\*\//g, '')

/** The declarations of the first rule whose selector list ends with `selector`. */
const rule = (selector: string) => {
  const start = code.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return code.slice(start, code.indexOf('}', start))
}

beforeAll(() => {
  const style = document.createElement('style')
  // jsdom applies @media blocks whatever their condition: the top-level rules only.
  style.textContent = code.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '')
  document.head.append(style)
})
afterEach(() => { document.body.innerHTML = '' })

const styleOf = (selector: string) => getComputedStyle(document.querySelector(selector)!)

it('gives the queue a rounded card and keeps the stack gap above the composer', () => {
  document.body.innerHTML = '<div class="hostDock" data-queue-dock><div id="queue-panel"></div></div><style>.hostDock { margin-block-end: -9px; }</style>'
  expect(styleOf('[data-queue-dock]').marginBlockEnd).toBe('0px')
  expect(styleOf('#queue-panel').borderRadius).toBe('var(--vesta-radius-md)')
  expect(rule('[data-queue-dock] > :first-child::after')).toContain('content: none;')
})

/** An approval as DSH draws it; `always` adds the standing permission a caller can offer. */
const approval = (always = false, detail = 'ls') => `
  <div class="h_root" data-approval-key="a:1" aria-busy="false"><div class="h_card">
    <div class="h_strip"><span class="_dot_1" data-state="warning"></span>Waiting for approval</div>
    <div class="h_body" data-approval-scroll="" tabindex="0" role="group">
      <div class="h_heading"><div class="h_headline">Allow?</div></div>
      <div class="h_command"><div data-slot="conversation.approval.detail">${detail}</div></div>
    </div>
    <div class="h_actionRow"><button class="_button_1 _outline_1 h_reject">Reject</button>
      <button id="once" class="_button_1 ${always ? '_outline_1' : '_primary_1'}">Allow once</button>
      ${always ? '<button id="always" class="_button_1 _primary_1">Always allow</button>' : ''}</div>
  </div></div>`

describe('an approval', () => {
  it('gives the accent to Allow once, with or without a standing permission beside it', () => {
    for (const always of [false, true]) {
      document.body.innerHTML = approval(always)
      expect(styleOf('#once').getPropertyValue('--cards-bg')).toBe('var(--vesta-accent)')
      expect(styleOf('.h_reject').getPropertyValue('--cards-bg')).toBe('var(--vesta-fill)')
    }
    expect(styleOf('#always').getPropertyValue('--cards-bg')).toBe('var(--vesta-fill)')
  })

  it('keeps a command\'s own lines and breaks between words', () => {
    document.body.innerHTML = approval()
    expect(styleOf('.h_command').whiteSpace).toBe('pre-wrap')
    expect(rule("[data-approval-key][aria-busy] [class$='_command']")).toMatch(/word-break: normal;[\s\S]*overflow-wrap: anywhere/)
  })

  it('draws no panel when there is no command or file to show', () => {
    document.body.innerHTML = approval(false, '')
    expect(styleOf('.h_command').display).toBe('none')
  })

  it('has no warning frame or band', () => {
    expect(rule("[data-plan-review-key] > section[aria-busy] > [class$='_strip']")).toContain('background: transparent')
    expect(code).not.toContain('--dsw-alias-state-warn')
  })
})

describe('what DSH keeps for a pointer is always there', () => {
  it('a blocked goal says why under itself', () => {
    expect(rule('[data-goal-bar] > div[title]::after')).toContain('content: attr(title)')
  })

  it('a file keeps its counts and its description', () => {
    document.body.innerHTML = `
      <div class="h_card" data-changed-files=""><button class="h_header"><span class="h_titles"><span class="h_stat"><span class="h_statCounts">+1</span><span class="h_previewHint">Preview</span></span></span></button></div>
      <div data-presented-files-row=""><div data-presented-file=""><button></button><span data-presented-description=""><span class="h_secondaryText">What</span><span class="h_previewHint">Preview</span></span></div></div>`
    expect(styleOf('.h_statCounts').display).toBe('inline-flex')
    expect(styleOf('.h_secondaryText').display).toBe('inline')
    for (const hint of document.querySelectorAll('.h_previewHint')) expect(getComputedStyle(hint).display).toBe('none')
  })

  it('plan mode shows its cross, and a skill its Inspect button', () => {
    document.body.innerHTML = `
      <div data-composer-card=""><div data-slot="conversation.input.plan"><span><button><span><svg class="h_restGlyph"></svg><svg class="h_hoverGlyph"></svg></span>Plan</button></span></div></div>
      <div data-step-process-content=""><div data-tool="skill" data-state="ok"><button class="h_inspectButton">Inspect</button></div></div>`
    expect(styleOf('.h_hoverGlyph').display).toBe('block')
    expect(styleOf('.h_hoverGlyph').order).toBe('2')
    expect(styleOf('.h_inspectButton').opacity).toBe('1')
  })
})

describe('the header\'s counts', () => {
  it('are one pill that never shrinks, showing the number, and take the mode label\'s room', () => {
    document.body.innerHTML = `
      <header><div data-slot="conversation.session.header.actions"><span id="mode"><svg></svg>Standard mode</span>
      <div id="jobs"><button aria-expanded="false"><span class="h_activitySlot"></span><span data-job-count="true">2 background jobs</span></button></div></div></header>`
    expect(styleOf('header button').flexShrink).toBe('0')
    expect(styleOf('[data-job-count]').width).toBe('2ch')
    expect(styleOf('[data-job-count]').overflowY).toBe('clip')
    expect(styleOf('#mode').display).toBe('none')
  })
})

describe('a question', () => {
  it('keeps a chosen row in the selection fill under a pointer', () => {
    expect(rule("[data-question-key] [data-option-row][data-option-row]:has(> button[aria-checked='true']):is(*, :hover)")).toContain('background: var(--vesta-fill)')
  })

  it('shows the tick over its box, and the counter only when there is more than one question', () => {
    expect(rule("[data-question-key] [class*='_checkbox'] > svg")).toContain('z-index: 1')
    document.body.innerHTML = `<div data-question-key="q"><section aria-labelledby="t"><footer>
      <div class="h_pager"><button disabled></button><span class="h_progress">1 / 1</span><button disabled></button></div></footer></section></div>`
    expect(styleOf('.h_pager').visibility).toBe('hidden')
    document.querySelector('button')!.disabled = false
    expect(styleOf('.h_pager').visibility).toBe('visible')
  })
})

describe('touch', () => {
  it('makes the cards\' controls full targets', () => {
    const coarse = code.slice(code.indexOf('@media (pointer: coarse) {'))
    expect(coarse.slice(0, coarse.indexOf('\n}\n'))).toMatch(/--cards-control: var\(--vesta-h-44\);\s*--cards-icon: var\(--vesta-h-44\);\s*--cards-row: var\(--vesta-h-44\);/)
  })
})

it('uses tokens only: no raw colours or type sizes, and no :has() inside :has()', () => {
  expect(code).not.toMatch(/#[0-9a-f]{3,8}\b(?![\w-]*['\]])/i)
  expect(code).not.toMatch(/font-size:\s*\d/)
  expect(code).not.toMatch(/:has\([^()]*(?:\([^()]*\)[^()]*)*:has\(/)
})

it('keeps the session panel subagent and sidebar targets separate on touch', () => {
  expect(rule("[data-session-panel-activities='subagents'] [data-activity-row]")).toContain('min-height: var(--vesta-h-36)')
  for (const target of ['[data-activity-row] > button', 'button[data-subagent-open-aside]']) {
    expect(code).toContain(`[data-session-panel-activities='subagents'] ${target}`)
  }
  expect(rule('button[data-subagent-open-aside]')).toContain('min-height: var(--vesta-h-44)')
})
