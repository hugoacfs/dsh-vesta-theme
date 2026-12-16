// @vitest-environment jsdom
/**
 * The composer's + menu and its typed lists: the theme draws DSH's suggestion menu itself, as a panel
 * in the model picker's family when the + button opened it (attach first, one press; search; every command with its
 * glyph, its line and what to type) and as a dense list above the composer while `/` or `@` is typed. DSH keeps the
 * state, the editor's keys and what a pick does.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AddPanel, ComposerMenus, SuggestionList, type ComposerMenusProps } from '../src/client/composer/AddMenu.tsx'
import { applyComposerAdd, sourceTitle } from '../src/client/composer/add.ts'
import { addMenuOpen, attachRow, filterRows, menuRows, moveRow, rowTitle, rowTyped } from '../src/client/composer/add-menu.ts'
import { en } from '../src/client/composer/add-locales.ts'
import type { Compat } from '../src/client/compat.ts'
import type { TriggerCandidate, TriggerController, TriggerCrumb, TriggerGroup, TriggerMenuState } from '../src/client/dsh.ts'

afterEach(() => { cleanup(); document.body.replaceChildren(); vi.unstubAllGlobals(); vi.useRealTimers() })

const here = dirname(fileURLToPath(import.meta.url))
const sheet = readFileSync(join(here, '../src/client/composer/AddMenu.module.css'), 'utf8')
const conversation = readFileSync(join(here, '../src/styles/conversation.css'), 'utf8')

const t = ((key: keyof typeof en, params?: Record<string, string | number>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''))) as ComposerMenusProps['t']

/** A store as DSH's menu controller holds them. */
function store<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    set: (next: T) => { value = next; for (const listener of [...listeners]) listener() },
  }
}

const Glyph = ({ size }: { size?: number }) => <svg data-icon="dsw-icon-x" width={size} height={size} />

/** The + menu's rows on a harness with plugins: DSH's own commands and other plugins' (no label, no icon). */
const COMMANDS: TriggerCandidate[] = [
  { name: 'file', label: 'File', icon: Glyph, section: 'Add' },
  { name: 'goal', label: 'Goal', description: 'Set or view the goal for a long-running task', icon: Glyph, section: 'Add' },
  { name: 'plan', label: 'Plan', description: 'Enter or leave plan mode', icon: Glyph, section: 'Add' },
  { name: 'feedback', label: 'Feedback', description: 'Record feedback about this session', icon: Glyph, section: 'Add' },
  { name: 'compact', label: 'Compact', description: 'Compact older conversation history', icon: Glyph, section: 'Commands' },
  { name: 'permission', label: 'Permission', description: 'Switch the permission preset', icon: Glyph, section: 'Commands' },
  { name: 'model', label: 'Model', description: 'Select the model for this conversation', icon: Glyph, section: 'Commands' },
  { name: 'export', label: 'Export', description: 'Download this Session log as a ZIP archive', icon: Glyph, section: 'Commands' },
  { name: 'browser-clear', description: 'Turn shell, file and network tools back on', section: 'Commands' },
  { name: 'capabilities', description: 'List or switch capabilities in this conversation', section: 'Commands' },
]
const FILES: TriggerCandidate[] = [
  { name: 'docs/', icon: 'folder', drill: true, section: 'Files & folders' },
  { name: 'notes.txt', icon: 'file', section: 'Files & folders' },
]
const group = (source: string, items: TriggerCandidate[], status: TriggerGroup['status'] = 'ready'): TriggerGroup => ({ source, status, items })
const title = (source: string): string => sourceTitle(key => ({ command: 'Commands', skill: 'Skills' } as Record<string, string>)[key] ?? key, source)
const CLOSED: TriggerMenuState = { open: false, hit: null, groups: [], highlight: null }

