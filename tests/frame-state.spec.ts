/** The frame's rules: phone screens, the desktop sidebar, the right panel and the selected panel. */
import { describe, expect, it, vi } from 'vitest'
import { FrameController, layoutOf, PHONE_MAX, SIDEBAR_WIDTH } from '../src/client/frame/state.ts'

describe('phone', () => {
  it('starts on the chat list and goes to the chat when something is chosen', () => {
    const frame = new FrameController(375)
    expect(frame.frame.getSnapshot().listOpen).toBe(true)
    frame.selectPanel(null)
    expect(frame.frame.getSnapshot().listOpen).toBe(false)
    frame.showList()
    expect(frame.frame.getSnapshot().listOpen).toBe(true)
  })

  it('uses the full width for the list and keeps the right panel from taking room', () => {
    const frame = new FrameController(375)
    frame.openRightbar(true, false)
    const layout = layoutOf(frame.frame.getSnapshot())
    expect(layout).toMatchObject({ phone: true, sidebarWidth: 375, rightbarTrack: false, rightbarFits: false })
  })

  it('DSH\'s sidebar toggle moves between the list and the chat', () => {
    const frame = new FrameController(375)
    frame.toggleSidebar()
    expect(frame.frame.getSnapshot().listOpen).toBe(false)
  })
})

describe('desktop', () => {
  it('opens the sidebar on a wide window and closes it on a narrow one', () => {
    expect(new FrameController(1280).frame.getSnapshot().sidebarOpen).toBe(true)
    expect(new FrameController(900).frame.getSnapshot().sidebarOpen).toBe(false)
  })

  it('toggles the sidebar', () => {
    const frame = new FrameController(1280)
    frame.toggleSidebar()
    expect(layoutOf(frame.frame.getSnapshot()).sidebarWidth).toBe(0)
    frame.toggleSidebar()
    expect(layoutOf(frame.frame.getSnapshot()).sidebarWidth).toBe(SIDEBAR_WIDTH)
  })

  it('gives the right panel a track only when the chat keeps its minimum width', () => {
    const wide = new FrameController(1440)
    wide.openRightbar(true, false)
    expect(layoutOf(wide.frame.getSnapshot())).toMatchObject({ rightbarTrack: true, rightbarWidth: 576 })
    const narrow = new FrameController(900)
    narrow.toggleSidebar()
    narrow.openRightbar(true, false)
    expect(layoutOf(narrow.frame.getSnapshot()).rightbarTrack).toBe(false)
  })

  it('resets the screens when the window crosses between phone and desktop', () => {
    const frame = new FrameController(1280)
    frame.setWidth(PHONE_MAX - 1)
    expect(frame.frame.getSnapshot()).toMatchObject({ listOpen: false, sidebarOpen: false })
    frame.setWidth(1280)
    expect(frame.frame.getSnapshot().sidebarOpen).toBe(true)
  })
})

describe('panels and navigation', () => {
  it('publishes the selected panel and drops one that went away', () => {
    const frame = new FrameController(1280)
    const listener = vi.fn()
    frame.panelInfo.subscribe(listener)
    frame.selectPanel('plugins')
    expect(frame.panelInfo.getSnapshot()).toEqual({ activePanelId: 'plugins' })
    frame.retainPanels(['automation'])
    expect(frame.panelInfo.getSnapshot()).toEqual({ activePanelId: null })
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('aborts the previous navigation when a new one begins', () => {
    const frame = new FrameController(1280)
    const first = frame.beginNavigation()
    frame.beginNavigation()
    expect(first.aborted).toBe(true)
  })

  it('does not notify when the right panel reports the same presentation again', () => {
    const frame = new FrameController(1280)
    frame.openRightbar(true, false)
    const listener = vi.fn()
    frame.frame.subscribe(listener)
    frame.openRightbar(true, false)
    expect(listener).not.toHaveBeenCalled()
  })
})
