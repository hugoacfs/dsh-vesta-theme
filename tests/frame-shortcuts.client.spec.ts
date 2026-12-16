// @vitest-environment jsdom
/**
 * The frame's keyboard commands: ⌘K (Ctrl+K off the Mac) searches chats and ⌘⇧O (Ctrl+Shift+O) starts a chat. They
 * leave other keys, held keys, text composition and open modal windows alone, and only take the key when they ran.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { commandOf, installShortcuts, isMac, type KeyLike } from '../src/client/frame/shortcuts.ts'
import { FrameController } from '../src/client/frame/state.ts'

const key = (over: Partial<KeyLike>): KeyLike => ({ key: '', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over })

describe('which command a key asks for', () => {
  it('reads ⌘K and ⌘⇧O on a Mac, Ctrl+K and Ctrl+Shift+O elsewhere', () => {
    expect(commandOf(key({ code: 'KeyK', key: 'k', metaKey: true }), true)).toBe('search')
    expect(commandOf(key({ code: 'KeyO', key: 'O', metaKey: true, shiftKey: true }), true)).toBe('newChat')
    expect(commandOf(key({ code: 'KeyK', key: 'k', ctrlKey: true }), false)).toBe('search')
    expect(commandOf(key({ code: 'KeyO', key: 'O', ctrlKey: true, shiftKey: true }), false)).toBe('newChat')
    // The other platform's modifier is not the primary one.
    expect(commandOf(key({ code: 'KeyK', key: 'k', ctrlKey: true }), true)).toBeNull()
    expect(commandOf(key({ code: 'KeyK', key: 'k', metaKey: true }), false)).toBeNull()
  })

  it('goes by the physical key, and by the character when the browser gives no code', () => {
    expect(commandOf(key({ code: 'KeyK', key: 'κ', metaKey: true }), true)).toBe('search')
    expect(commandOf(key({ key: 'K', metaKey: true }), true)).toBe('search')
  })

  it('ignores other chords, held keys and composition', () => {
    expect(commandOf(key({ code: 'KeyK', key: 'k' }), true)).toBeNull()
    expect(commandOf(key({ code: 'KeyK', key: 'K', metaKey: true, shiftKey: true }), true)).toBeNull()
    expect(commandOf(key({ code: 'KeyO', key: 'o', metaKey: true }), true)).toBeNull()
    expect(commandOf(key({ code: 'KeyK', key: 'k', metaKey: true, altKey: true }), true)).toBeNull()
    expect(commandOf(key({ code: 'KeyK', key: 'k', metaKey: true, repeat: true }), true)).toBeNull()
    expect(commandOf(key({ code: 'KeyK', key: 'k', metaKey: true, isComposing: true }), true)).toBeNull()
  })

  it('knows a Mac, an iPad and an iPhone from other devices', () => {
    expect(isMac({ platform: 'MacIntel' })).toBe(true)
    expect(isMac({ platform: '', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe(true)
    expect(isMac({ platform: 'Win32', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' })).toBe(false)
  })
})

describe('listening on the window', () => {
  afterEach(() => { document.body.innerHTML = '' })
  const press = (init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    document.body.dispatchEvent(event)
    return event
  }

  it('runs the command and takes the key; leaves it to the browser when the command could not run', () => {
    const ran: string[] = []
    let can = true
    const stop = installShortcuts(window, { search: () => { ran.push('search'); return can }, newChat: () => { ran.push('newChat'); return can } }, true)
    expect(press({ code: 'KeyK', key: 'k', metaKey: true }).defaultPrevented).toBe(true)
    expect(press({ code: 'KeyO', key: 'O', metaKey: true, shiftKey: true }).defaultPrevented).toBe(true)
    can = false
    expect(press({ code: 'KeyK', key: 'k', metaKey: true }).defaultPrevented).toBe(false)
    expect(ran).toEqual(['search', 'newChat', 'search'])
    stop()
    press({ code: 'KeyK', key: 'k', metaKey: true })
    expect(ran).toHaveLength(3)
  })

  it('stays out of a modal window\'s way, and of a key another handler took', () => {
    const ran: string[] = []
    const stop = installShortcuts(window, { search: () => { ran.push('search'); return true }, newChat: () => true }, true)
    document.body.innerHTML = '<div role="dialog" aria-modal="true"></div>'
    press({ code: 'KeyK', key: 'k', metaKey: true })
    document.body.innerHTML = ''
    const taken = (event: Event) => { event.preventDefault() }
    document.body.addEventListener('keydown', taken)
    press({ code: 'KeyK', key: 'k', metaKey: true })
    document.body.removeEventListener('keydown', taken)
    expect(ran).toEqual([])
    stop()
  })
})

describe('what search needs from the frame', () => {
  it('opens a closed desktop sidebar, and shows the chat on the phone when the browser goes forward', () => {
    const desktop = new FrameController(900)
    desktop.openSidebar()
    expect(desktop.frame.getSnapshot().sidebarOpen).toBe(true)
    const phone = new FrameController(375)
    phone.openSidebar()
    expect(phone.frame.getSnapshot().sidebarOpen).toBe(false)
    phone.showChat()
    expect(phone.frame.getSnapshot().listOpen).toBe(false)
    desktop.showChat()
    expect(desktop.frame.getSnapshot().listOpen).toBe(false)
  })
})
