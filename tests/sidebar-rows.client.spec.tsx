// @vitest-environment jsdom
/**
 * Sidebar actions share the folder row's tinted tile. New chat and Search stay above the list.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { ChatList, type ChatListData, type ChatListProps, type PanelEntry } from '../src/client/chats/ChatList.tsx'
import { en } from '../src/client/chats/locales.ts'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/chats/ChatList.module.css'), 'utf8')
const rule = (selector: string) => {
  const at = sheet.indexOf(`\n${selector} {`)
  if (at < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(at, sheet.indexOf('}', at))
}

const shortcuts = [{ id: 'plugins', label: 'Plugins' }, { id: 'schedules', label: 'Automation tasks' }]

function setup(drawer: boolean, panels = shortcuts, showFolders = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const data: ChatListData = { rows: [], pinned: [], ...(showFolders ? { folders: [] } : {}) }
  const openPanel = vi.fn()
  const props = {
    collapsed: false, drawer, width: 300,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: PanelEntry[]) => unknown) => select(panels),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    t: (key: keyof typeof en) => en[key], renderSlot: () => null,
    open: () => {}, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel, toggleSidebar: () => {},
    folderActions: { create: async () => 'new', newChatIn: () => {} },
  } as unknown as ChatListProps
  return { view: render(<ChatList {...props} />), openPanel }
}

it.each([false, true])('keeps New chat and Search together above the scrolling shortcuts and chats (phone: %s)', (drawer) => {
  const { view } = setup(drawer)
  const newChat = view.getByRole('button', { name: 'New chat' })
  expect(newChat.firstElementChild?.tagName).toBe('SPAN')
  expect(newChat.firstElementChild?.querySelector('svg')).not.toBeNull()
  const search = view.getByRole('searchbox', { name: 'Search' }).closest('label')!
  expect(search.firstElementChild?.className).toBe(newChat.firstElementChild?.className)
  const scroll = view.container.querySelector('[data-vesta-chat-scroll]')!
  expect(scroll.contains(view.getByRole('heading', { level: 1 }))).toBe(true)
  expect(scroll.contains(newChat)).toBe(false)
  expect(newChat.nextElementSibling).toBe(search)
  expect(scroll.contains(search)).toBe(false)
  for (const name of ['Plugins explorer', 'Automation tasks', 'New folder']) {
    const action = view.getByRole('button', { name })
    expect(action.className).toBe(newChat.className)
    expect(scroll.contains(action)).toBe(true)
  }
  expect(rule('.scroll')).toMatch(/overflow-y: auto;/)
})

it('opens the installed panels from their blue shortcuts and keeps other panels in More', () => {
  const { view, openPanel } = setup(false, [...shortcuts, { id: 'notes', label: 'Notes' }])
  for (const [name, id] of [['Plugins explorer', 'plugins'], ['Automation tasks', 'schedules']] as const) {
    const shortcut = view.getByRole('button', { name })
    expect(shortcut.getAttribute('data-tone')).toBe('blue')
    fireEvent.click(shortcut)
    expect(openPanel).toHaveBeenLastCalledWith(id)
  }
  fireEvent.click(view.getByRole('button', { name: 'More' }))
  const more = within(view.getByRole('dialog', { name: 'More' }))
  expect(more.queryByRole('button', { name: /plugins|automation tasks/i })).toBeNull()
  fireEvent.click(more.getByRole('button', { name: 'Notes' }))
  expect(openPanel).toHaveBeenLastCalledWith('notes')
})

it('omits shortcuts for missing panels and disabled folders', () => {
  const { view } = setup(false, [], false)
  expect(view.queryByRole('button', { name: /plugins explorer|automation tasks|new folder/i })).toBeNull()
})

it('shares the squared tile, leaves Search neutral until focus and then uses the theme blue', () => {
  expect(rule('.action')).toMatch(/background: transparent;/)
  expect(rule('.search')).toMatch(/background: transparent;/)
  // The same height as New chat and a folder row (the field had added its own and made Search 56px tall).
  expect(rule('.action')).toMatch(/min-height: 44px;/)
  expect(rule('.search')).toMatch(/\bheight: 44px;/)
  expect(rule('.search input')).toMatch(/\bheight: 30px;/)
  const tile = rule('.rowTile')
  expect(tile).toMatch(/width: 30px;/)
  expect(tile).toMatch(/border-radius: 30%;/)
  expect(tile).toMatch(/background: var\(--vesta-accent-soft\);/)
  expect(rule('.search .rowTile')).toMatch(/background: var\(--vesta-fill\);/)
  expect(rule('.search:focus-within .rowTile')).toMatch(/color: var\(--vesta-info\);/)
})
