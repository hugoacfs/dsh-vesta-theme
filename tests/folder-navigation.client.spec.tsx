// @vitest-environment jsdom
/**
 * Getting around folders: the chat header's crumb names the open chat's folder and opens it in the list; on the phone
 * the chat's back button names the folder the list is in, and a swipe from a folder's left edge returns to the top level.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { ChatList, type ChatListData, type ChatListProps } from '../src/client/chats/ChatList.tsx'
import { FolderCrumb, currentFolder } from '../src/client/chats/FolderCrumb.tsx'
import { en } from '../src/client/chats/locales.ts'
import { Frame, type FrameProps } from '../src/client/frame/Frame.tsx'
import { createFrameLink } from '../src/client/frame/link.ts'
import type { FrameState } from '../src/client/frame/state.ts'

beforeEach(() => { localStorage.clear() })
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const translate = (key: keyof typeof en, params?: Record<string, string | number>) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), en[key])

const now = Date.now()
const chat = (id: string, title: string, workspaceId: string, extra = {}) =>
  ({ id, title, updatedAt: now, running: false, pinned: false, current: false, archived: false, untitled: false, workspaceId, ...extra })
const listData = (current?: string): ChatListData => ({
  rows: [chat('a', 'Weekly plan', 'root', { current: current === 'a' }), chat('t1', 'Sample itinerary', 'travel', { workspace: 'Travel', current: current === 't1' })],
  pinned: [],
  rootId: 'root',
  folders: [{ id: 'travel', title: 'Travel', count: 1, running: false }],
})

it('finds the open chat\'s folder, and none for a chat at the top level or no chat', () => {
  expect(currentFolder(listData('t1'))).toEqual({ id: 'travel', title: 'Travel' })
  expect(currentFolder(listData('a'))).toBeUndefined()
  expect(currentFolder(listData())).toBeUndefined()
})

it('shows the folder crumb before a folder chat\'s title, which opens the folder; nothing for a top-level chat', () => {
  const openFolder = vi.fn()
  const crumb = (data: ChatListData) => render(<FolderCrumb useChats={select => select(data) as never} openFolder={openFolder} t={translate as never} />)
  const top = crumb(listData('a'))
  expect(top.container.querySelector('[data-vesta-folder-crumb]')).toBeNull()
  top.unmount()
  const inFolder = crumb(listData('t1'))
  fireEvent.click(inFolder.getByRole('button', { name: 'Open folder Travel' }))
  expect(openFolder).toHaveBeenCalledWith('travel')
})

it('tells the frame which folder the back button names, and reports the sidebar closed until the frame says', () => {
  const link = createFrameLink()
  const seen: (string | null)[] = []
  link.backTitle.subscribe(() => { seen.push(link.backTitle.getSnapshot()) })
  link.setBackTitle('Travel')
  link.setBackTitle('Travel')
  link.setBackTitle(null)
  expect(seen).toEqual(['Travel', null])
  expect(link.sidebarOpen()).toBe(false)
})

function phoneList(setLevel: (id: string | null) => void, level: string | null, drawer = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const data = listData()
  const props = {
    collapsed: false, drawer, width: 390,
    useChats: (select: (value: ChatListData) => unknown) => select(data),
    usePanels: (select: (value: never[]) => unknown) => select([]),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    useLevel: (select: (value: string | null) => unknown) => select(level),
    setLevel,
    t: translate, renderSlot: () => null,
    open: () => {}, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel: () => {}, toggleSidebar: () => {},
  } as unknown as ChatListProps
  return render(<ChatList {...props} />)
}

it('on the phone, a swipe from a folder\'s left edge past a third of the width returns to the top level', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 390, bottom: 800, width: 390, height: 800, toJSON: () => ({}) })
  Object.assign(HTMLElement.prototype, { setPointerCapture: () => {} })
  const setLevel = vi.fn()
  const view = phoneList(setLevel, 'travel')
  const strip = view.container.querySelector('[data-vesta-chats] [data-vesta-edge-swipe]')
  expect(strip).not.toBeNull()
  fireEvent.pointerDown(strip!, { pointerId: 1, button: 0, clientX: 4 })
  fireEvent.pointerMove(strip!, { pointerId: 1, clientX: 220 })
  fireEvent.pointerUp(strip!, { pointerId: 1, clientX: 220 })
  expect(setLevel).toHaveBeenCalledWith(null)
})

it('has no folder edge strip at the top level or on desktop', () => {
  const top = phoneList(() => {}, null)
  expect(top.container.querySelector('[data-vesta-chats] [data-vesta-edge-swipe]')).toBeNull()
  top.unmount()
  const desk = phoneList(() => {}, 'travel', false)
  expect(desk.container.querySelector('[data-vesta-chats] [data-vesta-edge-swipe]')).toBeNull()
})

function phoneChat(backTitle: string | null) {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const state: FrameState = { width: 390, listOpen: false, sidebarOpen: false, rightbar: { shown: false, track: false, fullscreen: false }, panel: null }
  const props = {
    renderSlot: () => null,
    useFrame: (select: (value: FrameState) => unknown) => select(state),
    usePanelInfo: (select: (value: { activePanelId: null }) => unknown) => select({ activePanelId: null }),
    useSessions: (select: (value: { byId: object }) => unknown) => select({ byId: {} }),
    useBackTitle: (select: (value: string | null) => unknown) => select(backTitle),
    setWidth: () => {}, showList: () => {}, productTitle: 'Vesta',
    backLabel: 'Back to chats', backToLabel: (name: string) => `Back to ${name}`,
  } as unknown as FrameProps
  return render(<Frame {...props} />)
}

it('names the folder on the phone\'s back button, and keeps the bare arrow at the top level', () => {
  const inFolder = phoneChat('Travel')
  const named = inFolder.getByRole('button', { name: 'Back to Travel' })
  expect(named.textContent).toBe('Travel')
  expect(named.hasAttribute('data-named')).toBe(true)
  inFolder.unmount()
  const top = phoneChat(null)
  const plain = top.getByRole('button', { name: 'Back to chats' })
  expect(plain.textContent).toBe('')
  expect(plain.hasAttribute('data-named')).toBe(false)
})
