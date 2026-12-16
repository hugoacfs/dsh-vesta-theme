// @vitest-environment jsdom
/**
 * The sheets layer over DSH's sheets and menus: the scrim's tap guard, the phone menus' exit, the
 * ⋯ card tags, Close buttons and modal focus, the flick exit, the kit Sheet's popover mode
 * (04 #8) and the gallery following its setting.
 */
import type { Context } from '@deepseek-ai/cordis'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Sheet } from '../src/client/kit/index.ts'
import { EXIT_MAX_MS, EXIT_MIN_MS, exitMotion } from '../src/client/kit/sheet-physics.ts'
import { applyMenus, cardOf, ghostOf } from '../src/client/sheets/menus.ts'
import { addCloseButton, applySheetAccess, wrapTab } from '../src/client/sheets/modal.ts'
import { applyScrim, openScrimSheet } from '../src/client/sheets/scrim.ts'
import { GalleryOverlay } from '../src/client/theme/GalleryOverlay.tsx'

const disposers: (() => void)[] = []
const ctx = { effect: (fn: () => (() => void) | undefined) => { const off = fn(); if (off !== undefined) disposers.push(off) } } as unknown as Context

afterEach(() => {
  for (const off of disposers.splice(0)) off()
  cleanup()
  document.body.replaceChildren()
  vi.useRealTimers()
})

const STATS = '<div role="dialog" id="stats"><div><span>Session statistics</span></div><dl data-session-stats-details><dt>LLM time</dt><dd>2m</dd></dl></div>'

describe('the flick exit', () => {
  it('uses the exit curve over dur-slow when the release has no speed', () => {
    expect(exitMotion(400, 0)).toEqual({ duration: EXIT_MAX_MS, easing: 'var(--vesta-ease-exit)' })
  })

  it('keeps a hard flick\'s speed: shorter, never under the floor, starting at the release speed', () => {
    const fast = exitMotion(400, 3)
    expect(fast.duration).toBe(EXIT_MIN_MS)
    // Starting slope = release speed over the average speed: 3 px/ms over 400 px in 140 ms is 1.05, so y1 = 0.25 * 1.05.
    expect(fast.easing).toBe('cubic-bezier(0.25, 0.263, 0.5, 1)')
    const medium = exitMotion(400, 1.6)
    expect(medium.duration).toBe(250)
    expect(medium.duration).toBeLessThan(EXIT_MAX_MS)
  })
})

describe('the scrim', () => {
  it('serves DSH\'s menus only in the phone frame or as a ⋯ card, the statistics panels, and the + sheet only while the composer is empty', () => {
    document.body.innerHTML = '<div data-menu-material id="menu"></div>'
    expect(openScrimSheet()).toBeUndefined()
    document.getElementById('menu')!.dataset.vestaCard = 'actions'
    expect(openScrimSheet()?.id).toBe('menu')
    document.body.innerHTML = STATS
    expect(openScrimSheet()?.id).toBe('stats')
    document.body.innerHTML = '<div data-composer-card><div data-composer-input><p></p></div><div data-trigger-menu id="add"></div></div>'
    expect(openScrimSheet()?.id).toBe('add')
    document.querySelector('[data-composer-input] p')!.innerHTML = '<span data-lexical-text="true">/</span>'
    expect(openScrimSheet()).toBeUndefined()
  })

  it('swallows the click that follows a press on the dim, and only that click', () => {
    document.body.innerHTML = `<div data-vesta-shell><button id="back">Back</button></div>${STATS}`
    applyScrim(ctx)
    expect(document.querySelector('body > [data-vesta-scrim]')?.getAttribute('aria-hidden')).toBe('true')
    const back = document.getElementById('back')!
    const onBack = vi.fn()
    back.addEventListener('click', onBack)
    back.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }))
    expect(document.documentElement.dataset.vestaScrimHold).toBe('')
    // The panel goes (its plugin closes it on the press); iOS then synthesises the click on what is underneath.
    document.getElementById('stats')!.remove()
    back.click()
    expect(onBack).not.toHaveBeenCalled()
    expect(document.documentElement.dataset.vestaScrimHold).toBeUndefined()
    back.click()
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('leaves presses inside the sheet alone', () => {
    document.body.innerHTML = `<div data-vesta-shell></div>${STATS}`
    applyScrim(ctx)
    document.getElementById('stats')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }))
    expect(document.documentElement.dataset.vestaScrimHold).toBeUndefined()
  })
})

