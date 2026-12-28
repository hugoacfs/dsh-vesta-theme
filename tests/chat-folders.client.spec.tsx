// @vitest-environment jsdom
/**
 * Folders in the chat list: the top level shows its own chats and a Folders section; a folder opens in place of the
 * list (a back bar, its title, its own New chat), and can be made, renamed and deleted through the folder actions.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { ChatList, type ChatListProps } from '../src/client/chats/ChatList.tsx'
import { en } from '../src/client/chats/locales.ts'

beforeEach(() => { localStorage.clear() })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const translate = (key: keyof typeof en, params?: Record<string, string | number>) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), en[key])

function setup(drawer = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const now = Date.now()
  const chat = (id: string, title: string, workspaceId: string, extra = {}) =>
    ({ id, title, updatedAt: now, running: false, pinned: false, current: false, archived: false, untitled: false, workspaceId, ...extra })
  const data = {
    rows: [chat('a', 'Weekly plan', 'root'), chat('t1', 'Sample itinerary', 'travel', { workspace: 'Travel' })],
    pinned: [],
    rootId: 'root',
    folders: [{ id: 'travel', title: 'Travel', count: 1, running: false }],
  }
  const calls: string[] = []
  const folderActions = {
    create: vi.fn(async (title: string) => { calls.push(`create ${title}`); return 'new' }),
    rename: vi.fn(async (id: string, title: string) => { calls.push(`rename ${id} ${title}`); return true }),
    remove: vi.fn(async (id: string) => { calls.push(`remove ${id}`); return true }),
    newChatIn: (id: string) => { calls.push(`new chat in ${id}`) },
  }
  const props = {
    collapsed: false, drawer, width: 320,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: never[]) => unknown) => select([]),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    t: translate, renderSlot: () => null,
    open: () => {}, newChat: () => { calls.push('new chat') }, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel: () => {}, toggleSidebar: () => {},
    folderActions,
  } as unknown as ChatListProps
  return { view: render(<ChatList {...props} />), calls, folderActions }
}

it('shows the top level\'s own chats and the folders, never the folders\' chats', () => {
  const { view } = setup()
  expect(view.getByText('Weekly plan')).toBeTruthy()
  expect(view.queryByText('Sample itinerary')).toBeNull()
  expect(view.getByRole('button', { name: 'Open folder Travel' })).toBeTruthy()
  expect(view.getByRole('button', { name: 'New folder' })).toBeTruthy()
})

it.each([false, true])('opens a folder with its own New chat and Search and returns to the top (phone: %s)', (drawer) => {
  const { view, calls } = setup(drawer)
  fireEvent.click(view.getByRole('button', { name: 'Open folder Travel' }))
  expect(view.getByRole('heading', { level: 1, name: 'Travel' }).closest('header') !== null).toBe(true)
  expect(view.getByText('Sample itinerary')).toBeTruthy()
  expect(view.queryByText('Weekly plan')).toBeNull()
  const newChat = view.getByRole('button', { name: 'New chat in Travel' })
  const scroll = view.container.querySelector('[data-vesta-chat-scroll]')!
  expect(scroll.contains(view.getByText('Sample itinerary'))).toBe(true)
  expect(scroll.contains(newChat)).toBe(drawer)
  expect(newChat.previousElementSibling?.contains(view.getByRole('searchbox'))).toBe(true)
  // Desktop keeps the search field above the list; the phone puts it under the large title (and keeps it at the top).
  expect(scroll.contains(view.getByRole('searchbox', { name: 'Search Travel' }))).toBe(drawer)
  fireEvent.click(newChat)
  expect(calls).toEqual(['new chat in travel'])
  fireEvent.click(view.getByRole('button', { name: 'Back to all chats' }))
  expect(view.getByText('Weekly plan')).toBeTruthy()
})

it('finds a folder\'s chat from the top-level search, named by its folder', () => {
  const { view } = setup()
  fireEvent.change(view.getByRole('searchbox', { name: 'Search' }), { target: { value: 'Sample' } })
  expect(view.getByText('Sample itinerary')).toBeTruthy()
  expect(view.getByText('Travel')).toBeTruthy()
})

it('makes a folder from the + in the Folders header', async () => {
  const { view, calls } = setup()
  const newFolder = view.getByRole('button', { name: 'New folder' })
  expect(newFolder.closest('[data-vesta-folders]')).toBeTruthy()
  fireEvent.click(newFolder)
  fireEvent.change(view.getByRole('textbox', { name: 'Folder name' }), { target: { value: 'Health' } })
  fireEvent.click(view.getByRole('button', { name: 'Create' }))
  await waitFor(() => { expect(calls).toEqual(['create Health']) })
})

it('deletes a folder only after its confirmation', async () => {
  const { view, calls } = setup()
  fireEvent.click(view.getByRole('button', { name: 'Open folder Travel' }))
  fireEvent.click(view.getByRole('button', { name: 'Folder options' }))
  fireEvent.click(view.getByRole('button', { name: 'Delete folder' }))
  expect(calls).toEqual([])
  expect(view.getByText(/Its chats move to Archived/)).toBeTruthy()
  const buttons = view.getAllByRole('button', { name: 'Delete folder' })
  fireEvent.click(buttons[buttons.length - 1]!)
  await waitFor(() => { expect(calls).toEqual(['remove travel']) })
})
