// @vitest-environment jsdom
/**
 * The phone shell and the desktop frame on the Hearth tokens: the push between the list and the chat (and its
 * reduced-motion crossfade), the edge swipe's release, each screen's own safe areas and status-bar colour, and the
 * desktop chrome (sidebar collapse, the quiet top-bar buttons on one line).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { settleShare } from '../src/client/frame/EdgeSwipe.tsx'
import { Frame, type FrameProps } from '../src/client/frame/Frame.tsx'
import { ThemePresenter } from '../src/client/frame/presenter.ts'
import { FrameController, SIDEBAR_WIDTH, statusSurface, type FrameState } from '../src/client/frame/state.ts'
import { coverViewport, VIEWPORT_FIT } from '../src/client/theme/viewport.ts'
import type { ThemeSnapshot } from '../src/client/dsh.ts'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src/client/frame/Frame.module.css'), 'utf8')
/** The declarations of one rule, by its exact selector (the first such rule). */
const rule = (selector: string, sheet = css) => {
  const start = sheet.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(start, sheet.indexOf('}', start))
}
/** The reduced-motion blocks of the sheet. */
const reduced = css.split('@media (prefers-reduced-motion: reduce)').slice(1).map(block => block.slice(0, block.indexOf('\n}\n'))).join('\n')

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

function frame(state: Partial<FrameState>, showList = vi.fn()) {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const full: FrameState = { width: 390, listOpen: false, sidebarOpen: false, rightbar: { shown: false, track: false, fullscreen: false }, panel: null, ...state }
  const props = {
    renderSlot: (name: string) => name === 'sidebar' ? <nav data-testid="list" /> : null,
    useFrame: (select: (value: FrameState) => unknown) => select(full),
    usePanelInfo: (select: (value: { activePanelId: null }) => unknown) => select({ activePanelId: null }),
    useSessions: (select: (value: { byId: object }) => unknown) => select({ byId: {} }),
    setWidth: () => {}, showList, productTitle: 'Vesta', backLabel: 'Back to chats', panelBackLabel: 'Back to the chat',
  } as unknown as FrameProps
  return render(<Frame {...props} />)
}

