// @vitest-environment jsdom
/** The composer's layout: one bubble line (add, text, call, send) and a band above it with the working profile, access and
 * model controls, every control clear; the text one line tall when empty. The markup mirrors DSH's composer (InputBar): a
 * card holding the text's scrollport and a row of two groups, its seats rendered as `data-slot` wrappers. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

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
  it('lays every control out on the card itself: the row, its groups and the seats lose their boxes', () => {
    composer()
    for (const id of ['row', 'tools', 'modes', 'trailing', 'standard']) expect(style(id).display).toBe('contents')
    for (const slot of document.querySelectorAll('[data-slot]:not([data-slot="conversation.input.attachments"], [data-slot="conversation.input.activity"])'))
      expect(getComputedStyle(slot).display).toBe('contents')
  })

  it('puts profile, access and model on the band first, then add, the text, the call button and send on the bubble\'s line', () => {
    const card = composer()
    const order = (element: Element) => Number(getComputedStyle(element).order)
    const line = [document.getElementById('add')!, card.querySelector('[data-input-scroll]')!, document.getElementById('activity')!, document.getElementById('send')!]
    const band = [document.getElementById('profile-wrap')!, document.getElementById('access')!, document.getElementById('model')!]
    expect(band.map(order)).toEqual([1, 2, 5])
    expect(line.map(order)).toEqual([8, 9, 10, 10])
    expect(Math.max(...band.map(order))).toBeLessThan(Math.min(...line.map(order)))
  })

  it('leaves room above the bubble for the band only while a band control shows', () => {
    expect(getComputedStyle(composer()).getPropertyValue('--vesta-composer-band').trim()).not.toBe('0px')
    expect(getComputedStyle(composer({ toolsHidden: true, standardHidden: true })).getPropertyValue('--vesta-composer-band').trim()).toBe('0px')
  })

  it('keeps a group DSH hides hidden', () => {
    composer({ toolsHidden: true, standardHidden: true })
    expect(style('tools').display).toBe('none')
    expect(style('standard').display).toBe('none')
  })

  it('draws the card itself clear: the bubble is its ::before', () => {
    expect(clear).toContain(getComputedStyle(composer()).backgroundColor)
  })

  it('draws every control clear', () => {
    composer()
    for (const id of ['add', 'profile', 'voice', 'send']) expect(clear).toContain(style(id).backgroundColor)
  })

  it('makes the empty text one control tall', () => {
    const card = composer()
    expect(getComputedStyle(card.querySelector('[data-composer-input]')!).minHeight).toBe('var(--vesta-composer-control)')
  })
})

describe('the call button and send', () => {
  const shown = (id: string) => style(id).visibility === 'visible'

  it('share one seat: the call button lays the next control over itself', () => {
    composer()
    expect(style('activity').marginRight).toBe('calc(-1 * var(--vesta-composer-control) - 6px)')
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
    expect(style('activity').marginRight).not.toBe('calc(-1 * var(--vesta-composer-control) - 6px)')
  })

  it('leave the call alone while it runs in the composer (DSH hides the left group)', () => {
    composer({ toolsHidden: true, standardHidden: true })
    expect(shown('activity')).toBe(true)
  })
})


describe('the composer\'s icons', () => {
  it('fill about two thirds of a control', () => {
    const root = getComputedStyle(document.documentElement)
    expect(root.getPropertyValue('--vesta-composer-control').trim()).toBe('34px')
    expect(root.getPropertyValue('--vesta-composer-icon').trim()).toBe('22px')
  })
})

describe('the composer\'s corners', () => {
  it('are squared off: about 30% of a control\'s height on its controls, 16px on the bubble', () => {
    const card = composer()
    expect(getComputedStyle(document.documentElement).getPropertyValue('--vesta-composer-control-radius').trim()).toBe('10px')
    expect(getComputedStyle(card).getPropertyValue('--vesta-composer-radius').trim()).toBe('16px')
    for (const id of ['add', 'send', 'profile']) expect(style(id).borderRadius).toBe('var(--vesta-composer-control-radius)')
  })
})

describe('the statistics under the composer', () => {
  it('look like the band\'s controls: one height, clear, the same corner, type and icon size', () => {
    composer()
    dock()
    for (const id of ['activity-pill', 'usage-pill', 'ring', 'profile']) {
      const pill = style(id)
      expect(pill.height).toBe('var(--vesta-composer-control)')
      expect(clear).toContain(pill.backgroundColor)
      expect(pill.borderRadius).toBe('var(--vesta-composer-control-radius)')
      expect(pill.fontSize).toBe('13px')
    }
    expect(getComputedStyle(document.querySelector('#ring > svg')!).width).toBe('var(--vesta-composer-icon)')
  })

  it('sit in a right-aligned row under the band and show every reading whole', () => {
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
