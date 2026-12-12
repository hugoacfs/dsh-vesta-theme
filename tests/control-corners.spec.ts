/** Controls are rounded squares, not circles or capsules: the icon buttons, the phone's New chat and back buttons, the mark choices, the kit's
 * pill buttons and chips. Labels (badges), status dots, the logo and switches stay round. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
/** The declarations of one rule, by its exact selector. */
const rule = (sheet: string, selector: string) => {
  const start = sheet.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(start, sheet.indexOf('}', start))
}

describe('the theme\'s controls', () => {
  it('are rounded squares about 30% of their size', () => {
    expect(rule(read('src/client/kit/Button.module.css'), '.iconButton')).toMatch(/border-radius: 30%;/)
    expect(rule(read('src/client/chats/ChatList.module.css'), '\n.rowTile')).toMatch(/border-radius: 30%;/)
    expect(rule(read('src/client/frame/Frame.module.css'), '.back')).toMatch(/border-radius: 30%;/)
    expect(rule(read('src/client/custom/ThemeRow.module.css'), '.markChoice,\n.addMark')).toMatch(/border-radius: 30%;/)
  })

  it('include the kit\'s pill buttons and chips, but not its badges', () => {
    const pill = read('src/client/kit/Pill.module.css')
    expect(rule(pill, '.pill')).toMatch(/border-radius: var\(--vesta-radius-control/)
    expect(rule(pill, '.chip')).toMatch(/border-radius: var\(--vesta-radius-control/)
    expect(rule(pill, '.badge')).toMatch(/border-radius: 999px;/)
    expect(rule(read('src/client/kit/Button.module.css'), '.pill')).not.toMatch(/999px/)
  })

  it('reach other plugins\' buttons: the browser agent\'s bridge row and DSH\'s small views button', () => {
    expect(rule(read('src/styles/settings.css'), '.dshBridgeAddressCopy')).toMatch(/var\(--vesta-radius-control\)/)
    expect(read('src/styles/conversation.css')).toMatch(/button\[aria-label='More conversation views'\]\[aria-haspopup='menu'\] \{\n  border-radius: 7px;/)
  })
})

describe('the timeline and the to-do bar', () => {
  it('draw the step dots and the turn\'s state dot as rounded squares', () => {
    expect(read('src/styles/conversation.css')).toMatch(/height: 22px;\n  margin-right: 8px;\n  \/\*[^*]*\*\/\n  border-radius: 30%;/)
    expect(rule(read('src/client/kit/Controls.module.css'), '.dot')).toMatch(/border-radius: 30%;/)
  })

  it('give the collapsed to-do bar the row corner, not a capsule', () => {
    expect(read('src/styles/conversation.css')).toMatch(/section\[data-testid='todo-panel'\]:has\(button\[aria-expanded='false'\]\) \{\n  border-radius: var\(--dsw-radius-md, 12px\);/)
  })
})

describe('the statistics under the composer', () => {
  it('keep only their icons below 560px of composer width, like the band\'s pills', () => {
    const sheet = read('src/styles/conversation.css')
    expect(sheet).toMatch(/\[data-composer-dock\]\[data-composer-dock\]\[data-composer-dock\]\[data-composer-dock\] \{\n  container-type: inline-size;/)
    expect(sheet).toMatch(/@container \(max-width: 560px\) \{\n  \[data-composer-dock\] \[data-composer-stat\] > :is\(button, span\) > span,\n  \[data-composer-dock\] > span > button\[aria-haspopup='dialog'\] > span \{\n    display: none;/)
  })
})

describe('the environment badge', () => {
  it('keeps a two-word badge on one line beside the name, cutting only a long one short', () => {
    const list = read('src/client/chats/ChatList.module.css')
    expect(rule(list, '.badge')).toMatch(/white-space: nowrap;/)
    expect(rule(list, '.badge')).toMatch(/text-overflow: ellipsis;/)
    expect(rule(list, '.brandName')).toMatch(/white-space: nowrap;/)
    // Desktop's hidden bar title takes no room (or gap) from the brand.
    expect(rule(list, '.list:not([data-phone]) .barTitle')).toMatch(/display: none;/)
  })
})

describe('the buttons along the top', () => {
  it('are one size: the chat header\'s right-hand buttons take the theme\'s 36px with an 18px icon, on the same line', () => {
    const css = read('src/styles/conversation.css')
    const at = css.indexOf("[data-slot='conversation.session.header'] :is([data-conversation-header-corner] button, button[data-context-menu-trigger]) {")
    expect(at).toBeGreaterThan(-1)
    const block = css.slice(at, css.indexOf('}', at))
    for (const d of ['width: 36px;', 'height: 36px;', 'margin-block: -3px;', 'border-radius: 30%;']) expect(block).toContain(d)
    expect(css).toMatch(/button\[data-context-menu-trigger\]\) svg \{\s*width: 18px;\s*height: 18px;/)
    const frame = read('src/client/frame/Frame.module.css')
    expect(rule(frame, '.leading')).toMatch(/top: 7px;/)
    // The title clears both 36px buttons on the left.
    expect(rule(frame, '.frame:not([data-vesta-phone]):not([data-sidebar-open])')).toMatch(/--dsh-frame-leading-clearance: 104px;/)
  })
})
