// @vitest-environment jsdom
/**
 * The server's settings change only from the web: in a native app's server view
 * (`window.vestaNative.page === 'server'`) the chat list does not draw DSH's Settings seat, so its entry, its window and
 * what ⌘, or a link would open are not there. The web and This Mac keep Settings.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { ChatList, type ChatListProps } from '../src/client/chats/ChatList.tsx'
import { nativePage } from '../src/client/chats/ModeSwitch.tsx'
import { en } from '../src/client/chats/locales.ts'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); delete (window as { vestaNative?: unknown }).vestaNative })

function drawnSeats(page?: 'server' | 'local') {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  if (page !== undefined) (window as { vestaNative?: unknown }).vestaNative = { page }
  const data = { rows: [], pinned: [] }
  const seats: string[] = []
  const props = {
    collapsed: false, drawer: false, width: 320,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: never[]) => unknown) => select([]),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    t: (key: keyof typeof en) => en[key],
    renderSlot: (name: string) => { seats.push(name); return null },
    open: () => {}, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel: () => {}, toggleSidebar: () => {},
  } as unknown as ChatListProps
  render(<ChatList {...props} />)
  return seats
}

it('keeps Settings on the web and on This Mac', () => {
  expect(drawnSeats()).toContain('sidebar.settings')
  cleanup()
  expect(drawnSeats('local')).toContain('sidebar.settings')
})

it('draws no Settings in the app\'s server view; the footer actions stay', () => {
  const seats = drawnSeats('server')
  expect(seats).not.toContain('sidebar.settings')
  expect(seats).toContain('sidebar.footer.action')
})

it('reads the page only from a native app that says which it is', () => {
  expect(nativePage({ vestaNative: { page: 'server' } })).toBe('server')
  expect(nativePage({ vestaNative: { page: 'local' } })).toBe('local')
  expect(nativePage({ vestaNative: { page: 'other' } })).toBeUndefined()
  expect(nativePage({})).toBeUndefined()
})