describe('the phone push between the list and the chat', () => {
  it('clips the phone frame without making the screens a horizontal scroll container', () => {
    expect(rule('.frame[data-vesta-phone]')).toContain('overflow: clip;')
    expect(rule('.frame')).toContain('overflow: hidden;')
  })

  it('keeps only the front screen interactive, including the chat footer and panel', () => {
    for (const listOpen of [true, false]) {
      const view = frame({ listOpen })
      const shell = view.container.querySelector('[data-vesta-shell]')!
      const inert = Array.from(shell.children).slice(0, 4).map(region => region.hasAttribute('inert'))
      expect(inert).toEqual([!listOpen, listOpen, listOpen, listOpen])
      view.unmount()
    }
  })

  it('slides the chat over the list in the slow duration on the spring, the list drifting 30% left and dimming', () => {
    expect(rule('.frame')).toMatch(/--vesta-push-duration: var\(--vesta-dur-slow\);/)
    expect(rule('.frame')).toMatch(/--vesta-push-time: calc\(var\(--vesta-push-duration\) \* var\(--vesta-settle, 1\)\);/)
    expect(rule('.frame[data-vesta-phone] :is(.sidebar, .center, .rightbar, .bottom)')).toMatch(/transform var\(--vesta-push-time\) var\(--vesta-ease-spring\)/)
    expect(rule('.frame[data-vesta-phone] .sidebar')).toMatch(/transform: translateX\(calc\(\(var\(--vesta-p\) - 1\) \* 30%\)\);/)
    expect(rule('.frame[data-vesta-phone] :is(.center, .rightbar, .bottom)')).toMatch(/transform: translateX\(calc\(var\(--vesta-p\) \* 100%\)\);/)
    const dim = rule('.frame[data-vesta-phone] .sidebar::after')
    expect(dim).toMatch(/opacity: calc\(\(1 - var\(--vesta-p\)\) \* 0\.4\);/)
    expect(dim).toMatch(/pointer-events: none;/)
    // The chat's edge shadow is always there (off screen at rest), so it lasts through the whole move.
    expect(rule('.frame[data-vesta-phone] .center')).toMatch(/box-shadow:/)
  })

  it('crossfades instead under reduced motion: no slide, the chat fading over the list in the base duration', () => {
    expect(reduced).toMatch(/\.frame\[data-vesta-phone\] \{\s*--vesta-push-duration: var\(--vesta-dur-base\);/)
    expect(reduced).toMatch(/\.frame\[data-vesta-phone\] :is\(\.sidebar, \.center, \.rightbar, \.bottom\) \{\s*transform: none;/)
    expect(reduced).toMatch(/\.frame\[data-vesta-phone\] :is\(\.center, \.rightbar, \.bottom\) \{\s*opacity: calc\(1 - var\(--vesta-p\)\);/)
    expect(reduced).toMatch(/\.frame\[data-vesta-phone\] \.sidebar::after \{\s*display: none;/)
  })

  it('hides the covered screen only once the move has ended', () => {
    expect(rule('.frame[data-vesta-phone]:not([data-list-open], [data-vesta-swiping]) .sidebar,\n.frame[data-vesta-phone][data-list-open]:not([data-vesta-swiping]) :is(.center, .rightbar, .bottom)'))
      .toMatch(/visibility: hidden;\s*transition-delay: 0s, 0s, var\(--vesta-push-time\);/)
  })
})

describe('the right panel on the phone: a screen over its chat', () => {
  /** DSH's panel as it stands open in the frame's right region. */
  const withPanel = (view: ReturnType<typeof frame>, collapse: () => void, hidden = false) => {
    const region = view.container.querySelector('[data-vesta-shell] > :nth-child(3)')!
    region.innerHTML = `<div data-sidebar-right-session="a"${hidden ? ' hidden' : ''}><div data-sidebar-right-open="true"><button type="button" data-sidebar-right-toggle="true"></button></div></div>`
    region.querySelector('button')!.addEventListener('click', collapse)
    return region
  }
  const shown = { rightbar: { shown: true, track: false, fullscreen: true } }

  it('goes back to the chat by pressing DSH\'s own close button, not to the list', () => {
    const showList = vi.fn(); const collapse = vi.fn()
    const view = frame(shown, showList)
    withPanel(view, collapse)
    const back = view.container.querySelector<HTMLButtonElement>('[data-vesta-back]')!
    expect(back.getAttribute('aria-label')).toBe('Back to the chat')
    fireEvent.click(back)
    expect(collapse).toHaveBeenCalledTimes(1)
    expect(showList).not.toHaveBeenCalled()
  })

  it('goes to the list when DSH draws no such button, or only another chat\'s hidden panel has one', () => {
    const showList = vi.fn(); const collapse = vi.fn()
    const view = frame(shown, showList)
    withPanel(view, collapse, true)
    fireEvent.click(view.container.querySelector('[data-vesta-back]')!)
    expect(collapse).not.toHaveBeenCalled()
    expect(showList).toHaveBeenCalledTimes(1)
  })

  it('keeps the covered chat out of reach while the panel is in front, and only then', () => {
    expect(frame(shown).container.querySelector('[data-vesta-shell] > :nth-child(2)')!.hasAttribute('inert')).toBe(true)
    cleanup()
    expect(frame({}).container.querySelector('[data-vesta-shell] > :nth-child(2)')!.hasAttribute('inert')).toBe(false)
    cleanup()
    expect(frame({ ...shown, width: 1280 }).container.querySelector('[data-vesta-shell] > :nth-child(2)')!.hasAttribute('inert')).toBe(false)
  })

  it('follows the finger on its own region, then carries on off the screen while DSH puts it away', () => {
    vi.useFakeTimers()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800, toJSON: () => ({}) })
    Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} })
    const showList = vi.fn(); const collapse = vi.fn()
    const view = frame(shown, showList)
    const region = withPanel(view, collapse)
    const strip = view.container.querySelector('[data-vesta-edge-swipe]')!
    fireEvent.pointerDown(strip, { pointerId: 1, button: 0, clientX: 0 })
    fireEvent.pointerMove(strip, { pointerId: 1, clientX: 300 })
    expect(region.hasAttribute('data-vesta-swiping')).toBe(true)
    expect(view.container.querySelector('[data-vesta-shell]')!.hasAttribute('data-vesta-swiping')).toBe(false)
    fireEvent.pointerUp(strip, { pointerId: 1, clientX: 300 })
    expect(collapse).toHaveBeenCalledTimes(1)
    expect(showList).not.toHaveBeenCalled()
    expect(region.hasAttribute('data-vesta-panel-leaving')).toBe(true)
    vi.advanceTimersByTime(500)
    expect(region.hasAttribute('data-vesta-panel-leaving')).toBe(false)
    expect(rule('.frame[data-vesta-phone] .rightbar[data-vesta-swiping]')).toMatch(/translateX\(calc\(var\(--vesta-swipe, 0\) \* 100%\)\);\s*transition: none;/)
    expect(rule('.frame[data-vesta-phone] .rightbar[data-vesta-panel-leaving]')).toMatch(/transform: translateX\(100%\);/)
  })
})

