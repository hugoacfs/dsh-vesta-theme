/**
 * Settings as inset grouped lists (Hearth): what the settings sheet and the theme's row sheets promise, read from the
 * CSS itself. Cells carry the surface with a separator inset from the left edge; groups break at the theme's
 * Appearance rows; section navigation is neutral, and on the phone a strip that scrolls with nothing cut off;
 * every control has a visible focus ring and an edge token; nothing here uses a raw colour, size or time.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const code = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const settings = code(read('src/styles/settings.css'))
const rows = code(read('src/client/theme/AppearanceRow.module.css'))
const custom = code(read('src/client/custom/ThemeRow.module.css'))
const CELL = "[data-shortcut-modal='settings'] [data-slot='settings.general.item'] >"

/** The declarations of the first rule whose selector list ends with `selector`. */
const rule = (sheet: string, selector: string) => {
  const start = sheet.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(start, sheet.indexOf('}', start))
}
/** A hashed class name in both of DSH's formats: at the end of the attribute, before another class, before the hash. */
const hashed = (name: string) => `[class$='${name}'], [class*='${name} '], [class*='${name}_']`
const phone = settings.slice(settings.indexOf('@media (max-width: 767.98px)'), settings.indexOf('@keyframes vesta-settings-rise'))

describe('Settings: grouped lists', () => {
  it('draws each General row as a cell on the surface: 36px and up with a mouse, a full 44px target on touch', () => {
    const cell = rule(settings, `${CELL} *`)
    expect(cell).toContain('background-color: var(--vesta-surface);')
    expect(cell).toContain('min-height: var(--settings-row);')
    expect(cell).toContain('border-bottom: 0 !important;')
    const root = rule(settings, "[data-shortcut-modal='settings']")
    expect(root).toContain('--settings-row: var(--vesta-h-36, 36px);')
    expect(root).toContain('--settings-control: var(--vesta-h-32, 32px);')
    // On touch the row, the section list's rows, the value menus and a row's own button are all a full target.
    expect(settings).toMatch(/@media \(pointer: coarse\) \{[^{]*\[data-shortcut-modal='settings'\] \{\s*--settings-row: var\(--vesta-target\);\s*--settings-control: var\(--vesta-target\);/)
  })

  it('gives every group and card the surface finish: a hairline edge and a 1px top highlight', () => {
    const root = rule(settings, "[data-shortcut-modal='settings']")
    expect(root).toContain('--settings-hairline: var(--vesta-hairline, 1px);')
    expect(root).toContain('--settings-edge: var(--vesta-edge, var(--vesta-float-edge));')
    expect(root).toContain('--settings-finish: var(--vesta-finish, inset 0 0 0 var(--settings-hairline) var(--settings-edge), inset 0 1px 0 var(--settings-highlight));')
    // A page that is one card takes the finish whole.
    expect(rule(settings, "[data-shortcut-modal='settings'] [data-slot='settings.section'] > *")).toContain('box-shadow: var(--settings-finish);')
    // A group of General is several cells: the sides on every cell, the top and its highlight on the first, the bottom on the last.
    const layer = rule(settings, `${CELL} *::before`)
    for (const d of ['position: absolute;', 'inset: 0;', 'border-width: 0 var(--settings-hairline);', 'border-radius: inherit;', 'pointer-events: none;']) expect(layer).toContain(d)
    const first = rule(settings, `${CELL} [data-vesta-group~='end'] + *::before`)
    expect(first).toContain('border-top-width: var(--settings-hairline);')
    expect(first).toContain('box-shadow: inset 0 1px 0 var(--settings-highlight);')
    expect(rule(settings, `${CELL} [data-vesta-group~='end']::before`)).toContain('border-bottom-width: var(--settings-hairline);')
    expect(rule(settings, `${CELL} :has(+ [data-vesta-group~='start'])::before`)).toContain('border-bottom-width: var(--settings-hairline);')
    expect(rule(settings, `${CELL} *`)).toContain('position: relative;')
  })

  it('keeps every control on an allowed height: 28, 32 or 36 with a mouse, 44 on touch', () => {
    expect(rule(settings, "button[aria-haspopup='menu']")).toContain('height: var(--settings-control);')
    expect(rule(settings, "> button:not([role='switch'])")).toContain('height: var(--settings-control);')
    expect(rule(settings, "[data-shortcut-modal='settings'] nav button")).toContain('min-height: var(--settings-row) !important;')
    expect(rule(settings, "[data-shortcut-modal='settings'] > nav + div > button")).toContain('height: var(--vesta-h-32, 32px) !important;')
    expect(rule(settings, "[data-shortcut-modal='settings'] [data-slot='settings.action'] button")).toContain('height: var(--vesta-h-28, 28px) !important;')
    expect(rule(settings, 'button[aria-expanded]:not([aria-haspopup])')).toContain('height: var(--vesta-h-28, 28px);')
    const toggle = rule(settings, "[data-shortcut-modal='settings'] [role='switch']")
    expect(toggle).toContain('width: var(--vesta-target) !important;')
    expect(toggle).toContain('height: var(--vesta-h-28, 28px) !important;')
    expect(rule(rows, '.segment')).toContain('height: var(--vesta-h-28, 28px);')
    expect(rule(rows, '.segments')).toContain('padding: var(--vesta-space-4);')
    expect(custom).toMatch(/\n\.add \{[^}]*height: var\(--vesta-h-36, 36px\);/)
  })

  it('resets the font and padding of DSH\'s small buttons, so no browser default moves an icon', () => {
    for (const selector of ["[data-shortcut-modal='settings'] > nav + div > button", "[data-shortcut-modal='settings'] [role='switch']", 'span > button:nth-child(2):last-child', 'button[aria-expanded]:not([aria-haspopup])']) {
      expect(rule(settings, selector)).toContain('font: inherit;')
    }
    for (const selector of ['span > button:nth-child(2):last-child', 'button[aria-expanded]:not([aria-haspopup])']) expect(rule(settings, selector)).toMatch(/\n\s*padding: 0;/)
  })

  it('pairs every full-round radius with corner-shape: round, in all three sheets', () => {
    for (const sheet of [settings, rows, custom]) {
      for (const block of sheet.match(/[^{}]*\{[^{}]*border-radius: var\(--vesta-radius-full\)[^{}]*\}/g) ?? []) expect(block).toContain('corner-shape: round;')
    }
  })

  it('keeps every figure one width per digit, across the whole dialog', () => {
    expect(rule(settings, "[data-shortcut-modal='settings']")).toContain('font-variant-numeric: tabular-nums;')
  })

  it('insets the separator from the left edge and leaves it off a group\'s first cell', () => {
    const line = rule(settings, `${CELL} * + *`)
    expect(line).toContain('background-image: linear-gradient(var(--vesta-separator), var(--vesta-separator));')
    expect(line).toContain('background-position: right top;')
    expect(line).toContain('background-size: calc(100% - var(--vesta-space-16)) var(--settings-hairline);')
    expect(rule(settings, `${CELL} [data-vesta-group~='end'] + *`)).toContain('background-image: none;')
  })

  it('breaks groups at the theme\'s Appearance rows, with the list-group corner', () => {
    expect(rule(settings, `${CELL} [data-vesta-group~='end'] + *`)).toContain('border-top-left-radius: var(--vesta-radius-lg);')
    expect(rule(settings, `${CELL} [data-vesta-group~='end']`)).toContain('border-bottom-left-radius: var(--vesta-radius-lg);')
    expect(rule(settings, `${CELL} :has(+ [data-vesta-group~='start'])`)).toContain('border-bottom-left-radius: var(--vesta-radius-lg);')
    expect(rule(settings, `${CELL} [data-vesta-group~='start']:not(:first-child)`)).toContain('margin-top: calc(var(--vesta-space-24) + var(--vesta-lh-overline) + var(--vesta-space-8));')
    // A card's caption is an overline, as the chat list's section captions.
    const caption = rule(rows, '.caption')
    for (const d of ['position: absolute;', 'color: var(--vesta-label-3);', 'font-size: var(--vesta-fs-overline);', 'line-height: var(--vesta-lh-overline);', 'font-weight: 600;', 'letter-spacing: var(--vesta-tr-overline, 0.08em);', 'text-transform: uppercase;']) expect(caption).toContain(d)
  })

  it('never nests :has() inside :has() (WebKit drops the whole rule), and keeps each :has() rule on its own', () => {
    for (const sheet of [settings, rows, custom]) expect(sheet).not.toMatch(/:has\([^{]*:has\(/)
    for (const selectors of settings.match(/[^{}]+(?=\{)/g) ?? []) {
      if (selectors.includes(':has(')) expect(selectors.trim().split(/,\s*\n/)).toHaveLength(1)
    }
  })

  it('sets descriptions in the quiet caption and values as text on the right', () => {
    const desc = rule(settings, `:is(${hashed('_desc')}, ${hashed('escription')})`)
    expect(desc).toContain('color: var(--vesta-label-3);')
    expect(desc).toContain('font-size: var(--vesta-fs-caption);')
    expect(desc).toContain('line-height: var(--vesta-lh-caption);')
    expect(rule(settings, "button[aria-haspopup='menu']")).toContain('background-color: transparent !important;')
  })
})

describe('Settings: three text levels', () => {
  it('sets the page title, a card\'s caption, a row\'s label and its description apart by size, weight and colour', () => {
    const title = rule(settings, "[data-shortcut-modal='settings'] > div:first-child")
    const caption = rule(rows, '.caption')
    const label = rule(settings, `${CELL} :not([data-vesta-row]) :is(${hashed('itle')})`)
    const desc = rule(settings, `:is(${hashed('_desc')}, ${hashed('escription')})`)
    const look = (css: string) => ['font-size', 'font-weight', 'color'].map(p => new RegExp(`(?<![-\\w])${p}: ([^;!]+)`).exec(css)?.[1]?.trim())
    // A large title: the display step in the rounded face, on desktop and the phone alike.
    expect(look(title)).toEqual(['var(--vesta-fs-display)', '700', 'var(--vesta-label-1)'])
    expect(title).toContain('letter-spacing: var(--vesta-tr-display, -0.022em);')
    expect(title).toContain('font-family: var(--vesta-font-rounded, var(--vesta-font-display));')
    expect(look(caption)).toEqual(['var(--vesta-fs-overline)', '600', 'var(--vesta-label-3)'])
    expect(look(label)).toEqual(['var(--vesta-fs-callout)', '400', 'var(--vesta-label-1)'])
    expect(look(desc)).toEqual(['var(--vesta-fs-caption)', '400', 'var(--vesta-label-3)'])
    // The labels inside the theme's cards are row labels too, not a fourth style.
    expect(look(rule(custom, '.label'))).toEqual(look(label))
    expect(look(rule(rows, '.subTitle'))).toEqual(look(label))
    // On the phone the labels take the list's body size.
    expect(rule(phone, `:is(${hashed('itle')})`)).toContain('font-size: var(--vesta-fs-body);')
  })
})

describe('Settings: DSH\'s hashed class names', () => {
  it('matches a name in both of DSH\'s formats and among other classes, wherever a class is the only handle', () => {
    // "hash_name" (last or followed by another class) and "_name_hash_n".
    const selectors = (settings.match(/[^{}]+(?=\{)/g) ?? []).filter(selector => selector.includes('[class'))
    expect(selectors.length).toBeGreaterThanOrEqual(4)
    for (const selector of selectors) {
      for (const [, name] of selector.matchAll(/\[class\$='([^']+)'\]/g)) {
        expect(selector).toContain(`[class*='${name} ']`)
        expect(selector).toContain(`[class*='${name}_']`)
      }
      expect(selector).toMatch(/\[class\$=/)
    }
    const matches = (classes: string, name: string) => classes.endsWith(name) || classes.includes(`${name} `) || classes.includes(`${name}_`)
    for (const classes of ['oY77xG_title', 'oY77xG_title extra', '_title_1ulci_2', 'nhfO0a_settingTitle']) expect(matches(classes, 'itle')).toBe(true)
    expect(matches('oY77xG_rowText', '_row')).toBe(false)
  })
})

describe('Settings: the phone sheet', () => {
  it('fills the screen and pads itself by the safe areas, top and sides on the sheet and bottom on the scroller', () => {
    const base = rule(settings, "[data-shortcut-modal='settings']")
    for (const side of ['top', 'right', 'bottom', 'left']) expect(base).toContain(`--vesta-inset-${side}: env(safe-area-inset-${side}, 0px);`)
    const sheet = rule(phone, "[data-shortcut-modal='settings']")
    expect(sheet).toContain('padding: var(--vesta-inset-top) var(--vesta-inset-right) 0 var(--vesta-inset-left) !important;')
    expect(sheet).toContain('box-sizing: border-box !important;')
    expect(rule(phone, "[data-shortcut-modal='settings'] > nav + div + div")).toContain('padding-bottom: calc(var(--vesta-space-24) + var(--vesta-inset-bottom)) !important;')
  })

  it('rises as a sheet, and fades instead under reduced motion', () => {
    expect(rule(phone, "[data-shortcut-modal='settings']")).toContain('animation: vesta-settings-rise var(--vesta-dur-slow) var(--vesta-ease-spring) backwards;')
    expect(settings).toMatch(/@media \(prefers-reduced-motion: reduce\) and \(max-width: 767\.98px\) \{\s*\[data-shortcut-modal='settings'\] \{ animation: vesta-settings-fade /)
  })
})

describe('Settings: touch targets', () => {
  const touch = settings.slice(settings.indexOf('@media (pointer: coarse)'), settings.indexOf('@media (max-width: 767.98px)'))

  it('gives Close, the switches and a row\'s small icon buttons a 44px touch area around their centre', () => {
    const area = touch.slice(touch.indexOf("[data-shortcut-modal='settings'] > nav + div > button::after"))
    for (const selector of ["> nav + div > button::after", "[role='switch']::after", "button[aria-expanded]:not([aria-haspopup])::after"]) expect(area.slice(0, area.indexOf('{'))).toContain(selector)
    const box = area.slice(area.indexOf('{'), area.indexOf('}'))
    expect(box).toContain('width: max(100%, var(--vesta-target));')
    expect(box).toContain('height: max(100%, var(--vesta-target));')
    expect(rule(settings, "[data-shortcut-modal='settings'] > nav + div > button")).toContain('position: relative;')
  })

  it('splits one target between the stepper\'s two arrows, and makes a row\'s own button a full target', () => {
    expect(touch).toMatch(/span > button:first-child:nth-last-child\(2\)::after,\s*[^{]*span > button:nth-child\(2\):last-child::after \{[^}]*width: var\(--vesta-target\);\s*height: calc\(var\(--vesta-target\) \/ 2\);/)
    // The segmented control is 44px on touch (36px segments in 4px of padding), each segment's touch area filling it.
    const coarse = rows.slice(rows.indexOf('@media (pointer: coarse)'))
    expect(rule(coarse, '.segment')).toContain('height: var(--vesta-h-36, 36px);')
    expect(rule(coarse, '.segment::after')).toContain('inset: calc(0px - var(--vesta-space-4)) 0;')
    expect(custom.slice(custom.indexOf('@media (pointer: coarse)'))).toContain('.add { height: var(--vesta-target);')
    expect(custom.slice(custom.indexOf('@media (pointer: coarse)'))).toMatch(/\.remove::after \{[^}]*width: var\(--vesta-target\);/)
  })
})

describe('Settings: section navigation', () => {
  it('selects exactly as the sidebar does: the selection fill, the surface finish and a semibold name, never the accent', () => {
    const on = rule(settings, "[data-shortcut-modal='settings'] nav button[aria-current]")
    expect(on).toContain('background: var(--vesta-selection) !important;')
    expect(on).toContain('box-shadow: var(--settings-finish);')
    const sidebar = code(read('src/client/chats/ChatList.module.css'))
    const row = sidebar.slice(sidebar.indexOf(".navRow[aria-current='page']"))
    for (const d of ['background: var(--vesta-selection);', 'font-weight: 600;']) expect(row.slice(0, row.indexOf('}'))).toContain(d)
    expect(row.slice(0, row.indexOf('}'))).toMatch(/box-shadow: var\(--chats-finish\);/)
    expect(on).toContain('font-weight: 600 !important;')
    // Hover and pressed are the two washes every row uses.
    expect(rule(settings, "[data-shortcut-modal='settings'] nav button:not([aria-current]):hover")).toContain('background: var(--vesta-hover) !important;')
    expect(rule(settings, "[data-shortcut-modal='settings'] nav button:not([aria-current]):active")).toContain('background: var(--vesta-pressed) !important;')
    expect(settings.match(/nav button[^{]*\{[^}]*/g)?.join('')).not.toMatch(/--vesta-accent(?!-ink)/)
  })

  it('is a strip on the phone that scrolls with whole names, a fading far edge and 44px touch areas', () => {
    const strip = rule(phone, "[data-shortcut-modal='settings'] nav > div")
    expect(strip).toMatch(/mask-image: linear-gradient\(to right, black calc\(100% - var\(--vesta-space-40\)\), transparent\);/)
    expect(strip).toContain('padding: var(--vesta-space-12) var(--vesta-space-40) var(--vesta-space-12) var(--vesta-space-16) !important;')
    const pill = rule(phone, "[data-shortcut-modal='settings'] nav button")
    expect(pill).toContain('flex: 0 0 auto !important;')
    expect(pill).toContain('min-width: 0 !important;')
    expect(rule(phone, "[data-shortcut-modal='settings'] nav button::after")).toContain('inset: calc(0px - var(--vesta-space-4)) 0;')
    // Nothing is hidden on the phone to look cleaner: "Open configuration file" stays, as a quiet button with a full target.
    expect(phone).not.toMatch(/\[data-slot='settings\.action'\][^{]*\{[^}]*display: none/)
    expect(rule(phone, "[data-shortcut-modal='settings'] [data-slot='settings.action'] button::after")).toContain('inset: calc(0px - var(--vesta-space-8)) 0;')
    // A true capsule in every browser.
    expect(pill).toContain('corner-shape: round;')
    expect(pill).toContain('height: var(--vesta-h-36, 36px) !important;')
  })
})

describe('Settings: accessibility of the controls', () => {
  it('gives every control a visible focus ring from the focus token', () => {
    expect(rule(settings, ':is(button, input, select, summary):focus-visible')).toContain('outline: 2px solid var(--vesta-focus);')
    expect(rule(rows, '.segment:focus-visible')).toContain('outline: 2px solid var(--vesta-focus);')
    expect(rule(custom, '.add:focus-visible')).toContain('outline: 2px solid var(--vesta-focus);')
    for (const sheet of [settings, rows, custom]) expect(sheet).not.toMatch(/outline:\s*(none|0)\b/)
  })

  it('draws control edges with the 3:1 edge token, and selection with a heavier neutral ring and name', () => {
    expect(rule(rows, '.preview::after')).toContain('box-shadow: inset 0 0 0 var(--line) var(--edge);')
    expect(rule(rows, '.segments')).toContain('box-shadow: inset 0 0 0 var(--line) var(--edge);')
    expect(rule(rows, '.group')).toContain('--line: var(--vesta-hairline, 1px);')
    expect(rule(rows, '.group')).toContain('--edge: var(--vesta-control-edge);')
    expect(rule(custom, '.row')).toContain('--edge: var(--vesta-control-edge);')
    expect(rule(rows, ".tile[aria-checked='true'] .preview")).toContain('box-shadow: 0 0 0 2px var(--vesta-label-1);')
    expect(rule(rows, ".tile[aria-checked='true'] .tileName")).toContain('font-weight: 600;')
    expect(rule(custom, ".markChoice[aria-checked='true']")).toContain('0 0 0 2px var(--vesta-label-1)')
    expect(rule(settings, "[role='switch'][aria-checked='false']")).toContain('box-shadow: inset 0 0 0 1px var(--vesta-switch-off);')
  })

  it('answers reduced motion and forced colours', () => {
    for (const sheet of [settings, rows]) expect(sheet).toContain('@media (prefers-reduced-motion: reduce)')
    for (const sheet of [settings, rows, custom]) expect(sheet).toContain('@media (forced-colors: active)')
  })

  it('uses no raw colour, type size, time or curve', () => {
    for (const sheet of [settings, rows, custom]) {
      expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b/i)
      expect(sheet).not.toMatch(/font-size:[^;]*\dpx/)
      expect(sheet).not.toMatch(/(?<![\w#.-])\d*\.?\d+m?s(?![\w-])/)
      expect(sheet).not.toContain('cubic-bezier(')
      expect(sheet).not.toMatch(/rgba?\(/)
    }
  })
})

it('reserves caption space inside wrapped slots and fits the compact Settings bar', () => {
  expect(rule(settings, "[data-slot-item] > [data-vesta-group~='start']")).toContain('--vesta-lh-overline')
  expect(settings).toContain('max-width: 41vw')
  expect(rows).toContain('[data-vesta-icon-row] .tiles')
})
