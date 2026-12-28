// @vitest-environment jsdom
/** The composer's layout: one floating card, the text on top (two lines tall when empty on a desktop) and
 * a foot inside the card with add and the pills (working profile, access, model) on the left and the trailing button
 * (call or send) on the right. The markup mirrors DSH's composer (InputBar): a
 * card holding the text's scrollport and a row of two groups, its seats rendered as `data-slot` wrappers. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { PALETTES, paletteTokens } from '../src/client/theme/palettes.ts'

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

/** DSH's composer card, optionally with a group hidden (DSH hides both while a seat takes over the row). */
function composer({ toolsHidden = false, standardHidden = false, draft = false, primary = 'send' as 'send' | 'stop', voice = true } = {}): HTMLElement {
  const glyph = primary === 'stop' ? '<rect x="3" y="3" width="10" height="10"></rect>' : '<path d="M8 1"></path>'
  // DSH disables send over an empty draft (stop stays enabled) and draws its placeholder only while the draft is empty.
  const disabled = primary === 'send' && !draft ? ' disabled' : ''
  document.body.innerHTML = `
    <div data-composer-card="true">
      <div data-composer-overlay="true"></div>
      <div data-slot="conversation.input.attachments"></div>
      <div data-input-scroll="true"><div><div data-composer-input="true" role="textbox">${draft ? '<p>S</p>' : ''}</div>${draft ? '' : '<div data-composer-placeholder="true"></div>'}</div></div>
      <div id="row">
        <div id="tools"${toolsHidden ? ' hidden' : ''}>
          <button id="add" type="button"><svg data-icon="dsw-icon-plus-outline-medium"></svg></button>
          <input type="file" hidden>
          <div id="modes">
            <div data-slot="conversation.input.permission"><button id="access" type="button" data-vesta-chip="access"></button></div>
            <div data-slot="conversation.input.plan"></div>
          </div>
          <div data-slot="conversation.input.left"></div>
        </div>
        <div id="trailing">
          <div id="standard"${standardHidden ? ' hidden' : ''}>
            <div data-slot="conversation.input.right"><span id="profile-wrap"><button id="profile" type="button" data-composer-control="true" data-working-profile="true"></button></span></div>
            <div data-slot="conversation.input.model"><button id="model" type="button" data-vesta-chip="model"></button></div>
          </div>
          <div id="activity"><div data-slot="conversation.input.activity">${voice ? '<span><button id="voice" type="button" data-composer-control="primary"></button></span>' : ''}</div></div>
          <button id="send" type="button" aria-busy="false"${disabled}><svg>${glyph}</svg></button>
        </div>
      </div>
    </div>`
  return document.querySelector<HTMLElement>('[data-composer-card]')!
}

const style = (id: string) => getComputedStyle(document.getElementById(id)!)
const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')

/** DSH's statistics dock under the composer: two reading pills (one a button, one a plain reading) and the context ring. */
function dock(): void {
  document.body.insertAdjacentHTML('beforeend', `
    <div data-composer-dock="true" id="dock">
      <div data-slot="conversation.composer.dock">
        <span data-composer-stat="activity"><button id="activity-pill" type="button" aria-haspopup="dialog" aria-expanded="false"><svg></svg><span id="activity-label">9 turns 17 steps<span aria-hidden="true">·</span>55 tok/s</span></button></span>
        <span data-composer-stat="usage"><span id="usage-pill"><svg></svg><span>Cache hit 78%</span></span></span>
      </div>
      <span><button id="ring" type="button" aria-haspopup="dialog" aria-expanded="false"><svg></svg><span>30%</span></button></span>
    </div>`)
}
const clear = ['transparent', 'rgba(0, 0, 0, 0)']