describe('the menu\'s rows', () => {
  it('reads DSH\'s groups as rows under their headings: a row\'s own section, else its source\'s title', () => {
    const rows = menuRows([group('command', COMMANDS.slice(0, 2)), group('skill', [{ name: 'tidy' }]), { ...group('other', [{ name: 'x' }]), showGroupTitle: false }], title)
    expect(rows.map(row => [row.source, row.index, row.section])).toEqual([['command', 0, 'Add'], ['command', 1, 'Add'], ['skill', 0, 'Skills'], ['other', 0, undefined]])
    expect(title('reference')).toBe('Reference')
  })

  it('finds the row that attaches files: DSH\'s own File command, and nothing else by that name', () => {
    expect(attachRow(menuRows([group('command', COMMANDS)], title))?.item.label).toBe('File')
    expect(attachRow(menuRows([group('reference', [{ name: 'file' }])], title))).toBeUndefined()
    expect(attachRow(menuRows([group('command', COMMANDS.slice(1))], title))).toBeUndefined()
  })

  it('gives a command that has only its typed name a title in words, and says what to type', () => {
    const [labelled, bare, file] = menuRows([group('command', [COMMANDS[1]!, COMMANDS[8]!]), group('reference', [FILES[0]!])], title)
    expect([rowTitle(labelled!), rowTyped(labelled!)]).toEqual(['Goal', undefined])
    expect([rowTitle(bare!), rowTyped(bare!)]).toEqual(['Browser clear', '/browser-clear'])
    // A file's name is never reworded, and is not a typed command.
    expect([rowTitle(file!), rowTyped(file!)]).toEqual(['docs/', undefined])
  })

  it('searches titles, typed names and descriptions, every word', () => {
    const rows = menuRows([group('command', COMMANDS)], title)
    expect(filterRows(rows, 'zip').map(row => row.item.name)).toEqual(['export'])
    expect(filterRows(rows, '/browser').map(row => row.item.name)).toEqual(['browser-clear'])
    expect(filterRows(rows, 'conversation model').map(row => row.item.name)).toEqual(['model'])
    expect(filterRows(rows, '  ')).toHaveLength(rows.length)
  })

  it('moves with the arrow keys and wraps', () => {
    expect([moveRow(0, 3, 'ArrowDown'), moveRow(2, 3, 'ArrowDown'), moveRow(0, 3, 'ArrowUp'), moveRow(1, 3, 'Home'), moveRow(1, 3, 'End')]).toEqual([1, 0, 2, 0, 2])
    expect([moveRow(0, 3, 'Enter'), moveRow(0, 0, 'ArrowDown')]).toEqual([undefined, undefined])
  })
})

describe('which menu is on screen', () => {
  function controller() {
    const menu = store<TriggerMenuState>(CLOSED)
    const launcher = store<string | null>(null)
    const headers = store<ReadonlyMap<string, readonly TriggerCrumb[]>>(new Map())
    return { menu, launcher, headers, pick: vi.fn(), pickCrumb: vi.fn(), hover: vi.fn(), dismiss: vi.fn() }
  }
  /** What DSH does when the + button is pressed: name the source, seed the groups, then publish the hit. */
  const launch = (c: ReturnType<typeof controller>, hit = { trigger: '/', query: '' }) => {
    c.launcher.set('command')
    c.menu.set({ ...c.menu.getSnapshot(), groups: [group('command', [], 'pending')], highlight: null })
    c.menu.set({ open: true, hit, groups: [group('command', [], 'pending')], highlight: null })
    return hit
  }

  it('is the + menu from the + button\'s press until that menu closes, though DSH lets go of `launcher` at once', () => {
    const c = controller()
    const open = addMenuOpen(c)
    expect(open.getSnapshot()).toBe(false)
    const hit = launch(c)
    expect(open.getSnapshot()).toBe(true)
    // The editor's focus reads its caret: DSH clears the launcher and keeps the menu.
    c.launcher.set(null)
    c.menu.set({ open: true, hit, groups: [group('command', COMMANDS)], highlight: { source: 'command', index: 0 } })
    expect(open.getSnapshot()).toBe(true)
    c.menu.set(CLOSED)
    expect(open.getSnapshot()).toBe(false)
  })

  it('is the typed list when `/` or `@` opened it, also right after a + menu', () => {
    const c = controller()
    const open = addMenuOpen(c)
    c.menu.set({ open: true, hit: { trigger: '/', query: '' }, groups: [group('command', COMMANDS)], highlight: null })
    expect(open.getSnapshot()).toBe(false)
    const hit = launch(c)
    expect(open.getSnapshot()).toBe(true)
    c.launcher.set(null)
    // Typing a slash in the editor replaces the + menu with the list for that token: a new hit.
    c.menu.set({ open: true, hit: { trigger: '/', query: 'p' }, groups: [group('command', COMMANDS)], highlight: null })
    expect(open.getSnapshot()).toBe(false)
    expect(hit).not.toBe(c.menu.getSnapshot().hit)
  })

  it('tells its listeners with the menu, keeps one watch per controller, and is never the + menu without `launcher`', () => {
    const c = controller()
    const open = addMenuOpen(c)
    expect(addMenuOpen(c)).toBe(open)
    const heard = vi.fn()
    open.subscribe(heard)
    launch(c)
    expect(heard).toHaveBeenCalled()
    const old = controller() as unknown as TriggerController & { menu: ReturnType<typeof store<TriggerMenuState>> }
    delete (old as { launcher?: unknown }).launcher
    const never = addMenuOpen(old)
    old.menu.set({ open: true, hit: { trigger: '/', query: '' }, groups: [], highlight: null })
    expect(never.getSnapshot()).toBe(false)
  })
})