describe('the edge swipe\'s release', () => {
  it('settles in a time scaled to the distance left, shorter after a flick, never under a third of the push', () => {
    expect(settleShare(0, true, false)).toBe(1)
    expect(settleShare(0.5, true, false)).toBe(0.5)
    expect(settleShare(0.5, true, true)).toBe(0.35)
    expect(settleShare(0, true, true)).toBeCloseTo(0.6)
    expect(settleShare(0.9, true, false)).toBe(0.35)
    expect(settleShare(0.2, false, false)).toBe(0.35)
    expect(settleShare(0.8, false, false)).toBeCloseTo(0.8)
  })

  it('marks the frame as settling at that share for the length of the push, then clears it', () => {
    vi.useFakeTimers()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800, toJSON: () => ({}) })
    Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} })
    const showList = vi.fn()
    const view = frame({}, showList)
    const shell = view.container.querySelector<HTMLElement>('[data-vesta-shell]')!
    const strip = view.container.querySelector('[data-vesta-edge-swipe]')!
    fireEvent.pointerDown(strip, { pointerId: 1, button: 0, clientX: 0, timeStamp: 0 })
    fireEvent.pointerMove(strip, { pointerId: 1, clientX: 300, timeStamp: 2000 })
    expect(shell.hasAttribute('data-vesta-swiping')).toBe(true)
    expect(shell.style.getPropertyValue('--vesta-swipe')).toBe('0.75')
    fireEvent.pointerUp(strip, { pointerId: 1, clientX: 300, timeStamp: 2001 })
    expect(showList).toHaveBeenCalledOnce()
    expect(shell.hasAttribute('data-vesta-swiping')).toBe(false)
    expect(shell.hasAttribute('data-vesta-settling')).toBe(true)
    expect(shell.style.getPropertyValue('--vesta-settle')).toBe('0.350')
    vi.advanceTimersByTime(400)
    expect(shell.hasAttribute('data-vesta-settling')).toBe(false)
    expect(shell.style.getPropertyValue('--vesta-settle')).toBe('')
  })

  it('springs back from a short slow drag, settling over what it travelled', () => {
    vi.useFakeTimers()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800, toJSON: () => ({}) })
    Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} })
    const showList = vi.fn()
    const view = frame({}, showList)
    const shell = view.container.querySelector<HTMLElement>('[data-vesta-shell]')!
    const strip = view.container.querySelector('[data-vesta-edge-swipe]')!
    fireEvent.pointerDown(strip, { pointerId: 1, button: 0, clientX: 0, timeStamp: 0 })
    fireEvent.pointerMove(strip, { pointerId: 1, clientX: 100, timeStamp: 1000 })
    fireEvent.pointerUp(strip, { pointerId: 1, clientX: 100, timeStamp: 1500 })
    expect(showList).not.toHaveBeenCalled()
    expect(shell.style.getPropertyValue('--vesta-settle')).toBe('0.350')
  })
})

