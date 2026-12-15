// @vitest-environment jsdom
/**
 * Pickers another plugin draws in DSH's dialog and opens from a composer pill (the working profile's): on a wide
 * screen the theme opens them at the pill, as the kit Sheet opens the model picker (kit/popover-place.ts places both);
 * on the phone, and for every other dialog, DSH's layer is left alone.
 */
import type { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { POPOVER_GAP, POPOVER_MARGIN, placePopover, popoverProperties } from '../src/client/kit/popover-place.ts'
import { anchorOf, anchorPicker, applyPickerAnchors } from '../src/client/sheets/anchor.ts'

const disposers: (() => void)[] = []
const ctx = { effect: (fn: () => (() => void) | undefined) => { const off = fn(); if (off !== undefined) disposers.push(off) } } as unknown as Context

afterEach(() => {
  for (const off of disposers.splice(0)) off()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

const COMPOSER = '<div id="root"><div data-composer-card><button id="pill" data-composer-control data-working-profile aria-haspopup="dialog" aria-expanded="true"></button></div></div>'
const layer = (content: string) => `<div role="presentation" id="layer"><div aria-hidden="true"></div><div role="dialog" aria-modal="true" id="dialog"><div><div><h2>Working profile</h2><button aria-label="Close"></button></div><div>${content}</div></div></div></div>`
const PICKER = '<div data-profile-picker="choices"><div role="radiogroup"><button role="radio" aria-checked="true">Auto</button></div></div>'

/** Give an element a box: jsdom lays nothing out. */
function box(el: HTMLElement, rect: { left: number; top: number; width: number; height: number }): void {
  el.getBoundingClientRect = () => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top, toJSON: () => ({}) })
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: rect.width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: rect.height })
}

describe('where a popover opens', () => {
  const viewport = { width: 1280, height: 800 }

  it('opens under its anchor, on the anchor\'s left edge, when there is room', () => {
    expect(placePopover({ left: 200, top: 100, bottom: 132 }, { width: 320, height: 240 }, viewport)).toEqual({ left: 200, top: 132 + POPOVER_GAP, origin: 'top left' })
  })

  it('opens above the anchor when it would leave the window below (a pill on the composer\'s foot)', () => {
    expect(placePopover({ left: 454, top: 726, bottom: 758 }, { width: 320, height: 240 }, viewport)).toEqual({ left: 454, top: 726 - POPOVER_GAP - 240, origin: 'bottom left' })
  })

  it('stays inside the window: never past the right edge, never past the left', () => {
    expect(placePopover({ left: 1200, top: 100, bottom: 132 }, { width: 320, height: 100 }, viewport).left).toBe(1280 - 320 - POPOVER_MARGIN)
    expect(placePopover({ left: -40, top: 100, bottom: 132 }, { width: 320, height: 100 }, viewport).left).toBe(POPOVER_MARGIN)
  })

  it('stays under the anchor when there is no room above either', () => {
    expect(placePopover({ left: 8, top: 40, bottom: 72 }, { width: 320, height: 760 }, viewport)).toMatchObject({ top: 72 + POPOVER_GAP, origin: 'top left' })
  })

  it('is handed to the styles as three custom properties', () => {
    expect(popoverProperties({ left: 454, top: 480, origin: 'bottom left' })).toEqual({ '--vesta-popover-left': '454px', '--vesta-popover-top': '480px', '--vesta-popover-origin': 'bottom left' })
  })
})

describe('a picker opened from a composer pill', () => {
  it('belongs to that pill: the working profile\'s picker to the working-profile control, any other dialog to none', () => {
    document.body.innerHTML = COMPOSER + layer(PICKER)
    expect(anchorOf(document.getElementById('dialog')!)).toBe(document.getElementById('pill'))
    document.body.innerHTML = COMPOSER + layer('<div data-vesta-capabilities=""></div>')
    expect(anchorOf(document.getElementById('dialog')!)).toBeUndefined()
  })

  it('prefers the pill marked expanded when two composers show one', () => {
    document.body.innerHTML = `<div data-composer-card><button id="other" data-working-profile aria-expanded="false"></button></div>${COMPOSER}${layer(PICKER)}`
    expect(anchorOf(document.getElementById('dialog')!)?.id).toBe('pill')
  })

  it('is placed at the pill on a wide screen: the layer is marked and carries the popover\'s place', () => {
    document.body.innerHTML = COMPOSER + layer(PICKER)
    vi.stubGlobal('innerWidth', 1280)
    vi.stubGlobal('innerHeight', 800)
    box(document.getElementById('pill')!, { left: 454, top: 726, width: 104, height: 32 })
    box(document.getElementById('dialog')!, { left: 0, top: 0, width: 320, height: 268 })
    expect(anchorPicker(document.getElementById('dialog')!, true)).toBe(true)
    const el = document.getElementById('layer')!
    expect(el.hasAttribute('data-vesta-anchored')).toBe(true)
    expect(el.style.getPropertyValue('--vesta-popover-left')).toBe('454px')
    expect(el.style.getPropertyValue('--vesta-popover-top')).toBe(`${String(726 - POPOVER_GAP - 268)}px`)
    expect(el.style.getPropertyValue('--vesta-popover-origin')).toBe('bottom left')
  })

  it('is let go on the phone, where it is the bottom sheet', () => {
    document.body.innerHTML = COMPOSER + layer(PICKER)
    const dialog = document.getElementById('dialog')!
    anchorPicker(dialog, true)
    expect(anchorPicker(dialog, false)).toBe(false)
    const el = document.getElementById('layer')!
    expect(el.hasAttribute('data-vesta-anchored')).toBe(false)
    expect(el.style.getPropertyValue('--vesta-popover-top')).toBe('')
  })

  it('stays DSH\'s centred dialog when its pill is not on the page', () => {
    document.body.innerHTML = layer(PICKER)
    expect(anchorPicker(document.getElementById('dialog')!, true)).toBe(false)
    expect(document.getElementById('layer')!.hasAttribute('data-vesta-anchored')).toBe(false)
  })

  it('is anchored as soon as DSH adds its layer, before the next paint, and only while the window is wide', async () => {
    let phone = false
    const listeners: (() => void)[] = []
    vi.stubGlobal('matchMedia', () => ({ get matches() { return phone }, addEventListener: (_: string, fn: () => void) => { listeners.push(fn) }, removeEventListener: () => {} }))
    document.body.innerHTML = COMPOSER
    applyPickerAnchors(ctx)
    document.body.insertAdjacentHTML('beforeend', layer(PICKER))
    await Promise.resolve()
    expect(document.getElementById('layer')!.hasAttribute('data-vesta-anchored')).toBe(true)
    // The window narrows to a phone's while the picker is open: it becomes the sheet.
    phone = true
    for (const fn of listeners) fn()
    expect(document.getElementById('layer')!.hasAttribute('data-vesta-anchored')).toBe(false)
  })

  it('leaves a dialog that is not such a picker alone', async () => {
    document.body.innerHTML = COMPOSER
    applyPickerAnchors(ctx)
    document.body.insertAdjacentHTML('beforeend', layer('<p>Settings</p>'))
    await Promise.resolve()
    expect(document.getElementById('layer')!.hasAttribute('data-vesta-anchored')).toBe(false)
  })
})