describe('the + menu', () => {
  const rows = menuRows([group('command', COMMANDS)], title)
  const show = (list = rows, pick = vi.fn(), autoFocus = true) => {
    render(<AddPanel rows={list} loading={false} layout="widget" autoFocus={autoFocus} pick={pick} t={t} />)
    return pick
  }

  it('puts attaching files first, with the focus, so it is + then Enter', () => {
    vi.useFakeTimers()
    const pick = show()
    act(() => { vi.runAllTimers() })
    const attach = screen.getByRole('button', { name: 'Attach files' })
    expect(document.activeElement).toBe(attach)
    expect(attach.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.querySelectorAll('[data-vesta-add-row]')[0]).toBe(attach)
    fireEvent.click(attach)
    expect(pick).toHaveBeenCalledWith(expect.objectContaining({ source: 'command', index: 0 }))
  })

  it('does not take the focus on a touch screen', () => {
    vi.useFakeTimers()
    show(rows, vi.fn(), false)
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(document.body)
  })

  it('lists every command with its glyph, its line and what to type; a plugin\'s bare command gets a glyph too', () => {
    show()
    const goal = screen.getByRole('button', { name: 'Goal' })
    expect(goal.textContent).toContain('Set or view the goal')
    expect(goal.textContent).toContain('/goal')
    expect(goal.querySelector('svg[data-icon]')).not.toBeNull()
    const bare = screen.getByRole('button', { name: 'Browser clear' })
    expect(bare.textContent).toContain('/browser-clear')
    expect(bare.querySelector('svg')).not.toBeNull()
    // DSH's sections head the list; the File command is not listed a second time.
    expect(screen.getByText('Commands', { selector: '[aria-hidden="true"]' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'File' })).toBeNull()
    expect(document.querySelectorAll('[data-vesta-add-row]')).toHaveLength(COMMANDS.length)
  })

  it('moves through attach, the search field and the commands with the arrow keys, and wraps', () => {
    show()
    const attach = screen.getByRole('button', { name: 'Attach files' })
    const search = screen.getByRole('searchbox', { name: 'Search commands' })
    attach.focus()
    fireEvent.keyDown(attach, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(search)
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Goal' }))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Capabilities' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(attach)
    fireEvent.keyDown(attach, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Capabilities' }))
  })

  it('searches as you type from anywhere, and Enter takes the best match', () => {
    const pick = show()
    const attach = screen.getByRole('button', { name: 'Attach files' })
    attach.focus()
    fireEvent.keyDown(attach, { key: 'z' })
    const search = screen.getByRole('searchbox', { name: 'Search commands' }) as HTMLInputElement
    expect(document.activeElement).toBe(search)
    expect(search.value).toBe('z')
    fireEvent.change(search, { target: { value: 'zip' } })
    expect([...document.querySelectorAll('[data-vesta-add-row]')].map(row => row.getAttribute('data-vesta-add-row'))).toEqual(['export'])
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(pick).toHaveBeenCalledWith(expect.objectContaining({ index: 7 }))
  })

  it('keeps attaching while it matches the search, says when nothing does, and Enter on an empty search picks nothing', () => {
    const pick = show()
    const search = screen.getByRole('searchbox', { name: 'Search commands' })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(pick).not.toHaveBeenCalled()
    fireEvent.change(search, { target: { value: 'attach' } })
    expect(screen.getByRole('button', { name: 'Attach files' })).toBeTruthy()
    fireEvent.change(search, { target: { value: 'qqq' } })
    expect(screen.queryByRole('button', { name: 'Attach files' })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('No command matches “qqq”.')
  })

  it('shows no search field for a handful of commands, no attach row where files cannot be added, and the wait while loading', () => {
    show(menuRows([group('command', COMMANDS.slice(1, 4))], title))
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Attach files' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Goal' }).tabIndex).toBe(0)
    cleanup()
    render(<AddPanel rows={[]} loading layout="sheet" autoFocus={false} pick={vi.fn()} t={t} />)
    expect(screen.getByRole('status', { name: 'Loading commands…' })).toBeTruthy()
  })

  it('says on a phone that the camera and photos are there, and under a mouse that a drop or a paste works too', () => {
    render(<AddPanel rows={rows} loading={false} layout="sheet" autoFocus={false} pick={vi.fn()} t={t} />)
    expect(screen.getByText('Photos, the camera or any file')).toBeTruthy()
    cleanup()
    show()
    expect(screen.getByText('Or drop them on the chat, or paste')).toBeTruthy()
  })
})