describe('safe areas and the status bar', () => {
  it('lets each screen paint its own strips: body loses its top and bottom padding while the frame is there', () => {
    expect(rule(':global(body:has([data-vesta-shell]))')).toMatch(/padding-top: 0;\s*padding-bottom: 0;/)
    expect(rule('.frame')).toMatch(/--vesta-inset-top: env\(safe-area-inset-top, 0px\);/)
    expect(rule('.frame')).toMatch(/--vesta-inset-bottom: env\(safe-area-inset-bottom, 0px\);/)
    expect(rule('.sidebar')).toMatch(/padding-top: var\(--vesta-inset-top\);[\s\S]*background: var\(--vesta-sidebar/)
    expect(rule('.center')).toMatch(/padding-top: var\(--vesta-inset-top\);\s*padding-bottom: var\(--vesta-inset-bottom\);\s*background: var\(--vesta-canvas/)
    // The home indicator is under an open keyboard.
    expect(rule(':global(html[data-vesta-keyboard]) .frame')).toMatch(/--vesta-inset-bottom: 0px;/)
    // The phone's bar buttons sit under the status bar strip.
    expect(rule('.back')).toMatch(/top: var\(--vesta-inset-top\);/)
  })

  it('colours the status bar like the screen in front: the list on the phone, the chat otherwise', () => {
    const phone = new FrameController(390)
    expect(statusSurface(phone.frame.getSnapshot())).toBe('sidebar')
    phone.selectPanel(null)
    expect(statusSurface(phone.frame.getSnapshot())).toBe('canvas')
    expect(statusSurface(new FrameController(1280).frame.getSnapshot())).toBe('canvas')
    // Settings' full-screen sheet covers the chat on the phone in the list's colour; on desktop it is a window over the canvas.
    expect(statusSurface(phone.frame.getSnapshot(), true)).toBe('sidebar')
    expect(statusSurface(new FrameController(1280).frame.getSnapshot(), true)).toBe('canvas')
  })

  it('puts that surface\'s palette colour in the theme-color meta, and follows palette changes', () => {
    const presenter = new ThemePresenter()
    const snapshot = (sidebar: string, canvas: string) => ({
      preference: 'dark', active: { colorScheme: 'dark', tokens: { '--vesta-sidebar': sidebar, '--vesta-canvas': canvas } },
    }) as unknown as ThemeSnapshot
    presenter.apply(snapshot('#181716', '#1e1d1c'))
    const meta = () => document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content
    expect(meta()).toBe('#1e1d1c')
    presenter.setSurface('sidebar')
    expect(meta()).toBe('#181716')
    presenter.apply(snapshot('#f1efec', '#f7f6f4'))
    expect(meta()).toBe('#f1efec')
    presenter.setSurface('canvas')
    expect(meta()).toBe('#f7f6f4')
    presenter.dispose()
    expect(meta()).toBeUndefined()
  })

  it('runs the page edge to edge (viewport-fit=cover), once, leaving a page that chose its own fit alone', () => {
    const meta = document.createElement('meta')
    meta.name = 'viewport'
    meta.content = 'width=device-width, initial-scale=1'
    document.head.append(meta)
    const restore = coverViewport(document)
    expect(meta.content).toBe(`width=device-width, initial-scale=1, ${VIEWPORT_FIT}`)
    coverViewport(document)()
    expect(meta.content).toBe(`width=device-width, initial-scale=1, ${VIEWPORT_FIT}`)
    restore()
    expect(meta.content).toBe('width=device-width, initial-scale=1')
    meta.content = 'width=device-width, viewport-fit=contain'
    coverViewport(document)()
    expect(meta.content).toBe('width=device-width, viewport-fit=contain')
    meta.remove()
    expect(() => { coverViewport(document)() }).not.toThrow()
  })
})

describe('the desktop frame', () => {
  it('slides the full sidebar while its grid column switches width once', () => {
    const view = frame({ width: 1280, sidebarOpen: true })
    const shell = view.container.querySelector<HTMLElement>('[data-vesta-shell]')!
    expect(shell.style.getPropertyValue('--vesta-sidebar-full-width')).toBe(`${SIDEBAR_WIDTH}px`)
    expect(view.getByTestId('list').parentElement?.className).toMatch(/sidebarInner/)
    expect(rule('.frame')).toMatch(/transition: --vesta-rightbar-width var\(--vesta-dur-slow\) var\(--vesta-ease-spring\);/)
    expect(rule('.frame:not([data-vesta-phone]) .sidebar')).toMatch(/position: absolute;[^}]*width: var\(--vesta-sidebar-full-width\);\s*transition: transform var\(--vesta-dur-slow\) var\(--vesta-ease-spring\);/)
    expect(rule('.frame:not([data-vesta-phone]):not([data-sidebar-open]) .sidebar')).toMatch(/transform: translateX\(-100%\);/)
    expect(reduced).toMatch(/\.frame:not\(\[data-vesta-phone\]\) \.sidebar \{\s*transition: none;/)
  })

  it('puts every top bar on a 4pt grid (48px desktop, 44pt phone) with its buttons centred on one line', () => {
    expect(rule('.frame')).toMatch(/--vesta-bar-height: var\(--vesta-space-48\);\s*--vesta-chrome-button: var\(--vesta-space-32\);/)
    expect(rule('.frame[data-vesta-phone]')).toMatch(/--vesta-bar-height: var\(--vesta-target\);/)
    expect(css).toMatch(/@media \(pointer: coarse\) \{\s*\.frame \{\s*--vesta-chrome-button: var\(--vesta-target\);/)
    expect(rule('.frame :global(header[data-window-drag]:has(> [data-conversation-header-leading]))'))
      .toMatch(/padding-top: calc\(\(var\(--vesta-bar-height\) - var\(--vesta-chrome-button\)\) \/ 2\);/)
    expect(rule('.frame:not([data-vesta-phone]) :global([data-vesta-chats]:not([data-phone]) > header[data-window-drag])'))
      .toMatch(/grid-template-rows: var\(--vesta-bar-height\) var\(--vesta-target\);/)
  })

  it('draws the sidebar toggle, the right-panel toggle and their neighbours as quiet buttons with a pressed state', () => {
    const buttons = ".frame :is(.leading :global(button), :global([data-vesta-chats]:not([data-phone]) > header[data-window-drag] > span:last-child > button), :global([data-slot='conversation.session.header'] :is([data-conversation-header-corner] button, button[data-context-menu-trigger])))"
    const base = rule(buttons)
    for (const d of ['width: var(--vesta-chrome-button);', 'height: var(--vesta-chrome-button);', 'background: transparent;', 'color: var(--vesta-label-2);', 'border-radius: var(--vesta-chrome-radius);']) expect(base).toContain(d)
    // The scale's corner for the size: 8 at 32 (desktop), 12 at 44 (touch).
    expect(rule('.frame')).toContain('--vesta-chrome-radius: var(--vesta-radius-sm);')
    expect(rule(`${buttons}:is(:active, [aria-expanded='true']):not(:disabled)`)).toMatch(/background: var\(--vesta-pressed\);/)
    expect(rule(`${buttons}:active:not(:disabled)`)).toMatch(/transform: scale\(0\.92\);/)
    expect(reduced).toContain(`${buttons}:active:not(:disabled) {\n    transform: none;`)
  })
})

describe('shared right sidebar divider', () => {
  const rightbar = { shown: true, track: true, fullscreen: false }
  afterEach(() => localStorage.removeItem('vesta.frame.right-share.v1'))
  it('adjusts the slot width, remembers a share across panels, clamps on resize and resets', () => {
    const first = frame({ width: 1500, rightbar, sidebarOpen: true })
    const handle = first.getByRole('separator', { name: 'Right sidebar width' })
    expect(handle.getAttribute('aria-valuenow')).toBe('600')
    fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(handle.closest('[data-vesta-shell]')?.getAttribute('style')).toContain('--vesta-rightbar-width: 632px')
    fireEvent.keyDown(handle, { key: 'ArrowRight', shiftKey: true })
    expect(handle.getAttribute('aria-valuenow')).toBe('624')
    first.unmount()
    const next = frame({ width: 800, rightbar })
    const divider = next.getByRole('separator')
    expect(divider.getAttribute('aria-valuenow')).toBe('380')
    fireEvent.keyDown(divider, { key: 'Home' })
    expect(divider.getAttribute('aria-valuenow')).toBe('320')
    fireEvent.keyDown(divider, { key: 'ArrowLeft' })
    fireEvent.doubleClick(divider)
    expect(divider.getAttribute('aria-valuenow')).toBe('320')
  })
  it('keeps both halves of the drag target above the docked tab cells', () => {
    expect(rule('.divider')).toContain('z-index: calc(var(--vesta-z-sticky) + 2)')
  })
  it('stays out of phone, fullscreen, closed and overlay panels', () => {
    for (const state of [{ width: 390, rightbar }, { width: 1400, rightbar: { ...rightbar, fullscreen: true } },
      { width: 1400 }, { width: 1000, rightbar, sidebarOpen: true }]) {
      const view = frame(state)
      expect(view.queryByRole('separator')).toBeNull()
      view.unmount()
    }
  })
})
