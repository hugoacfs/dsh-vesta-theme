// @vitest-environment jsdom
/**
 * The chat list's row actions: one actions sheet per chat, opened by a press-and-hold on a touch screen (and the click
 * that ends the hold does not open the chat), by a right click, or by the row's ⋯ button.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import { ChatList, LONG_PRESS_MS, VIEW_KEY, type ChatListProps } from '../src/client/chats/ChatList.tsx'
import { en } from '../src/client/chats/locales.ts'

beforeEach(() => { localStorage.clear() })
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

function setup(touch: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: touch }))
  const now = Date.now()
  const data = { rows: [
    { id: 'a', title: 'Chat A', updatedAt: now, running: false, pinned: false, current: false, archived: false },
    { id: 'z', title: 'Old chat', updatedAt: now - 1000, running: false, pinned: false, current: false, archived: true },
  ], pinned: [] }
  const opened: string[] = []
  const restored: string[] = []
  const props = {
    collapsed: false, drawer: touch, width: 320,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: never[]) => unknown) => select([]),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    t: (key: keyof typeof en) => en[key],
    renderSlot: () => null,
    open: (id: string) => { opened.push(id) }, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async (id: string) => { restored.push(id); return true }, rename: async () => true, openPanel: () => {}, toggleSidebar: () => {},
  } as unknown as ChatListProps
  const view = render(<ChatList {...props} />)
  const row = view.getByText('Chat A').closest('button')!
  const sheetOpen = () => view.queryByRole('button', { name: 'Rename' }) !== null
  return { view, row, opened, restored, sheetOpen }
}

it('opens the actions on a press-and-hold on a touch screen, and the ending click does not open the chat', () => {
  vi.useFakeTimers()
  const { row, opened, sheetOpen } = setup(true)
  fireEvent.pointerDown(row, { pointerId: 1, pointerType: 'touch', clientX: 10, clientY: 10 })
  act(() => { vi.advanceTimersByTime(LONG_PRESS_MS) })
  fireEvent.pointerUp(row, { pointerId: 1, pointerType: 'touch' })
  fireEvent.click(row)
  expect(sheetOpen()).toBe(true)
  expect(opened).toEqual([])
})

it('opens the chat on a short tap, and a press that moves is a scroll or swipe, not a hold', () => {
  vi.useFakeTimers()
  const { row, opened, sheetOpen } = setup(true)
  fireEvent.pointerDown(row, { pointerId: 1, pointerType: 'touch', clientX: 10, clientY: 10 })
  fireEvent.pointerMove(row, { pointerId: 1, pointerType: 'touch', clientX: 10, clientY: 40 })
  act(() => { vi.advanceTimersByTime(LONG_PRESS_MS) })
  fireEvent.pointerUp(row, { pointerId: 1, pointerType: 'touch' })
  expect(sheetOpen()).toBe(false)
  fireEvent.pointerDown(row, { pointerId: 2, pointerType: 'touch', clientX: 10, clientY: 10 })
  fireEvent.pointerUp(row, { pointerId: 2, pointerType: 'touch' })
  fireEvent.click(row)
  expect(opened).toEqual(['a'])
})

it('opens the actions from the row menu or a right click on desktop', () => {
  const { view, row, sheetOpen } = setup(false)
  fireEvent.contextMenu(row)
  expect(sheetOpen()).toBe(true)
  cleanup()
  const again = setup(false)
  fireEvent.click(again.view.container.querySelector('button[aria-label="Chat actions"]')!)
  expect(again.sheetOpen()).toBe(true)
  void view
})

// A right click on a desktop once opened a centred dialog with a solid red Archive.
it('opens the actions as a menu where the right click landed, or under the row menu button; Archive does not warn', () => {
  const { view, row } = setup(false)
  fireEvent.contextMenu(row, { clientX: 120, clientY: 300 })
  const layer = document.querySelector<HTMLElement>('[data-vesta-popover]')!
  expect(layer.style.getPropertyValue('--vesta-popover-left')).toBe('120px')
  expect(layer.style.getPropertyValue('--vesta-popover-top')).toBe('306px')
  const archive = view.getByRole('button', { name: 'Archive' })
  expect(archive.className).not.toMatch(/destructive/i)
})

it.each([false, true])('hides archived chats until the View options (in ⋯) show them, keeps the view, and marks ⋯ while it is changed (phone: %s)', (touch) => {
  const { view } = setup(touch)
  expect(view.queryByText('Old chat')).toBeNull()
  expect(view.queryByRole('button', { name: 'View' })).toBeNull()
  // Desktop with no other panels: ⋯ is the View options button itself (no menu of one row).
  if (touch) fireEvent.click(view.getByRole('button', { name: 'More' }))
  fireEvent.click(view.getByRole('button', { name: 'View options' }))
  if (!touch) expect(view.queryByRole('dialog', { name: 'More' })).toBeNull()
  fireEvent.click(view.getByRole('radio', { name: 'Archived' }))
  expect(view.getByText('Old chat')).toBeTruthy()
  expect(view.queryByText('Chat A')).toBeNull()
  const more = view.getByRole('button', { name: touch ? 'More (view changed)' : 'View (changed)' })
  expect(more.hasAttribute('data-view-changed')).toBe(true)
  expect(JSON.parse(localStorage.getItem(VIEW_KEY)!)).toMatchObject({ show: 'archived' })
})

it('does not open an archived chat: its tap offers Restore and Restore and open', async () => {
  localStorage.setItem(VIEW_KEY, JSON.stringify({ show: 'all' }))
  const { view, opened, restored } = setup(false)
  fireEvent.click(view.getByText('Old chat').closest('button')!)
  expect(opened).toEqual([])
  fireEvent.click(view.getByRole('button', { name: 'Restore and open' }))
  await act(async () => { await Promise.resolve() })
  expect(restored).toEqual(['z'])
  expect(opened).toEqual(['z'])
})

it('phone: ⋯ reaches the archive in one step, and comes back the same way', () => {
  const { view } = setup(true)
  fireEvent.click(view.getByRole('button', { name: 'More' }))
  fireEvent.click(within(view.getByRole('dialog', { name: 'More' })).getByRole('button', { name: 'Archived' }))
  expect(view.getByText('Old chat')).toBeTruthy()
  expect(view.queryByText('Chat A')).toBeNull()
  fireEvent.click(view.getByRole('button', { name: 'More (view changed)' }))
  fireEvent.click(within(view.getByRole('dialog', { name: 'More' })).getByRole('button', { name: 'Active chats' }))
  expect(view.getByText('Chat A')).toBeTruthy()
})