describe('the typed lists', () => {
  const state = (groups: TriggerGroup[], highlight: TriggerMenuState['highlight'] = { source: groups[0]!.source, index: 0 }, trigger = '/'): TriggerMenuState =>
    ({ open: true, hit: { trigger, query: '' }, groups, highlight })
  const show = (menu: TriggerMenuState, crumbs: ReadonlyMap<string, readonly TriggerCrumb[]> = new Map()) => {
    const actions = { pick: vi.fn(), pickCrumb: vi.fn(), hover: vi.fn(), dismiss: vi.fn() }
    document.body.innerHTML = '<div data-composer-card><div id="seat"></div><div data-composer-input></div></div><button id="outside"></button>'
    render(<SuggestionList state={menu} crumbs={crumbs} sourceTitle={title} t={t} {...actions} />, { container: document.getElementById('seat')! })
    return actions
  }

  it('draws DSH\'s rows as a listbox whose current option follows DSH\'s highlight', () => {
    show(state([group('command', COMMANDS)], { source: 'command', index: 2 }))
    const list = screen.getByRole('listbox', { name: 'Suggestions' })
    const options = within(list).getAllByRole('option')
    expect(options).toHaveLength(COMMANDS.length)
    expect(options.map(option => option.getAttribute('aria-selected'))).toEqual(COMMANDS.map((_, index) => String(index === 2)))
    expect(list.getAttribute('aria-activedescendant')).toBe(options[2]!.id)
    expect(options[1]!.textContent).toContain('Set or view the goal')
    expect(document.querySelector('[data-vesta-trigger-menu="/"]')).not.toBeNull()
  })

  it('picks on mouse-down without taking the editor\'s focus, and moves the highlight with the pointer', () => {
    const { pick, hover } = show(state([group('command', COMMANDS)]))
    const plan = screen.getByRole('option', { name: /Plan/ })
    fireEvent.mouseMove(plan)
    expect(hover).toHaveBeenCalledWith('command', 2)
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    plan.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    expect(pick).toHaveBeenCalledWith('command', 2)
  })

  it('shows a folder\'s path as breadcrumbs and its arrow always: the row picks the folder, the arrow opens it', () => {
    const crumbs = new Map([['reference', [{ label: 'Workspace', value: '' }, { label: 'docs', value: 'docs/', current: true }]]])
    const { pick, pickCrumb } = show(state([group('reference', FILES)], { source: 'reference', index: 0 }, '@'), crumbs)
    const path = screen.getByRole('navigation', { name: 'Folder path' })
    const [root, here] = within(path).getAllByRole('button') as HTMLButtonElement[]
    expect([root!.disabled, here!.disabled, here!.getAttribute('aria-current')]).toEqual([false, true, 'location'])
    fireEvent.mouseDown(root!)
    expect(pickCrumb).toHaveBeenCalledWith('reference', 0)
    const arrow = screen.getByRole('button', { name: 'Open docs/' })
    fireEvent.mouseDown(arrow)
    expect(pick).toHaveBeenCalledTimes(1)
    expect(pick).toHaveBeenCalledWith('reference', 0, 'drill')
    // Only folders carry the arrow, and the keys line names Tab only when there is one to open.
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(1)
    expect(document.body.textContent).toContain('Open folder')
  })

  it('shows placeholders while a source loads, and steps a stale row back until its source answers', () => {
    show(state([group('command', COMMANDS.slice(0, 2), 'pending'), group('skill', [], 'pending')], null))
    expect(screen.getByRole('status', { name: 'Loading…' })).toBeTruthy()
    expect(screen.getAllByRole('option').every(option => option.getAttribute('aria-disabled') === 'true')).toBe(true)
    expect(document.body.textContent).not.toContain('Open folder')
  })

  it('closes on a press outside the list and the composer, and not on one inside either', () => {
    const { dismiss } = show(state([group('command', COMMANDS)]))
    const press = (target: Element) => { target.dispatchEvent(new Event('pointerdown', { bubbles: true })) }
    press(screen.getAllByRole('option')[0]!)
    press(document.querySelector('[data-composer-input]')!)
    expect(dismiss).not.toHaveBeenCalled()
    press(document.getElementById('outside')!)
    expect(dismiss).toHaveBeenCalledTimes(1)
  })
})

