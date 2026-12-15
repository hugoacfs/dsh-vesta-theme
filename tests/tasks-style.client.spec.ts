// @vitest-environment jsdom
/**
 * DSH's Tasks page in Hearth, read from
 * styles/tasks.css and, where the selectors allow it, from the computed style of markup that mirrors ui-schedule's
 * TaskManagerPage: the kit's segmented control for the status filter and the task views, the field family for search
 * and the form, one grouped list for the tasks, the interval's arrows always in sight, Save's amber only while there is
 * something to save, the rule menus as bottom sheets on the phone, and a destructive confirmation.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/styles/tasks.css')
const code = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
const PAGE = "section[data-testid='task-manager-page'][aria-label]"
const TASK = "aside[aria-label]:has(> [class*='_detailTabsBar'])"
const MENU = "body > [role='menu']:has(> [class*='_viewport'] > [class*='_itemWrap'])"

/** The declarations of the first rule whose selector list ends with `selector`. */
const rule = (selector: string, from = code) => {
  const start = from.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return from.slice(start, from.indexOf('}', start))
}
/** The text of one @media block, by its condition. */
const media = (condition: string) => {
  const start = code.indexOf(`@media ${condition} {`)
  if (start < 0) throw new Error(`no @media ${condition}`)
  return code.slice(start, code.indexOf('\n}\n', start))
}

