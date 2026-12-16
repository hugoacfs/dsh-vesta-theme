/**
 * The phone's screens in the browser's history: opening a chat adds one entry, the system back shows the list instead
 * of leaving the app, the frame's own back button steps the history back too, and forward shows the chat again.
 * A chat's right panel is one more screen over it. Desktop adds nothing.
 */
import { describe, expect, it } from 'vitest'
import { FrameController } from '../src/client/frame/state.ts'
import { entryDepth, trackHistory, type HistoryHost } from '../src/client/frame/history.ts'

/** A browser history: a stack of states, with back and forward delivered as `popstate` on `flush`. */
function fakeWindow() {
  const stack: unknown[] = [null]
  let index = 0
  const listeners = new Set<() => void>()
  const queue: (() => void)[] = []
  const go = (step: number) => () => {
    if (index + step < 0 || index + step >= stack.length) return
    index += step
    for (const listener of [...listeners]) listener()
  }
  const host: HistoryHost = {
    history: {
      get state() { return stack[index] },
      pushState: (data) => { stack.splice(index + 1); stack.push(data); index += 1 },
      back: () => { queue.push(go(-1)) },
      go: (delta) => { queue.push(go(delta)) },
    },
    addEventListener: (_type, listener) => { listeners.add(listener) },
    removeEventListener: (_type, listener) => { listeners.delete(listener) },
  }
  return {
    host,
    /** The user's back and forward (the gesture or the button). */
    back: () => { go(-1)() },
    forward: () => { go(1)() },
    /** Deliver the `popstate` of `history.back()` calls made by the page. */
    flush: () => { for (const run of queue.splice(0)) run() },
    get length() { return stack.length },
    get index() { return index },
    get listeners() { return listeners.size },
  }
}

/** DSH's panel: what its buttons do to the frame (it reports its state back to it). */
const panelOf = (frame: FrameController) => ({ open: () => { frame.openRightbar(false, true) }, close: () => { frame.closeRightbar() } })
const track = (frame: FrameController, host: HistoryHost) => trackHistory(frame, host, panelOf(frame))
const listOpen = (frame: FrameController) => frame.frame.getSnapshot().listOpen

describe('phone history', () => {
  it('adds one entry when a chat opens, and the system back shows the list', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    track(frame, win.host)
    expect(win.length).toBe(1)
    frame.selectPanel(null)
    expect(win.length).toBe(2)
    expect(entryDepth(win.host.history.state)).toBe(1)
    win.back()
    expect(listOpen(frame)).toBe(true)
    expect(win.index).toBe(0)
    // Following the history writes nothing back to it.
    expect(win.length).toBe(2)
  })

  it('goes forward to the chat again', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    track(frame, win.host)
    frame.selectPanel(null)
    win.back()
    win.forward()
    expect(listOpen(frame)).toBe(false)
    expect(win.length).toBe(2)
  })

  it('steps the history back when the frame\'s own back button or swipe returns to the list', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    track(frame, win.host)
    frame.selectPanel(null)
    frame.showList()
    win.flush()
    expect(win.index).toBe(0)
    expect(listOpen(frame)).toBe(true)
    // The next chat gets a fresh entry; the system back then lands on the list, not outside the app.
    frame.selectPanel(null)
    expect(win.index).toBe(1)
    win.back()
    expect(listOpen(frame)).toBe(true)
  })

  it('gives a chat opened before the step back arrived its own entry, and stays on it', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    track(frame, win.host)
    frame.selectPanel(null)
    frame.showList()
    frame.selectPanel(null)
    win.flush()
    expect(listOpen(frame)).toBe(false)
    expect(entryDepth(win.host.history.state)).toBe(1)
  })

  it('does not add a second entry for a chat opened from a chat, or after a reload on a chat', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    win.host.history.pushState({ vestaScreen: 'chat' }, '')
    track(frame, win.host)
    frame.selectPanel(null)
    frame.selectPanel('tasks')
    expect(win.length).toBe(2)
  })

  it('stops when disposed', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    const stop = track(frame, win.host)
    stop()
    frame.selectPanel(null)
    expect(win.length).toBe(1)
    expect(win.listeners).toBe(0)
  })
})

describe('the right panel as a screen over its chat', () => {
  const opened = () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    track(frame, win.host)
    frame.selectPanel(null)
    panelOf(frame).open()
    return { frame, win, shown: () => frame.frame.getSnapshot().rightbar.shown }
  }

  it('has its own entry: the system back closes it and stays on the chat, then shows the list', () => {
    const { frame, win, shown } = opened()
    expect([win.length, entryDepth(win.host.history.state)]).toEqual([3, 2])
    win.back()
    expect([shown(), listOpen(frame)]).toEqual([false, false])
    win.back()
    expect(listOpen(frame)).toBe(true)
    expect([win.index, win.length]).toEqual([0, 3])
  })

  it('opens again when the browser goes forward to it', () => {
    const { win, shown } = opened()
    win.back()
    win.forward()
    expect(shown()).toBe(true)
    expect(win.length).toBe(3)
  })

  it('steps the history back when the panel closes by its own or the frame\'s button', () => {
    const { frame, win } = opened()
    panelOf(frame).close()
    win.flush()
    expect([win.index, entryDepth(win.host.history.state), listOpen(frame)]).toEqual([1, 1, false])
  })

  it('gives a chat whose panel was left open both entries, and drops both when the list comes forward', () => {
    const { frame, win } = opened()
    frame.showList()
    win.flush()
    expect(win.index).toBe(0)
    frame.showChat()
    expect([win.index, entryDepth(win.host.history.state)]).toEqual([2, 2])
  })

  it('settles on what is open when the panel comes and goes before a step back has arrived', () => {
    const { frame, win, shown } = opened()
    // Another chat's panel: DSH reports the old one gone, then the new one there.
    panelOf(frame).close()
    panelOf(frame).open()
    win.flush()
    expect([shown(), entryDepth(win.host.history.state)]).toEqual([true, 2])
    // Closed, then back to the list, before the first step has arrived.
    panelOf(frame).close()
    frame.showList()
    win.flush()
    win.flush()
    expect([win.index, listOpen(frame)]).toEqual([0, true])
  })
})

describe('desktop history', () => {
  it('adds nothing and ignores the browser\'s back', () => {
    const frame = new FrameController(1280)
    const win = fakeWindow()
    track(frame, win.host)
    frame.selectPanel(null)
    frame.toggleSidebar()
    expect(win.length).toBe(1)
    win.host.history.pushState({ other: true }, '')
    win.back()
    expect(frame.frame.getSnapshot().sidebarOpen).toBe(false)
  })

  it('leaves the entry alone when a phone-width window grows to desktop', () => {
    const frame = new FrameController(375)
    const win = fakeWindow()
    track(frame, win.host)
    frame.selectPanel(null)
    frame.setWidth(1280)
    win.flush()
    expect(win.index).toBe(1)
  })
})