describe('the menus in DSH\'s seat', () => {
  function seat(menu: TriggerMenuState, added: boolean, touch = false) {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: touch && query.includes('coarse'), addEventListener: () => undefined, removeEventListener: () => undefined }))
    const actions = { pick: vi.fn(), pickCrumb: vi.fn(), hover: vi.fn(), dismiss: vi.fn() }
    document.body.innerHTML = '<div data-composer-card><div id="seat"></div><div data-composer-input tabindex="0"></div><button id="add" aria-haspopup="listbox"></button><input type="file" hidden></div>'
    const props = {
      useTriggerMenu: (select: (value: TriggerMenuState) => unknown) => select(menu),
      useTriggerHeaders: (select: (value: ReadonlyMap<string, readonly TriggerCrumb[]>) => unknown) => select(new Map()),
      useAddOpen: (select: (value: boolean) => unknown) => select(added),
      sourceTitle: title, t, ...actions,
    } as unknown as ComposerMenusProps
    const view = render(<ComposerMenus {...props} />, { container: document.getElementById('seat')! })
    return { actions, rerender: (next: TriggerMenuState, nowAdded: boolean) => { view.rerender(<ComposerMenus {...props} useTriggerMenu={((select: (value: TriggerMenuState) => unknown) => select(next)) as never} useAddOpen={((select: (value: boolean) => unknown) => select(nowAdded)) as never} />) } }
  }
  const open: TriggerMenuState = { open: true, hit: { trigger: '/', query: '' }, groups: [group('command', COMMANDS)], highlight: { source: 'command', index: 0 } }

  it('opens the + menu as the kit\'s sheet named Add, marks the card, and sends a pick to DSH', () => {
    const { actions } = seat(open, true)
    const dialog = screen.getByRole('dialog', { name: 'Add' })
    expect(within(dialog).getByRole('button', { name: 'Attach files' })).toBeTruthy()
    expect(document.querySelector('[data-composer-card] [data-vesta-add-open]')).not.toBeNull()
    expect(document.querySelector('[data-vesta-trigger-menu]')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Plan' }))
    expect(actions.pick).toHaveBeenCalledWith('command', 2)
  })

  it('closes the + menu DSH\'s way: Escape and the sheet\'s Close dismiss the menu', () => {
    const { actions } = seat(open, true)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(actions.dismiss).toHaveBeenCalledTimes(1)
  })

  it('draws the typed list in the card, with no sheet and no mark on the card', () => {
    seat(open, false)
    expect(document.querySelector('[data-composer-card] [data-vesta-trigger-menu] [role="listbox"]')).not.toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.querySelector('[data-vesta-add-open]')).toBeNull()
  })

  it('keeps the + menu\'s rows while its sheet leaves', () => {
    const { rerender } = seat(open, true)
    rerender({ open: false, hit: null, groups: [], highlight: null }, false)
    expect(screen.getByRole('dialog', { name: 'Add' }).textContent).toContain('Feedback')
  })

  it('on a touch screen gives the focus to the + button first, so closing the sheet does not raise the keyboard', () => {
    const { rerender } = seat({ open: false, hit: null, groups: [], highlight: null }, false, true)
    const editor = document.querySelector<HTMLElement>('[data-composer-input]')!
    const add = document.getElementById('add')!
    // DSH focuses the editor to read its caret before it opens the menu.
    editor.focus()
    const focused: (Element | null)[] = []
    add.addEventListener('focus', () => { focused.push(document.activeElement) })
    rerender(open, true)
    expect(focused).toEqual([add])
    rerender({ open: false, hit: null, groups: [], highlight: null }, false)
    expect(document.activeElement).toBe(add)
  })

  it('waits a moment for the rows before opening, then opens with the wait showing', () => {
    vi.useFakeTimers()
    const loading: TriggerMenuState = { open: true, hit: { trigger: '/', query: '' }, groups: [group('command', [], 'pending')], highlight: null }
    seat(loading, true)
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => { vi.advanceTimersByTime(200) })
    expect(within(screen.getByRole('dialog', { name: 'Add' })).getByRole('status', { name: 'Loading commands…' })).toBeTruthy()
  })
})