beforeAll(() => {
  const style = document.createElement('style')
  // jsdom's selector engine cannot read :has(); the page rules it can read are enough for the computed checks.
  style.textContent = code
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

describe('the theme loads the sheet', () => {
  it('injects tasks.css with the conversation part\'s other sheets', () => {
    const part = read('src/client/conversation/index.ts')
    expect(part).toContain("import tasks from '../../styles/tasks.css?inline'")
    expect(part).toContain("['tasks.css', tasks]")
  })
})

describe('the page', () => {
  it('titles the page with the display step in the rounded face, as "Chats" and Settings', () => {
    const title = rule(`${PAGE} [class*='_pageHeading'] h1`)
    expect(title).toContain('font-family: var(--vesta-font-rounded, var(--vesta-font-display));')
    expect(title).toContain('font-size: var(--vesta-fs-display);')
    expect(title).toContain('font-weight: var(--vesta-fw-display);')
  })

  it('draws the status filter as the kit\'s segmented control: the one in use raised, edged and 600, never the accent', () => {
    document.body.innerHTML = `<section data-testid="task-manager-page" aria-label="Automation tasks"><div class="x_filterTabs" role="group"><button aria-pressed="true" id="on">Enabled</button><button aria-pressed="false" id="off">Paused</button></div></section>`
    const on = getComputedStyle(document.getElementById('on')!)
    expect(on.fontWeight).toBe('var(--vesta-fw-semibold)')
    expect(on.color).toBe('var(--vesta-label-1)')
    const selected = rule(`${PAGE} [class*='_filterTabs'] > button[aria-pressed='true']`)
    expect(selected).toContain('background: var(--vesta-selected);')
    expect(selected).toContain('inset 0 0 0 1px var(--vesta-control-edge)')
    expect(getComputedStyle(document.getElementById('off')!).color).toBe('var(--vesta-label-2)')
    expect(rule(`${PAGE} [class*='_filterTabs']`)).toContain('background: var(--vesta-fill);')
    expect(code).not.toMatch(/_filterTabs[^{]*\{[^}]*accent/)
  })

  it('makes the filter span the column on the phone, its segments sharing the width', () => {
    expect(code).toMatch(/\[class\*='_filterTabs'\] > button \{\s*flex: 1 1 0;/)
  })

  it('puts search in the field family: the raised fill, the finish, the accent hairline and glow on focus', () => {
    expect(rule(`${PAGE} [class*='_searchField']`)).toContain('background: var(--vesta-raised);')
    expect(rule(`${PAGE} [class*='_searchField']`)).toContain('box-shadow: var(--tasks-finish);')
    expect(rule(`${PAGE} [class*='_searchField']:focus-within`)).toContain('box-shadow: var(--tasks-field-focus);')
  })

  it('lists the tasks as one inset grouped list, a hairline between rows, the open task in the selection fill', () => {
    const list = rule(`${PAGE} ul[class*='_listRows']`)
    expect(list).toContain('background: var(--vesta-surface);')
    expect(list).toContain('box-shadow: var(--tasks-finish);')
    expect(list).toContain('border-radius: var(--vesta-radius-lg);')
    expect(rule(`${PAGE} ul[class*='_listRows'] > li + li::before`)).toContain('height: var(--vesta-hairline);')
    expect(rule(`${PAGE} ul[class*='_listRows'] > li > button[aria-expanded='true']`)).toContain('background: var(--vesta-selection);')
    // Rows answer a press with the wash, not the press scale.
    expect(rule(`${PAGE} ul[class*='_listRows'] > li > button:active`)).toContain('transform: none;')
  })

  it('shows a paused or ended task\'s status as a neutral badge', () => {
    const badge = rule(`${PAGE} ul[class*='_listRows'] > li > button[class*='_endedRow'] [class*='_rowSummary'] > [class*='_metadata']:first-child`)
    expect(badge).toContain('background: var(--vesta-fill);')
    expect(badge).toContain('font-weight: var(--vesta-fw-semibold);')
  })

  it('keeps a date and its distance whole when a row\'s schedule wraps', () => {
    expect(rule(`${PAGE} [class*='_rowSummary'] :is(time, [class*='_nextRunRelative'])`)).toContain('white-space: nowrap;')
  })
})

describe('the task', () => {
  it('draws Rules and Records as the chat header\'s views (the segmented control)', () => {
    expect(rule(`${TASK} [role='tablist']`)).toContain('background: var(--vesta-fill);')
    const selected = rule(`${TASK} [role='tablist'] > [role='tab'][aria-selected='true']`)
    expect(selected).toContain('background: var(--vesta-selected);')
    expect(selected).toContain('font-weight: var(--vesta-fw-semibold);')
    // DSH's accent underline goes.
    expect(rule(`${TASK} [role='tablist'] > [role='tab']::after`)).toContain('content: none;')
  })

  it('captions each field with the overline and draws the name and instruction in the field family', () => {
    expect(rule(`${TASK} [class*='_editorField']`)).toContain('text-transform: uppercase;')
    expect(rule(`${TASK} [class*='_editorField'] > span:has(> input)`)).toContain('background: var(--vesta-raised);')
    expect(rule(`${TASK} textarea[class*='_instruction']:focus`)).toContain('box-shadow: var(--tasks-field-focus);')
  })

  it('groups the rule rows into one card with hairlines inset from the left', () => {
    expect(rule(`${TASK} [class*='_ruleRows']`)).toContain('background: var(--vesta-surface);')
    expect(rule(`${TASK} [class*='_ruleRows'] > * + *`)).toContain('background-size: calc(100% - var(--vesta-space-16)) var(--vesta-hairline);')
  })

  it('shows the interval\'s arrows at all times (DSH shows them only under the pointer)', () => {
    expect(rule(`${TASK} [class*='_ruleIntervalArrows']`)).toContain('opacity: 1;')
  })

  it('draws the date and the time as filled value pills and the weekdays as toggle pills sharing one line', () => {
    expect(rule(`${TASK} [class*='_ruleRows'] button[class*='_pickerTrigger']`)).toContain('background: var(--vesta-fill);')
    expect(rule(`${TASK} [class*='_ruleWeekdays']`)).toContain('flex-wrap: nowrap;')
    expect(rule(`${TASK} [class*='_ruleWeekdays'] > button[aria-pressed='true']`)).toContain('background: var(--vesta-selected);')
  })

  it('draws the linked chat as a filled pill, not DSH\'s outline, ending in an ellipsis before its chevron', () => {
    const at = code.indexOf(`${TASK} [class*='_hostSessionFooter'] > button,`)
    const pill = code.slice(at, code.indexOf('}', at))
    expect(at).toBeGreaterThan(0)
    expect(pill).toContain('background-color: var(--vesta-fill);')
    expect(pill).toContain('--dsh-button-outline-color: transparent;')
    expect(rule(`${TASK} > [class*='_hostSessionFooter'] > button`)).toContain('text-overflow: ellipsis;')
  })

  it('keeps Save\'s amber for when there is something to save', () => {
    expect(rule(`${TASK} > [class*='_saveFooter'] > button[class*='_primary']`)).toContain('background-color: var(--vesta-accent);')
    const idle = rule(`${TASK} > [class*='_saveFooter'] > button[class*='_primary']:disabled`)
    expect(idle).toContain('background-color: var(--vesta-fill);')
  })

  it('dims the form while DSH disables it, but not for a request of a moment (editorHeld)', () => {
    expect(code).toContain(`${TASK} fieldset[class*='_taskEditor']:disabled:not([class*='_editorHeld'])`)
  })
})

describe('what the page opens', () => {
  it('puts the rule menus in the theme\'s menu card', () => {
    const card = rule(MENU)
    expect(card).toContain('background: var(--vesta-raised);')
    expect(card).toContain('box-shadow: var(--tasks-finish), var(--vesta-shadow-menu);')
    expect(rule(`${MENU} [role='menuitem'][class*='_selected']`)).toContain('font-weight: var(--vesta-fw-semibold);')
  })

  it('raises the rule menus as bottom sheets on the phone, full width, with a grabber', () => {
    const phone = code.slice(code.lastIndexOf('@media (max-width: 767.98px) {'))
    const sheetRule = rule(`body:has([data-vesta-phone]) > [role='menu']:has(> [class*='_viewport'] > [class*='_itemWrap'])`, phone)
    expect(sheetRule).toContain('inset: auto 0 0 0 !important;')
    expect(sheetRule).toContain('justify-self: stretch !important;')
    expect(rule(`body:has([data-vesta-phone]) > [role='menu']:has(> [class*='_viewport'] > [class*='_itemWrap'])::before`, phone)).toContain('width: 36px;')
  })

  it('gives the confirming button of a confirmation the destructive fill and Cancel the secondary', () => {
    expect(rule("[role='dialog'][class*='_confirmDialog'] [class*='_confirmActions'] > button:last-child")).toContain('background-color: var(--vesta-danger-fill);')
    expect(rule("[role='dialog'][class*='_confirmDialog'] [class*='_confirmActions'] > button")).toContain('background-color: var(--vesta-fill);')
  })
})

describe('the rules every sheet keeps', () => {
  it('gives every control on the page the one focus ring', () => {
    expect(code).toMatch(/:is\(button, \[role='tab'\], \[role='option'\], \[role='gridcell'\]\):focus-visible \{\s*outline: var\(--vesta-focus-width\) solid var\(--vesta-focus\);/)
  })

  it('hides nothing behind hover: no rule shows a control only under the pointer', () => {
    const hover = [...code.matchAll(/@media \(hover: hover\) \{([\s\S]*?)\n\}/g)].map(m => m[1]!).join('\n')
    expect(hover).not.toMatch(/opacity: 1|visibility: visible|display: (?!none)/)
  })

  it('stops motion under reduced motion', () => {
    const reduced = media('(prefers-reduced-motion: reduce)')
    expect(reduced).toContain('transition: none !important;')
    expect(reduced).toContain('animation: vesta-menu-fade')
  })

  it('reads colours and sizes from tokens only', () => {
    expect(code).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(code).not.toMatch(/font-size:\s*\d/)
    expect(code).not.toMatch(/\d+m?s\b(?![\w-])/)
  })
})
