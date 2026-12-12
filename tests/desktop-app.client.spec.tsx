// @vitest-environment jsdom
/**
 * In DSH's macOS desktop app: room for the window buttons over the top-left corner, and (with `existingFolders`) adding a
 * folder that already exists through DSH's folder picker.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ChatList, type ChatListProps, type FolderActions } from '../src/client/chats/ChatList.tsx'
import { LIST_SEATS, applyChats } from '../src/client/chats/index.ts'
import type { ChatListData, ChatListInjected } from '../src/client/chats/ChatList.tsx'
import { en } from '../src/client/chats/locales.ts'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const rule = (sheet: string, selector: string) => {
  const start = sheet.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(start, sheet.indexOf('}', start))
}
const DARWIN = ":global(html[data-platform='darwin']:not([data-fullscreen]))"

describe('the macOS window buttons', () => {
  it('share their row with the chat list\'s buttons (the brand below), and the top-left controls and phone back button come after them, unless fullscreen', () => {
    // The window buttons sit in the bar's 50px top row, which every desktop sidebar has.
    expect(rule(read('src/client/chats/ChatList.module.css'), '.list:not([data-phone]) .bar')).toMatch(/grid-template-rows: 50px 44px;/)
    const frame = read('src/client/frame/Frame.module.css')
    expect(rule(frame, `${DARWIN} .leading`)).toMatch(/left: 84px;/)
    expect(rule(frame, `${DARWIN} .frame:not([data-vesta-phone]):not([data-sidebar-open])`)).toMatch(/--dsh-frame-leading-clearance: 176px;/)
    expect(rule(frame, `${DARWIN} .back`)).toMatch(/left: 78px;/)
  })
})

const translate = (key: keyof typeof en, params?: Record<string, string | number>) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), en[key])

interface Flow { open: boolean; busy: boolean; onPicked: (path: string) => void; onCancel: () => void; onError: (message: string) => void }

function setup(addExisting: FolderActions['addExisting'], picker: boolean, existingFolders = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const now = Date.now()
  const data = {
    rows: [{ id: 'a', title: 'Weekly plan', updatedAt: now, running: false, pinned: false, current: false, archived: false, untitled: false, workspaceId: 'root' }],
    pinned: [], rootId: 'root', folders: [{ id: 'travel', title: 'Travel', count: 0, running: false }], existingFolders: true,
  }
  data.existingFolders = existingFolders
  const flow: { last?: Flow } = {}
  const setLevel = vi.fn()
  const props = {
    collapsed: false, drawer: false, width: 320,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: never[]) => unknown) => select([]),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    useLevel: (select: (value: string | null) => unknown) => select(null),
    setLevel,
    t: translate,
    renderSlot: (slot: string, owner: object, options?: { fallback?: ReactNode }) => {
      if (slot !== 'sidebar.workspaces.directoryFlow') return null
      if (!picker) return options?.fallback ?? null
      flow.last = owner as Flow
      return null
    },
    open: () => {}, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel: () => {}, toggleSidebar: () => {},
    folderActions: { create: async () => 'new', newChatIn: () => {}, addExisting },
  } as unknown as ChatListProps
  return { view: render(<ChatList {...props} />), flow, setLevel }
}

describe('adding an existing folder', () => {
  it('declares DSH\'s folder-picker slot among the list\'s seats', () => {
    expect(LIST_SEATS['sidebar.workspaces.directoryFlow']).toEqual({ kind: 'single', scope: 'root' })
  })

  it('opens DSH\'s folder picker from the New folder sheet, registers the picked folder and opens it', async () => {
    const addExisting = vi.fn(async (path: string) => path === '/example/work/site' ? 'site' : null)
    const { view, flow, setLevel } = setup(addExisting, true)
    expect(flow.last?.open).toBe(false)
    fireEvent.click(view.getByRole('button', { name: 'New folder' }))
    fireEvent.click(view.getByRole('button', { name: 'Add an existing folder…' }))
    expect(flow.last?.open).toBe(true)
    flow.last!.onPicked('/example/work/site')
    await waitFor(() => { expect(setLevel).toHaveBeenCalledWith('site') })
    expect(addExisting).toHaveBeenCalledWith('/example/work/site')
    expect(flow.last?.open).toBe(false)
  })

  it('says so when the folder cannot be added, or the picker fails, or the harness has no picker', async () => {
    const failing = setup(async () => null, true)
    fireEvent.click(failing.view.getByRole('button', { name: 'New folder' }))
    fireEvent.click(failing.view.getByRole('button', { name: 'Add an existing folder…' }))
    failing.flow.last!.onPicked('/nowhere')
    await waitFor(() => { expect(failing.view.getByText('The folder could not be added.')).toBeTruthy() })
    cleanup()
    const none = setup(async () => 'x', false)
    fireEvent.click(none.view.getByRole('button', { name: 'New folder' }))
    fireEvent.click(none.view.getByRole('button', { name: 'Add an existing folder…' }))
    await waitFor(() => { expect(none.view.getByText('The folder could not be added.')).toBeTruthy() })
  })

  it('offers only New folder when the harness does not ask for existing folders, or cannot add them', () => {
    const off = setup(async () => 'x', true, false)
    fireEvent.click(off.view.getByRole('button', { name: 'New folder' }))
    expect(off.view.queryByRole('button', { name: 'Add an existing folder…' })).toBeNull()
    cleanup()
    const none = setup(undefined, true)
    fireEvent.click(none.view.getByRole('button', { name: 'New folder' }))
    expect(none.view.queryByRole('button', { name: 'Add an existing folder…' })).toBeNull()
  })

  it('follows the setting when it arrives after the list has mounted (as in the desktop app)', () => {
    // A stand-in for DSH's services; the list's registration is captured as the harness would render it.
    let saved: Record<string, unknown> | undefined
    const settingsListeners = new Set<() => void>()
    const settings = {
      getSnapshot: () => ({ value: saved }),
      subscribe: (listener: () => void) => { settingsListeners.add(listener); return () => { settingsListeners.delete(listener) } },
    }
    const observable = <T,>(value: T) => ({ getSnapshot: () => value, subscribe: () => () => undefined })
    let list: { inject: () => ChatListInjected } | undefined
    const scope = {
      sessions: { list: observable({ ids: [], byId: {} }) },
      workspaces: {
        list: observable({ items: [{ workspaceId: 'root', title: 'Vesta', path: '/home/me/Vesta', sessionIds: [] }, { workspaceId: 'trip', title: 'Weekend trip', sessionIds: [] }], pinnedSessionIds: [], archivedSessionIds: [] }),
        create: async () => ({ workspaceId: 'new', title: 'x' }), rename: async () => {}, delete: async () => {},
      },
      uiWorkspace: { createDirectory: async () => '/home/me/Vesta/x', startSession: vi.fn() },
      layout: { toggleSidebar: () => {} },
      effect: (run: () => unknown) => { run() },
      slots: {
        inject: (_name: string, run: () => unknown) => { run() },
        register: (options: { name: string; inject: () => ChatListInjected }) => { if (options.name === 'sidebar') list = options; return () => undefined },
        subscribe: () => () => undefined,
        entriesOfSlot: () => [],
      },
    }
    const ctx = {
      effect: (run: () => unknown) => { run() },
      locale: { register: () => () => undefined },
      inject: (_services: string[], run: (s: typeof scope) => void) => { run(scope) },
    }
    applyChats(ctx as never, { report: () => {} } as never, observable({ name: 'Vesta', badge: '', mark: '' }) as never, settings as never)
    const injected = list!.inject()
    const chats = injected.hooks.chats
    const read = (): ChatListData => chats.getSnapshot()
    chats.subscribe(() => {})
    injected.newChat()
    expect(scope.uiWorkspace.startSession).toHaveBeenLastCalledWith('root')
    injected.setLevel?.('trip')
    injected.newChat()
    expect(scope.uiWorkspace.startSession).toHaveBeenLastCalledWith('trip')
    injected.setLevel?.(null)
    expect(read().rootId).toBe('root')
    expect(read().existingFolders).toBe(false)
    saved = { hideWorkspaces: false }
    for (const listener of [...settingsListeners]) listener()
    expect(read().folders).toBeUndefined()
    saved = { hideWorkspaces: true, folders: true, existingFolders: true }
    for (const listener of [...settingsListeners]) listener()
    expect(read().existingFolders).toBe(true)
    expect(injected.folderActions?.addExisting).toBeTypeOf('function')
  })
})

describe('in DSH\'s macOS app', () => {
  it('lets the top-left controls carve themselves out of the chat header\'s window-drag row, so they click', async () => {
    const { Frame } = await import('../src/client/frame/Frame.tsx')
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    const state = { width: 1400, listOpen: false, sidebarOpen: false, rightbar: { shown: false, track: false, fullscreen: false }, panel: null }
    const props = {
      renderSlot: () => null,
      useFrame: (select: (value: typeof state) => unknown) => select(state),
      usePanelInfo: (select: (value: { activePanelId: null }) => unknown) => select({ activePanelId: null }),
      useSessions: (select: (value: { byId: object }) => unknown) => select({ byId: {} }),
      setWidth: () => {}, showList: () => {}, productTitle: 'Vesta', backLabel: 'Back to chats',
    } as unknown as Parameters<typeof Frame>[0]
    const view = render(<Frame {...props} />)
    expect(view.container.querySelector('[data-shell-leading]')?.hasAttribute('data-window-drag-controls')).toBe(true)
    expect(rule(read('src/client/frame/Frame.module.css'), ":global(html[data-platform='darwin']) :is(.back, .edgeSwipe)")).toMatch(/-webkit-app-region: no-drag;/)
  })

  it('draws a tooltip left inside the composer card above its button, not from screen coordinates the card offsets', () => {
    const css = read('src/styles/conversation.css')
    expect(rule(css, "[data-composer-card] :has(> [role='tooltip'])")).toMatch(/position: relative;/)
    const tip = rule(css, "[data-composer-card] [role='tooltip']")
    expect(tip).toMatch(/position: absolute !important;/)
    expect(tip).toMatch(/inset: auto auto calc\(100% \+ 8px\) 50% !important;/)
  })
})