describe('DSH\'s menus', () => {
  it('names the ⋯ card from the expanded button', () => {
    document.body.innerHTML = '<button data-context-menu-trigger aria-expanded="true"></button>'
    expect(cardOf()).toBe('actions')
    document.body.innerHTML = '<button aria-label="More conversation views" aria-expanded="true"></button>'
    expect(cardOf()).toBe('views')
    document.body.innerHTML = '<button aria-expanded="true"></button>'
    expect(cardOf()).toBeUndefined()
  })

  it('makes an inert, hidden copy that leaves and then goes', () => {
    document.body.innerHTML = '<div data-menu-material data-menu-phase="dismiss" id="m"><button role="menuitem" id="row">Copy</button></div>'
    const ghost = ghostOf(document.getElementById('m')!, document.body)
    expect(ghost.dataset.vestaGhost).toBe('')
    expect(ghost.dataset.menuPhase).toBe('vesta-exit')
    expect(ghost.inert).toBe(true)
    expect(ghost.getAttribute('aria-hidden')).toBe('true')
    expect(ghost.querySelector('[id]')).toBeNull()
    ghost.dispatchEvent(new Event('animationend'))
    expect(ghost.isConnected).toBe(false)
  })

  it('tags a ⋯ card while open and gives a leaving phone menu its exit copy', async () => {
    document.body.innerHTML = '<div data-vesta-phone></div><button data-context-menu-trigger aria-expanded="true"></button>'
    applyMenus(ctx)
    const menu = document.createElement('div')
    menu.setAttribute('data-menu-material', 'translucent')
    document.body.append(menu)
    await Promise.resolve()
    expect(menu.dataset.vestaCard).toBe('actions')
    menu.remove()
    await Promise.resolve()
    const ghost = document.querySelector<HTMLElement>('[data-vesta-ghost]')
    expect(ghost?.dataset.vestaCard).toBe('actions')
  })

  it('leaves a menu a drag already took off screen without a copy', async () => {
    document.body.innerHTML = '<div data-vesta-phone></div>'
    applyMenus(ctx)
    const menu = document.createElement('div')
    menu.setAttribute('data-menu-material', '')
    document.body.append(menu)
    await Promise.resolve()
    menu.dataset.vestaLeaving = ''
    menu.remove()
    await Promise.resolve()
    expect(document.querySelector('[data-vesta-ghost]')).toBeNull()
  })
})

describe('ways out', () => {
  it('gives a sheet one Close that closes it the way Escape does', () => {
    document.body.innerHTML = STATS
    const sheet = document.getElementById('stats')!
    const escape = vi.fn()
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') escape() }, { once: true })
    const button = addCloseButton(sheet)
    expect(addCloseButton(sheet)).toBe(button)
    expect(button.getAttribute('aria-label')).toBe('Close')
    button.click()
    expect(escape).toHaveBeenCalledOnce()
  })

  it('adds the Close to the statistics panels as they open', async () => {
    applySheetAccess(ctx)
    document.body.insertAdjacentHTML('beforeend', STATS)
    await Promise.resolve()
    expect(document.querySelector('#stats > [data-vesta-sheet-close]')).not.toBeNull()
  })

  it('makes the app inert while a DSH modal is open and gives focus back after', async () => {
    document.body.innerHTML = '<div id="root"><button id="opener">Settings</button></div>'
    applySheetAccess(ctx)
    const opener = document.getElementById('opener')!
    opener.focus()
    document.body.insertAdjacentHTML('beforeend', '<div role="presentation" id="layer"><div role="dialog" aria-modal="true" tabindex="-1" data-shortcut-modal="settings"><button id="close">Close</button></div></div>')
    await Promise.resolve()
    expect(document.getElementById('root')!.inert).toBe(true)
    document.getElementById('close')!.focus()
    document.getElementById('layer')!.remove()
    ;(document.activeElement as HTMLElement | null)?.blur()
    await Promise.resolve()
    expect(document.getElementById('root')!.inert).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('wraps Tab inside a modal', () => {
    document.body.innerHTML = '<div role="dialog" id="d"><button id="a">A</button><button id="b">B</button></div>'
    for (const el of document.querySelectorAll('button')) el.getClientRects = () => [{}] as unknown as DOMRectList
    const dialog = document.getElementById('d')!
    document.getElementById('b')!.focus()
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    expect(wrapTab(dialog, tab)).toBe(true)
    expect(document.activeElement?.id).toBe('a')
    expect(wrapTab(dialog, new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true }))).toBe(true)
    expect(document.activeElement?.id).toBe('b')
  })
})

describe('the kit Sheet as a popover', () => {
  it('places itself under its anchor and returns focus to it', () => {
    const anchor = document.createElement('button')
    document.body.append(anchor)
    anchor.getBoundingClientRect = () => ({ left: 200, right: 230, top: 10, bottom: 40, width: 30, height: 30, x: 200, y: 10, toJSON: () => ({}) })
    const { rerender } = render(<Sheet open onClose={() => {}} title="More" anchor={anchor}><p>Row</p></Sheet>)
    const layer = document.querySelector<HTMLElement>('[data-vesta-sheet]')!
    expect(layer.style.getPropertyValue('--vesta-popover-top')).toBe('46px')
    expect(layer.style.getPropertyValue('--vesta-popover-left')).toBe('200px')
    rerender(<Sheet open={false} onClose={() => {}} title="More" anchor={anchor}><p>Row</p></Sheet>)
    expect(document.activeElement).toBe(anchor)
  })
})

describe('the gallery', () => {
  it('opens when its setting arrives after the first render', () => {
    location.hash = '#vesta-gallery'
    let on = false
    const listeners = new Set<() => void>()
    const subscribe = (l: () => void): (() => void) => { listeners.add(l); return () => { listeners.delete(l) } }
    render(<GalleryOverlay enabled={() => on} subscribe={subscribe} />)
    expect(document.querySelector('[aria-label="Close gallery"]')).toBeNull()
    act(() => { on = true; for (const l of listeners) l() })
    expect(document.querySelector('[aria-label="Close gallery"]')).not.toBeNull()
    history.replaceState(null, '', location.pathname)
  })
})