describe('the wiring', () => {
  function harness(options: { scope?: boolean; triggers?: boolean } = {}) {
    const reports: string[] = []
    const registered: { name: string; id?: string; priority?: number; locale?: string; inject?: (id: string) => unknown }[] = []
    const menu = store<TriggerMenuState>(CLOSED)
    const controller = { menu, launcher: store<string | null>(null), headers: store(new Map()), pick: vi.fn(), pickCrumb: vi.fn(), hover: vi.fn(), dismiss: vi.fn() }
    const chat = {}
    const services: Record<string, unknown> = {
      sessions: options.scope === false ? {} : { scope: (id: string) => (id === 'chat-1' ? chat : undefined) },
      ...(options.triggers === false ? {} : { inputTriggers: { sessionOf: (scope: object) => { if (scope !== chat) throw new Error('wrong scope'); return controller } } }),
    }
    const ctx = {
      effect: (run: () => unknown) => { run() },
      locale: { register: () => () => undefined, bind: () => (key: string) => (key === 'command' ? 'Commands' : key) },
      slots: {
        inject: (_slot: string, factory: () => unknown) => { factory() },
        register: (entry: typeof registered[number]) => { registered.push(entry); return () => undefined },
      },
      inject: (names: string[], run: (scope: unknown) => void) => { if (names.every(name => name in services)) run({ ...ctx, ...services }) },
    }
    const compat = { report: (part: string, message: string) => { reports.push(`${part}: ${message}`) }, whenDeclared: (_slot: string, _part: string, register: () => unknown) => { register() } } as unknown as Compat
    applyComposerAdd(ctx as unknown as Context, compat)
    return { registered, reports, controller }
  }

  it('stands in for DSH\'s menu in the overlay seat: the same entry id, a lower priority, DSH\'s own controller', () => {
    const { registered, controller } = harness()
    const entry = registered.find(item => item.name === 'conversation.input.overlay')!
    expect([entry.id, entry.priority, entry.locale]).toEqual(['slash-menu', -1, 'vesta-composer-add'])
    const injected = entry.inject!('chat-1') as { hooks: Record<string, { getSnapshot(): unknown }>; pick: (source: string, index: number, action?: string) => void; sourceTitle: (source: string) => string }
    expect(injected.hooks.triggerMenu).toBe(controller.menu)
    expect(injected.hooks.addOpen!.getSnapshot()).toBe(false)
    injected.pick('command', 3, 'drill')
    expect(controller.pick).toHaveBeenCalledWith('command', 3, 'drill')
    expect([injected.sourceTitle('command'), injected.sourceTitle('skill')]).toEqual(['Commands', 'Skill'])
    expect(() => entry.inject!('gone')).toThrow(/no scope/)
  })

  it('takes the attachments seat below DSH\'s own rail', () => {
    const { registered } = harness()
    const entry = registered.find(item => item.name === 'conversation.input.attachments')!
    expect(entry.priority).toBe(-1)
    expect(typeof (entry.inject!('chat-1') as { readAppDrag: unknown }).readAppDrag).toBe('function')
  })

  it('leaves DSH\'s own menu and says so when this DSH cannot hand out a chat\'s controller', () => {
    const { registered, reports } = harness({ scope: false })
    expect(registered.some(item => item.name === 'conversation.input.overlay')).toBe(false)
    expect(reports.join('\n')).toMatch(/DSH's own \+ menu stays/)
  })

  it('reports a missing menu service after the wait', () => {
    vi.useFakeTimers()
    const { registered, reports } = harness({ triggers: false })
    expect(registered.some(item => item.name === 'conversation.input.overlay')).toBe(false)
    vi.advanceTimersByTime(8000)
    expect(reports.join('\n')).toMatch(/suggestion menu service did not appear/)
  })
})

describe('the look', () => {
  /** The declarations of a rule, by its selector. */
  const rule = (css: string, selector: string): string => {
    const at = css.indexOf(`${selector} {`)
    return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
  }

  it('gives every row a 44px target on touch, and 36px rows under a mouse', () => {
    expect(sheet).toMatch(/\n\.row \{\s*min-height: var\(--vesta-h-36\)/)
    expect(rule(sheet, '.option')).toContain('min-height: var(--vesta-h-36)')
    const touch = sheet.slice(sheet.indexOf('@media (pointer: coarse)'))
    expect(touch.slice(0, touch.indexOf('.drill'))).toContain('min-height: var(--vesta-h-44)')
  })

  it('shows the folder arrow and the keys without a hover, the keys only where there is a keyboard', () => {
    expect(rule(sheet, '.drill')).not.toMatch(/opacity|visibility|display: none/)
    expect(rule(sheet, '.keys')).toContain('display: none')
    expect(sheet).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\s*\.keys \{\s*display: flex/)
  })

  it('turns the + to a cross and holds it pressed while its menu is open', () => {
    expect(conversation).toMatch(/\[data-composer-card\]:has\(\[data-vesta-add-open\]\) button:has\(> svg\[data-icon\^='dsw-icon-plus'\]\) > svg \{\s*rotate: 45deg/)
    expect(conversation).toMatch(/\[data-composer-card\]:has\(\[data-vesta-add-open\]\) button:has\(> svg\[data-icon\^='dsw-icon-plus'\]\) \{\s*--vesta-composer-wash: var\(--vesta-pressed\)/)
  })

  it('honours reduced motion', () => {
    const reduced = sheet.slice(sheet.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toContain('transition: none')
    expect(reduced).toContain('animation: none')
  })
})
