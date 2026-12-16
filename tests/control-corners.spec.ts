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
    // The kit's icon button takes its corner from the radius scale (8 at 28 and 32, 12 at 36 and 44).
    expect(rule(read('src/client/kit/Button.module.css'), '.iconButton')).toMatch(/border-radius: var\(--_r, var\(--vesta-radius-sm\)\);/)
    expect(rule(read('src/client/chats/ChatList.module.css'), '\n.rowTile')).toMatch(/border-radius: 30%;/)
    // The frame's back button: a 44 target on the scale's corner for that size.
    expect(rule(read('src/client/frame/Frame.module.css'), '.back')).toMatch(/border-radius: var\(--vesta-radius-md\);/)
    expect(rule(read('src/client/custom/ThemeRow.module.css'), '.markChoice,\n.addMark')).toMatch(/border-radius: 30%;/)
  })

  it('include the kit\'s pill buttons and chips, but not its badges', () => {
    const pill = read('src/client/kit/Pill.module.css')
    expect(rule(pill, '.pill,\n.chip')).toMatch(/border-radius: var\(--vesta-radius-control/)
    expect(rule(pill, '.badge')).toMatch(/border-radius: var\(--vesta-radius-full\);/)
    expect(rule(read('src/client/kit/Button.module.css'), '.pill')).not.toMatch(/999px/)
  })

  it('reach other plugins\' buttons: the browser agent\'s bridge row and DSH\'s small views button', () => {
    expect(rule(read('src/styles/settings.css'), '.dshBridgeAddressCopy')).toMatch(/var\(--vesta-radius-control\)/)
    expect(read('src/styles/conversation.css')).toMatch(/button\[aria-label='More conversation views'\]\[aria-haspopup='menu'\] \{\n  width: var\(--vesta-h-32, 32px\);\n  height: var\(--vesta-h-32, 32px\);\n  min-height: var\(--vesta-h-32, 32px\);\n  margin: 0;\n  padding: 0;\n  border-radius: calc\(var\(--vesta-radius-md\) - var\(--vesta-space-2\)\);/)
  })
})

describe('the timeline and the to-do bar', () => {
  it('draw the step icons in circles the dense control height, the kit\'s state dot as a rounded square', () => {
    const sheet = read('src/styles/conversation.css')
    expect(sheet).toMatch(/--vesta-step-dot: 28px;/)
    expect(sheet).toMatch(/height: var\(--vesta-step-dot\);\n  margin-right: var\(--vesta-step-gap\);\n  border-radius: var\(--vesta-radius-full\);/)
    expect(rule(read('src/client/kit/Controls.module.css'), '.dot')).toMatch(/border-radius: var\(--vesta-radius-sm\);/)
  })

  it('give the collapsed to-do bar the row corner, not a capsule', () => {
    expect(read('src/styles/conversation.css')).toMatch(/section\[data-testid='todo-panel'\]:has\(button\[aria-expanded='false'\]\) \{\n  border-radius: var\(--dsw-radius-md, 12px\);/)
  })
})

describe('the statistics under the composer', () => {
  it('keep their words at every width (no reading goes down to an icon whose figure waits for a tooltip)', () => {
    const sheet = read('src/styles/conversation.css')
    expect(sheet).not.toMatch(/@container \(max-width: 560px\) \{\n  \[data-composer-dock\]/)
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
  it('are one size: the chat header\'s right-hand buttons are the frame\'s chrome buttons, centred in the bar', () => {
    // The frame sizes them (Frame.module.css); the conversation sheet no longer carries its own 36px rule.
    const css = read('src/styles/conversation.css')
    expect(css).not.toContain("[data-slot='conversation.session.header'] :is([data-conversation-header-corner] button, button[data-context-menu-trigger]) {")
    // On the theme's frame the top bars' buttons are one quiet kind, centred in the bar (Hearth: 32px on desktop).
    const frame = read('src/client/frame/Frame.module.css')
    expect(rule(frame, '.leading')).toMatch(/top: calc\(var\(--vesta-inset-top\) \+ \(var\(--vesta-bar-height\) - var\(--vesta-chrome-button\)\) \/ 2\);/)
    // The title clears both buttons on the left, with 12px of air either side.
    expect(rule(frame, '.frame:not([data-vesta-phone]):not([data-sidebar-open])'))
      .toMatch(/--dsh-frame-leading-clearance: calc\(var\(--vesta-space-12\) \* 2 \+ var\(--vesta-chrome-button\) \* 2 \+ var\(--vesta-space-8\)\);/)
  })
})