describe('the composer', () => {
  it('lays every control out on the card\'s foot: the row keeps its box, one line that never wraps; its groups and the seats lose theirs', () => {
    composer()
    expect(style('row').display).toBe('flex')
    expect(style('row').flexWrap).toBe('nowrap')
    expect(style('row').flexBasis).toBe('100%')
    for (const id of ['tools', 'modes', 'trailing', 'standard']) expect(style(id).display).toBe('contents')
    for (const slot of document.querySelectorAll('[data-slot]:not([data-slot="conversation.input.attachments"], [data-slot="conversation.input.activity"])'))
      expect(getComputedStyle(slot).display).toBe('contents')
  })

  it('puts the text on top and the foot under it: add, profile, access, model, then the call button and send at the right', () => {
    const card = composer()
    const order = (element: Element) => Number(getComputedStyle(element).order)
    expect(order(card.querySelector('[data-input-scroll]')!)).toBeLessThan(order(document.getElementById('row')!))
    const foot = ['add', 'profile-wrap', 'access', 'model', 'activity', 'send'].map(id => order(document.getElementById(id)!))
    expect(foot).toEqual([1, 2, 3, 6, 7, 7])
    // The trailing button is pushed to the right edge.
    expect(style('send').marginInlineStart).toBe('auto')
  })

  it('orders the visible controls through the display-contents anchors of list slots', () => {
    const card = composer()
    const profile = document.getElementById('profile-wrap')!
    const capabilities = document.createElement('button')
    const left = card.querySelector('[data-slot="conversation.input.left"]')!
    left.append(capabilities)
    for (const control of [profile, capabilities]) {
      const anchor = document.createElement('div')
      anchor.setAttribute('data-slot-item', '')
      anchor.style.display = 'contents'
      control.replaceWith(anchor)
      anchor.append(control)
    }
    expect([style('add'), getComputedStyle(profile), style('access'), getComputedStyle(capabilities), style('model'), style('activity')]
      .map(s => Number(s.order))).toEqual([1, 2, 3, 5, 6, 7])
    for (const control of [profile, capabilities]) {
      expect(getComputedStyle(control).flexShrink).toBe('1')
      expect(getComputedStyle(control).minWidth).toBe('var(--vesta-composer-pill)')
    }
  })

  it('lets a pill\'s label give way before the foot wraps, never its icon', () => {
    composer()
    for (const id of ['profile-wrap', 'access', 'model']) {
      expect(style(id).flexShrink).toBe('1')
      expect(style(id).minWidth).toBe('var(--vesta-composer-pill)')
    }
    for (const id of ['add', 'send', 'activity']) expect(style(id).flexShrink).toBe('0')
  })

  it('never cuts a pill\'s label on a card wider than a phone\'s: the foot wraps and every pill keeps its whole width', () => {
    const wide = sheet.split('@container (min-width: 561px) {')[1]!.split('\n}\n')[0]!
    expect(wide).toMatch(/\[data-composer-card\] > div:last-child \{\s*flex-wrap: wrap;/)
    expect(wide).toMatch(/> \* \{\s*flex: none;/)
    expect(wide).toMatch(/:is\(button, button \*\) \{\s*max-width: none;/)
    const chips = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/composer/Chips.module.css'), 'utf8')
    expect(chips.split('.chip {')[1]!.split('}')[0]).toContain('max-width: none;')
  })

  it('keeps a group DSH hides hidden', () => {
    composer({ toolsHidden: true, standardHidden: true })
    expect(style('tools').display).toBe('none')
    expect(style('standard').display).toBe('none')
  })

  it('draws the card itself clear: its warm raised surface is its ::before, with the 24px corner', () => {
    const card = composer()
    expect(clear).toContain(getComputedStyle(card).backgroundColor)
    expect(sheet).toMatch(/\[data-composer-card\]::before \{[^}]*inset: 0;[^}]*background: var\(--vesta-raised\);/)
    expect(getComputedStyle(document.body).getPropertyValue('--vesta-composer-bubble-radius').trim()).toBe('var(--vesta-radius-2xl)')
  })

  it('draws the icon controls clear and the pills one step up from the card, while there is nothing to send', () => {
    composer()
    for (const id of ['add', 'voice', 'send']) expect(clear).toContain(style(id).backgroundColor)
    expect(style('profile').backgroundColor).toBe('var(--vesta-fill)')
  })

  it('makes the empty text two lines tall on a desktop and one on a touch screen', () => {
    const card = composer()
    expect(getComputedStyle(card.querySelector('[data-composer-input]')!).minHeight).toBe('calc(var(--vesta-composer-lines) * var(--vesta-composer-lh) + 2 * var(--vesta-composer-text-pad))')
    expect(getComputedStyle(document.body).getPropertyValue('--vesta-composer-lines').trim()).toBe('2')
    const touch = sheet.split('@media (pointer: coarse) {\n  body {')[1]!.split('}')[0]!
    expect(touch).toContain('--vesta-composer-lines: 1;')
  })
})

describe('the call button and send', () => {
  it('keeps a dictation trigger separate from Send', () => {
    composer()
    document.getElementById('voice')!.removeAttribute('data-composer-control')
    expect(style('activity').position).not.toBe('absolute')
    expect(style('activity').visibility).not.toBe('hidden')
  })

  const shown = (id: string) => style(id).visibility === 'visible'

  it('share one seat: the call button lies over send, at the right end of the foot\'s last line, however the foot wraps', () => {
    composer()
    expect(style('activity').position).toBe('absolute')
    expect(style('activity').bottom).toBe('0px')
    expect(style('activity').insetInlineEnd || style('activity').getPropertyValue('inset-inline-end')).toBe('0px')
    expect(style('row').position).toBe('relative')
    expect(style('send').marginInlineStart).toBe('auto')
  })

  it('show the call button, not send, while the composer is idle and empty', () => {
    composer()
    expect(shown('activity')).toBe(true)
    expect(shown('send')).toBe(false)
  })

  it('show send, not the call button, as soon as there is a draft', () => {
    composer({ draft: true })
    expect(shown('send')).toBe(true)
    expect(shown('activity')).toBe(false)
  })

  it('show DSH\'s own controls while a reply runs, empty or not, and no call button', () => {
    for (const draft of [false, true]) {
      composer({ draft, primary: 'stop' })
      expect(shown('send')).toBe(true)
      expect(shown('activity')).toBe(false)
    }
  })

  it('leave send as DSH draws it without a call button', () => {
    composer({ voice: false })
    expect(shown('send')).toBe(true)
    expect(style('send').marginInlineStart).toBe('auto')
  })

  it('leave the call alone while it runs in the composer (DSH hides the left group)', () => {
    composer({ toolsHidden: true, standardHidden: true })
    expect(shown('activity')).toBe(true)
  })
})


describe('the composer\'s sizes', () => {
  const root = () => getComputedStyle(document.body)

  it('come from the allowed heights: a 36px control with a 20px icon, 32px pills, an 8px gap, one inner line 16px in', () => {
    const value = (name: string) => root().getPropertyValue(name).replace(/\s+/g, '')
    expect(value('--vesta-composer-control')).toBe('var(--vesta-h-36,36px)')
    expect(value('--vesta-composer-icon')).toBe('var(--vesta-icon-20)')
    expect(value('--vesta-composer-pill')).toBe('var(--vesta-h-32,32px)')
    expect(value('--vesta-composer-gap')).toBe('var(--vesta-space-8)')
    expect(value('--vesta-composer-inset')).toBe('var(--vesta-space-8)')
    expect(value('--vesta-composer-line')).toBe('var(--vesta-space-16)')
  })

  it('stands the pilot light and add\'s glyph on the inner line, and the text 8px after the light', () => {
    // The light: the card's inset plus its margin is the line.
    expect(sheet).toMatch(/\[data-composer-card\] > \[data-vesta-pilot\] \{[^}]*height: var\(--vesta-composer-lh\);\s*margin: var\(--vesta-composer-text-pad\) 0 0 calc\(var\(--vesta-composer-line\) - var\(--vesta-composer-inset\)\);/)
    // Add: its box hangs out by what is left of its own inset, so the glyph is on the line at either size.
    expect(sheet).toContain('margin-inline-start: calc(var(--vesta-composer-line) - var(--vesta-composer-inset) - (var(--vesta-composer-control) - var(--vesta-composer-icon)) / 2);')
    expect(sheet).toMatch(/\[data-composer-input\] \{\s*min-height: [^;]*;\s*padding: var\(--vesta-composer-text-pad\) var\(--vesta-space-8\);/)
  })

  it('make a control one touch target on a touch screen', () => {
    const touch = sheet.split('@media (pointer: coarse) {\n  body {')[1]!.split('}')[0]!
    expect(touch).toContain('--vesta-composer-control: var(--vesta-h-44, 44px);')
    // The icon is 20px on every screen.
    expect(touch).not.toContain('--vesta-composer-icon')
    // A pill is 36px on a touch screen, with a full target all round it.
    expect(touch).toContain('--vesta-composer-pill: var(--vesta-h-36, 36px);')
    expect(sheet).toContain('inset: calc((var(--vesta-composer-pill) - var(--vesta-target)) / 2);')
  })

  it('set the text in body type on every screen, whatever DSH\'s content font size is', () => {
    const card = composer()
    for (const part of ['[data-composer-input]', '[data-composer-placeholder]']) {
      const style = getComputedStyle(card.querySelector(part)!)
      expect(style.fontSize).toBe('var(--vesta-fs-body)')
      expect(style.lineHeight).toBe('var(--vesta-composer-lh)')
    }
    // The line height is the body's, held on the 4px grid.
    expect(sheet).toContain('--vesta-composer-lh: round(up, var(--vesta-lh-body), 4px);')
    const text = sheet.split('/* The text is two lines tall when empty')[1]!.split('/* The pilot light (Hearth)')[0]!
    expect(text).not.toContain('--dsh-content-font')
    expect(text).not.toContain('@media')
    // Body is 17px: above the 16px under which iOS zooms the page on a focused field.
    expect(Number.parseInt(paletteTokens(PALETTES.dark)['--vesta-fs-body']!, 10)).toBeGreaterThanOrEqual(16)
  })

  it('give the pills the pill\'s height and a small icon through the same properties, and the controls\' corner', () => {
    composer()
    for (const id of ['profile', 'access', 'model']) {
      expect(style(id).getPropertyValue('--vesta-composer-control').trim()).toBe('var(--vesta-composer-pill)')
      expect(style(id).getPropertyValue('--vesta-composer-icon').trim()).toBe('var(--vesta-icon-16)')
      expect(style(id).getPropertyValue('--vesta-composer-control-radius').trim()).toBe('var(--vesta-radius-md)')
    }
    expect(style('send').getPropertyValue('--vesta-composer-control').trim()).not.toBe('var(--vesta-composer-pill)')
  })
})

describe('the composer\'s corners', () => {
  it('are one family from the radius scale: the card 24px, every control and pill 12px', () => {
    const card = composer()
    const root = getComputedStyle(document.body)
    expect(root.getPropertyValue('--vesta-composer-bubble-radius').trim()).toBe('var(--vesta-radius-2xl)')
    expect(root.getPropertyValue('--vesta-composer-control-radius').trim()).toBe('var(--vesta-radius-md)')
    expect(getComputedStyle(card).getPropertyValue('--vesta-composer-radius').trim()).toBe('var(--vesta-composer-bubble-radius)')
    for (const id of ['add', 'send', 'profile', 'access', 'model']) expect(style(id).borderRadius).toBe('var(--vesta-composer-control-radius)')
  })
})

describe('the statistics under the composer', () => {
  it('are a caption row: one height, clear, caption type with tabular figures, a small icon', () => {
    composer()
    dock()
    for (const id of ['activity-pill', 'usage-pill', 'ring']) {
      const pill = style(id)
      expect(pill.height).toBe('var(--vesta-composer-stat)')
      expect(clear).toContain(pill.backgroundColor)
      expect(pill.borderRadius).toBe('var(--vesta-radius-sm)')
      expect(pill.fontSize).toBe('var(--vesta-fs-caption)')
      expect(pill.fontVariantNumeric).toBe('tabular-nums')
    }
    expect(getComputedStyle(document.querySelector('#ring > svg')!).width).toBe('var(--vesta-icon-12)')
  })

  it('sit in a right-aligned row under the card and show every reading whole', () => {
    dock()
    const row = style('dock')
    expect(row.justifyContent).toBe('flex-end')
    expect(row.flexWrap).toBe('wrap')
    expect(style('activity-label').textOverflow).toBe('clip')
    expect(style('activity-label').overflow).toBe('visible')
  })
})

describe('the band\'s controls', () => {
  it('have no trailing arrow', () => {
    composer()
    document.getElementById('model')!.innerHTML = '<svg id="model-icon"></svg><span>Model</span><svg id="model-caret"></svg>'
    expect(style('model-caret').display).toBe('none')
    expect(style('model-icon').display).not.toBe('none')
  })
})


describe('the call button\'s sound bars', () => {
  it('are drawn a little larger and bolder, to match the pack\'s icons beside them', () => {
    composer()
    document.getElementById('voice')!.innerHTML = '<svg id="bars" viewBox="0 0 24 24"><path id="bar" d="M4 10v4" stroke="currentColor" stroke-width="2"></path></svg>'
    expect(style('bars').transform).toBe('scale(1.12)')
    expect(style('bar').strokeWidth).toBe('2.5')
  })
})

it('keeps the input above the controls when the host loads its card style last', () => {
  const card = composer()
  card.className = 'host_card'
  const host = document.createElement('style')
  host.textContent = '.host_card { display: flex; flex-direction: column; padding-top: 8px; }'
  document.body.append(host)
  expect(getComputedStyle(card).flexDirection).toBe('row')
  expect(getComputedStyle(card).flexWrap).toBe('wrap')
  expect(style('row').flexBasis).toBe('100%')
})
