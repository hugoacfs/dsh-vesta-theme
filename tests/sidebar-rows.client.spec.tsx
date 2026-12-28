// @vitest-environment jsdom
/**
 * The list's structure (Hearth): desktop keeps New chat (the one accented row) and Search above the list, quiet rows
 * below; the phone has a slim bar, the large title, then search, with Tasks, Plugins and Settings in the ⋯ sheet.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { ChatList, SettingsTrigger, type SidebarNavigationAction, type ChatListData, type ChatListProps, type PanelEntry } from '../src/client/chats/ChatList.tsx'
import { en } from '../src/client/chats/locales.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('data-platform')
})

const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/chats/ChatList.module.css'), 'utf8')
const rule = (selector: string) => {
  const at = sheet.indexOf(`\n${selector} {`)
  if (at < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(at, sheet.indexOf('}', at))
}

const shortcuts = [{ id: 'plugins', label: 'Plugins' }, { id: 'schedules', label: 'Automation tasks' }]

function setup(drawer: boolean, panels = shortcuts, showFolders = true, renderSlot: ChatListProps['renderSlot'] = () => null, extra: Partial<ChatListProps> = {}) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const data: ChatListData = { rows: [], pinned: [], ...(showFolders ? { folders: [] } : {}) }
  const openPanel = vi.fn()
  const props = {
    collapsed: false, drawer, width: 300,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: PanelEntry[]) => unknown) => select(panels),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    t: (key: keyof typeof en) => en[key], renderSlot,
    open: () => {}, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel, toggleSidebar: () => {},
    folderActions: { create: async () => 'new', newChatIn: () => {} },
    ...extra,
  } as unknown as ChatListProps
  return { view: render(<ChatList {...props} />), openPanel }
}

it('desktop: one header and pinned compose row, with Tasks and Plugins in the footer', () => {
  const { view } = setup(false)
  const newChat = view.getByRole('button', { name: 'New chat' })
  expect(newChat.hasAttribute('data-vesta-new-chat')).toBe(true)
  expect(newChat.firstElementChild!.tagName.toLowerCase()).toBe('svg')
  const search = view.getByRole('searchbox', { name: 'Search' }).closest('label')!
  const scroll = view.container.querySelector('[data-vesta-chat-scroll]')!

  const title = view.getByRole('heading', { level: 1, name: 'Chats' })
  expect(scroll.contains(title)).toBe(false)
  expect(title.closest('header')).not.toBeNull()
  expect(title.compareDocumentPosition(newChat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(sheet).not.toMatch(/\.largeTitle \{[^}]*clip-path/)
  expect(scroll.contains(newChat)).toBe(false)
  expect(newChat.previousElementSibling).toBe(search)
  expect(scroll.contains(search)).toBe(false)
  // No row carries a coloured tile: the quiet rows have a plain icon.
  expect(view.container.querySelector('[class*="rowTile"]')).toBeNull()
  for (const name of ['Tasks', 'Plugins']) {
    const row = view.getByRole('button', { name })
    expect(row.closest('[data-vesta-chat-foot]')).not.toBeNull()
    expect(row.querySelector('svg')).not.toBeNull()
  }
  // New folder is the Folders header's +.
  const newFolder = view.getByRole('button', { name: 'New folder' })
  expect(newFolder.closest('[data-vesta-folders]')).not.toBeNull()
  expect(rule('.scroll')).toMatch(/overflow-y: auto;/)
})

it('phone: a slim bar (mark, ⋯), centred title, then the search field, then Tasks and Plugins, then the chats', () => {
  const newChat = vi.fn()
  const { view } = setup(true, shortcuts, true, () => null, { newChat })
  const bar = view.container.querySelector('header')!
  const compose = view.getByRole('button', { name: 'New chat' })
  expect(bar.contains(compose)).toBe(false)
  expect(compose.previousElementSibling?.contains(view.getByRole('searchbox'))).toBe(true)
  expect(within(bar).getByRole('button', { name: 'More' })).toBeTruthy()
  fireEvent.click(compose)
  expect(newChat).toHaveBeenCalledOnce()
  const scroll = view.container.querySelector('[data-vesta-chat-scroll]')!
  const title = view.getByRole('heading', { level: 1, name: 'Chats' })
  const search = view.getByRole('searchbox', { name: 'Search' })
  expect(title.closest('header')).toBe(bar)
  expect(scroll.firstElementChild?.contains(search)).toBe(true)
  // Tasks and Plugins are one tap away, as quiet rows under the search field.
  const tasks = view.getByRole('button', { name: 'Tasks' })
  expect(scroll.contains(tasks)).toBe(true)
  expect(scroll.firstElementChild?.nextElementSibling?.contains(tasks)).toBe(true)
  expect(view.getByRole('button', { name: 'Plugins' })).toBeTruthy()
  expect(view.getAllByRole('button', { name: 'New chat' })).toHaveLength(1)
})

it.each([false, true])('opens Tasks and Plugins in one tap and keeps other panels in More (phone: %s)', (drawer) => {
  const { view, openPanel } = setup(drawer, [...shortcuts, { id: 'notes', label: 'Notes' }])
  for (const [name, id] of [['Tasks', 'schedules'], ['Plugins', 'plugins']] as const) {
    const target = view.getByRole('button', { name })
    expect(target.getAttribute('data-tone')).toBeNull()
    fireEvent.click(target)
    expect(openPanel).toHaveBeenLastCalledWith(id)
  }
  fireEvent.click(view.getByRole('button', { name: 'More' }))
  const more = within(view.getByRole('dialog', { name: 'More' }))
  expect(more.queryAllByRole('button', { name: /^(plugins|tasks)$/i })).toHaveLength(0)
  fireEvent.click(more.getByRole('button', { name: 'Notes' }))
  expect(openPanel).toHaveBeenLastCalledWith('notes')
})

it('omits shortcuts for missing panels and disabled folders', () => {
  const { view } = setup(false, [], false)
  expect(view.queryByRole('button', { name: /^(plugins|tasks|new folder)$/i })).toBeNull()
})

it('draws New chat as a full-width amber button finished like every raised surface, with a visible keyboard ring', () => {
  const button = rule('.newChat')
  for (const d of ['width: 100%;', 'height: var(--vesta-space-40);', 'background: var(--vesta-accent);', 'color: var(--vesta-on-accent);',
    'box-shadow: inset 0 0 0 var(--chats-hairline) var(--vesta-accent-ink), var(--chats-highlight);', 'font-size: var(--vesta-fs-callout);',
    'font-weight: 600;', 'border-radius: var(--vesta-radius-md);']) expect(button).toContain(d)
  // Its icon in the icon column, its label on the text line, as every row under it.
  expect(button).toContain('justify-content: flex-start;')
  expect(button).toContain('padding: 0 var(--chats-end) 0 0;')
  expect(rule('.newChatIcon')).toContain('margin-inline: var(--chats-icon-inset);')
  expect(sheet).toMatch(/\.newChat:hover \{\s*background: var\(--vesta-accent-hover\);/)
  expect(rule('.newChat:active')).toMatch(/transform: scale\(0\.98\);[^}]*transition-duration: var\(--chats-press\);/)
  expect(rule('.newChat:focus-visible')).toMatch(/outline: 2px solid var\(--vesta-focus\);\s*outline-offset: 2px;/)
  // It is not one of the quiet rows: their neutral hover and pressed washes do not reach it.
  expect(sheet).not.toMatch(/:is\(\.newChat,/)
})

it('draws no coloured tiles: the native switch\'s tile is the accent, Search is a field of the composer\'s family, the quiet rows plain', () => {
  expect(rule('.rowTile')).toMatch(/border-radius: 30%;/)
  expect(rule('.rowTile')).toMatch(/background: var\(--vesta-accent-ink\);/)
  const search = rule('.search')
  for (const d of ['height: var(--chats-field);', 'border-radius: var(--vesta-radius-md);', 'background: var(--vesta-raised);', 'box-shadow: var(--chats-finish);']) expect(search).toContain(d)
  // Focus is the field family's: a 1px accent hairline and a soft glow, never the old 2px amber ring.
  expect(rule('.search:focus-within')).toMatch(/box-shadow: var\(--chats-field-focus\);/)
  expect(rule('.list')).toMatch(/--chats-field-focus: var\(--vesta-field-focus, inset 0 0 0 1px var\(--vesta-focus\), 0 0 0 3px color-mix\(in srgb, var\(--vesta-focus\) 20%, transparent\)\);/)
  expect(sheet).not.toMatch(/0 0 0 2px var\(--vesta-accent-ink\)/)
  // One field on both: 36 on desktop, 44 on the phone.
  expect(rule('.list')).toMatch(/--chats-field: var\(--vesta-h-44, 44px\);/)
  expect(rule('.list:not([data-phone])')).toMatch(/--chats-field: var\(--vesta-h-36, 36px\);/)
  expect(rule('.navIcon')).toMatch(/color: var\(--vesta-label-2\);/)
  expect(sheet).not.toMatch(/data-tone='(blue|purple)'/)
  // The only blue decoration left is the native switch's This Mac square (the swipe's Pin keeps
  // the foundation's contrast-tested --vesta-info-fill).
  expect(sheet.match(/var\(--vesta-info\)/g)).toHaveLength(2)
})

it('puts everything on two lines: icons centred in a 32px box from the 8px gutter (centre 24), text at 48', () => {
  const list = rule('.list')
  for (const d of ['--chats-gutter: var(--vesta-space-8);', '--chats-icon-box: var(--vesta-space-32);',
    '--chats-text: calc(var(--chats-icon-box) + var(--vesta-space-8));', '--chats-icon-inset: calc((var(--chats-icon-box) - var(--chats-icon)) / 2);']) expect(list).toContain(d)
  // Rows with an icon start at the gutter, the icon box first; rows and titles without one start on the text line.
  for (const selector of ['.navRow,\n.foot :global(button)', '.rowMain', '.folderRow', '.levelBack', '.search', '.newChat']) expect(rule(selector)).toMatch(/padding: 0 var\(--chats-end\) 0 0;/)
  for (const selector of ['.navIcon', '.rowLead', '.folderIcon']) expect(rule(selector)).toContain('width: var(--chats-icon-box);')
  for (const selector of ['.largeTitle', '.folderTitle', '.groupLabel']) expect(rule(selector)).toMatch(/margin: [^;]*var\(--chats-text\);/)
  expect(rule('.showMore')).toContain('padding: 0 var(--chats-end) 0 var(--chats-text);')
  expect(rule('.mark')).toContain('width: var(--chats-icon-box);')
  expect(rule('.bar')).toContain('padding: 0 var(--vesta-space-8) 0 var(--chats-gutter);')
})

it('labels DSH\'s signed-out account launcher "Account" with a person glyph, so the phone has one "More"', () => {
  expect(sheet).toMatch(/button\[aria-label='Account menu'\]\[data-signed-out='true'\]\)::after \{\s*content: 'Account';/)
  expect(sheet).toMatch(/button\[aria-label='Account menu'\]\[data-signed-out='true'\]\) > :global\(span:last-child\) \{\s*display: none;/)
})

it.each([false, true])('offers the themed Home row to the web footer: a quiet row, pinned at the foot on desktop, after the chats on the phone (phone: %s)', drawer => {
  const open = vi.fn()
  const { view } = setup(drawer, [], false, (seat, owner) => {
    if (seat !== 'sidebar.footer.action') return null
    const { renderNavigationAction } = owner as { renderNavigationAction: (action: SidebarNavigationAction) => React.ReactNode }
    return renderNavigationAction({ label: 'Home', icon: 'house', tone: 'blue', current: true, onClick: open })
  })

  const home = view.getByRole('button', { name: 'Home' })
  expect(home.querySelector('svg')).not.toBeNull()
  // The tone is kept for older plugins but draws nothing of its own.
  expect(home.getAttribute('data-tone')).toBe('blue')
  expect(home.querySelector('[class*="rowTile"]')).toBeNull()
  expect(home.getAttribute('aria-current')).toBe('page')
  expect(home.closest('[data-vesta-chat-scroll]') !== null).toBe(drawer)
  expect(home.closest('[data-vesta-chat-foot]')).not.toBeNull()
  fireEvent.click(home)
  expect(open).toHaveBeenCalledOnce()
})

it.each(['server', 'local'])('keeps the navigation renderer web-only (%s)', page => {
  vi.stubGlobal('vestaNative', { page })
  const renderSlot = vi.fn(() => null)
  const { view } = setup(false, [], false, renderSlot)
  expect(renderSlot).toHaveBeenCalledWith('sidebar.footer.action', { wide: true })
  expect(view.queryByRole('button', { name: 'Home' })).toBeNull()
})

it('omits the navigation renderer on the desktop preload without a mode bridge', () => {
  document.documentElement.setAttribute('data-platform', 'darwin')
  const renderSlot = vi.fn(() => null)
  setup(false, [], false, renderSlot)
  expect(renderSlot).toHaveBeenCalledWith('sidebar.footer.action', { wide: true })
})

it('desktop gear opens the original Settings launcher', () => {
  const pressed = vi.fn()
  const { view } = setup(false, [], false, seat => seat === 'sidebar.settings'
    ? <button type="button" aria-label="Settings" onClick={pressed}><SettingsTrigger wide t={() => 'Settings'} /></button>
    : null)
  fireEvent.click(within(view.container.querySelector('header')!).getByRole('button', { name: 'Settings' }))
  expect(pressed).toHaveBeenCalledOnce()
  expect(view.queryByRole('button', { name: 'Home' })).toBeNull()
})

it('phone: Settings is one tap, the bar\'s gear; the footer button stays visible too', () => {
  const pressed = vi.fn()
  const { view } = setup(true, [], false, seat => seat === 'sidebar.settings'
    ? <button type="button" aria-label="Settings" onClick={pressed}><SettingsTrigger wide t={() => 'Settings'} /></button>
    : null)
  const seat = view.container.querySelector('[data-vesta-chat-foot] [data-vesta-settings-tile]')
  expect(seat).not.toBeNull()
  expect(seat?.closest('button')?.hidden).toBe(false)
  const bar = view.container.querySelector('header')!
  fireEvent.click(within(bar).getByRole('button', { name: 'Settings' }))
  expect(pressed).toHaveBeenCalledOnce()
})

it('desktop: no Settings row in ⋯ (Settings sits at the foot, outside the scrolling list)', () => {
  const { view } = setup(false, [], false, seat => seat === 'sidebar.settings'
    ? <button type="button" aria-label="Settings"><SettingsTrigger wide t={() => 'Settings'} /></button>
    : null)
  const settings = view.getByRole('button', { name: 'Settings' })
  expect(settings.closest('[data-vesta-chat-scroll]')).toBeNull()
  // With no other panels, ⋯ is the View options button itself: no menu, so no Settings in one.
  fireEvent.click(view.getByRole('button', { name: 'View options' }))
  expect(view.queryByRole('dialog', { name: 'More' })).toBeNull()
  expect(view.getByRole('dialog', { name: 'View' })).toBeTruthy()
})

it('phone footer folds after Escape or a plugin selection and keeps the plugin action wired', () => {
  const open = vi.fn()
  const { view } = setup(true, [], false, seat => seat === 'sidebar.footer.action'
    ? <div data-slot="sidebar.footer.action"><div data-slot-item="" data-plugin="example-calendar">
      <button type="button" onClick={open}>Calendar</button>
    </div></div>
    : null)
  const more = view.container.querySelector<HTMLButtonElement>('[data-footer-more]')!
  expect(more.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(more)
  expect(more.getAttribute('aria-expanded')).toBe('true')
  fireEvent.keyDown(more, { key: 'Escape' })
  expect(more.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(more)
  fireEvent.click(more)
  fireEvent.click(view.getByRole('button', { name: 'Calendar' }))
  expect(open).toHaveBeenCalledOnce()
  expect(more.getAttribute('aria-expanded')).toBe('false')
})
