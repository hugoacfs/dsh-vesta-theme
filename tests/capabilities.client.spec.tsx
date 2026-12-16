// @vitest-environment jsdom
/**
 * The Capabilities control: the model picker's sibling. The foot's pill, which says only its name at the chat's
 * defaults and what is off otherwise; a widget (wide screens) with the state at a glance over dense rows that are their own switches; a
 * sheet (the phone) with the state as its hero and Reset docked for the thumb. It stands in for the plugin's own
 * control and reads only the plugin's projection and command.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CARRY_MS, CapabilitiesChip, TIP_DELAY_MS, CapabilityGlyph, TALL_AFTER, dropCarried, summaryWords, type CapabilitiesChipProps } from '../src/client/composer/Capabilities.tsx'
import { NAMED_OFF, pillWords, readCapabilities, settle } from '../src/client/composer/capabilities-state.ts'
import { applyCapabilities } from '../src/client/composer/index.ts'
import { en } from '../src/client/composer/locales.ts'
import { CAPABILITIES_ENTRY, type CapabilityView } from '../src/client/dsh.ts'
import { PHONE_QUERY } from '../src/client/kit/sheet-physics.ts'
import { PALETTES } from '../src/client/theme/palettes.ts'

afterEach(() => { cleanup(); dropCarried(); vi.useRealTimers(); vi.unstubAllGlobals(); document.body.replaceChildren() })

const t = ((key: keyof typeof en, params?: Record<string, string | number>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''))) as CapabilitiesChipProps['t']

function view(patch: Partial<CapabilityView> = {}): CapabilityView {
  return {
    revision: 3,
    off: [],
    pending: null,
    defaults: [],
    presets: null,
    groups: [
      { id: 'web-search', label: 'Web search', description: 'Search the web and read the results', icon: 'globe-outline', locked: false },
      { id: 'home', label: 'Home', description: 'Devices, lights and lists', icon: 'not-a-glyph', locked: false },
      { id: 'browser', label: 'Browser', description: 'A real web browser', locked: false },
      { id: 'read', label: 'Read files & memory', description: 'Always on', icon: 'eye-outline', locked: true },
    ],
    ...patch,
  }
}

interface Options { running?: boolean; preset?: unknown; run?: CapabilitiesChipProps['run']; sessionId?: string }

function props(value: CapabilityView | undefined, options: Options = {}): CapabilitiesChipProps {
  return {
    sessionId: options.sessionId ?? 'chat-1',
    useProjection: (name: string) => name === 'vestaCapabilities' ? value : 'preset' in options ? options.preset : 'standard',
    useSession: ((select: (session: { running: boolean }) => unknown) => select({ running: options.running ?? false })) as CapabilitiesChipProps['useSession'],
    run: options.run ?? vi.fn(async () => ({ ok: true })),
    t,
  }
}

const pill = (): HTMLElement => document.querySelector<HTMLElement>('[data-vesta-chip="capabilities"]')!
const row = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-vesta-capability="${id}"]`)!
function show(value: CapabilityView, options: Options = {}) {
  const given = props(value, options)
  const rendered = render(<CapabilitiesChip {...given} />)
  fireEvent.click(pill())
  return { ...rendered, given, dialog: screen.getByRole('dialog', { name: 'Capabilities' }) }
}

/** A phone: the window where the kit's Sheet is a bottom sheet. */
function onPhone(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PHONE_QUERY || query === '(pointer: coarse)', media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
}

describe('reading a chat\'s capabilities', () => {
  it('lists the groups with a switch apart from the locked ones, and what is off', () => {
    const read = readCapabilities(view({ off: ['home', 'read', 'gone'] }))
    expect(read.rows.map(r => [r.group.id, r.on, r.waiting])).toEqual([['web-search', true, false], ['home', false, false], ['browser', true, false]])
    expect(read.locked.map(group => group.id)).toEqual(['read'])
    expect(read.off.map(group => group.id)).toEqual(['home'])
    expect(read.changed).toBe(true)
  })

  it('shows the change that waits for the next message, and marks the rows it moves', () => {
    const read = readCapabilities(view({ off: ['home'], pending: ['browser'] }))
    expect(read.rows.map(r => [r.group.id, r.on, r.waiting])).toEqual([['web-search', true, false], ['home', true, true], ['browser', false, true]])
  })

  it('is unchanged at the defaults, whatever they are, and reads an older plugin without defaults as none', () => {
    expect(readCapabilities(view()).changed).toBe(false)
    expect(readCapabilities(view({ off: ['home'], defaults: ['home'] })).changed).toBe(false)
    expect(readCapabilities(view({ off: [], defaults: ['home'] })).changed).toBe(true)
    const older = view({ off: ['home'] })
    delete older.defaults
    expect(readCapabilities(older).changed).toBe(true)
    expect(readCapabilities({ ...older, off: [] }).changed).toBe(false)
  })

  it('shows a switch set here until the projection says the same, then lets it go', () => {
    const before = view()
    expect(readCapabilities(before, { home: false }).off.map(group => group.id)).toEqual(['home'])
    const wanted = { home: false, browser: false }
    // Nothing arrived: the same object, so nothing re-renders.
    expect(settle(wanted, before)).toBe(wanted)
    expect(settle(wanted, view({ off: ['home'] }))).toEqual({ browser: false })
    expect(settle({ home: true }, view({ off: ['home'] }))).toEqual({ home: true })
    expect(settle({ home: true }, view({ off: ['home'], pending: [] }))).toEqual({})
  })

  it('finds the pill\'s words: none of its own at the defaults, one name, a count, or all on', () => {
    expect(pillWords(readCapabilities(view()))).toEqual({ kind: 'default' })
    expect(pillWords(readCapabilities(view({ off: ['home'] })))).toEqual({ kind: 'one', name: 'Home' })
    expect(pillWords(readCapabilities(view({ off: ['home', 'browser'] })))).toEqual({ kind: 'count', count: 2 })
    expect(pillWords(readCapabilities(view({ off: [], defaults: ['home'] })))).toEqual({ kind: 'all-on' })
  })

  it('says the state in words: the count, and the names while they are few', () => {
    expect(summaryWords(readCapabilities(view()), t)).toEqual({ count: 'All 3 on', off: undefined })
    expect(summaryWords(readCapabilities(view({ off: ['home', 'browser'] })), t)).toEqual({ count: '1 of 3 on', off: 'Home, Browser off' })
    const many = view({ groups: ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, label: id.toUpperCase(), description: '', locked: false })), off: ['a', 'b', 'c', 'd'] })
    expect(many.off.length).toBeGreaterThan(NAMED_OFF)
    expect(summaryWords(readCapabilities(many), t)).toEqual({ count: '1 of 5 on', off: undefined })
  })
})

describe('the pill', () => {
  it('says only its name at the defaults', () => {
    render(<CapabilitiesChip {...props(view())} />)
    expect(pill().textContent).toBe('Capabilities')
    expect(pill().getAttribute('aria-label')).toBe('Capabilities')
    expect(pill().hasAttribute('data-default')).toBe(true)
    expect(pill().hasAttribute('data-changed')).toBe(false)
    expect(pill().getAttribute('aria-haspopup')).toBe('dialog')
    expect(pill().getAttribute('aria-expanded')).toBe('false')
    // The theme's own glyph, as the other pills draw theirs.
    expect(pill().querySelector('svg[data-vesta-icon-pack]')).not.toBeNull()
  })

  it('names the one group that is off, with the count ready for a narrow card', () => {
    render(<CapabilitiesChip {...props(view({ off: ['home'] }))} />)
    expect(pill().getAttribute('aria-label')).toBe('Capabilities: Home off')
    expect(pill().hasAttribute('data-changed')).toBe(true)
    expect(pill().hasAttribute('data-default')).toBe(false)
    const [long, short, badge] = [...pill().querySelectorAll('span')]
    expect(long?.textContent).toBe('Home off')
    expect(short?.textContent).toBe('1 off')
    // The count is the same thing said shorter: screen readers hear the name once.
    expect(short?.getAttribute('aria-hidden')).toBe('true')
    // …and shortest, for a phone's foot: a count on the glyph's corner.
    expect(badge?.hasAttribute('data-vesta-capabilities-badge')).toBe(true)
    expect(badge?.textContent).toBe('1')
    expect(badge?.getAttribute('aria-hidden')).toBe('true')
  })

  it('carries the count badge only while something is off and differs from the defaults', () => {
    const badge = (): Element | null => pill().querySelector('[data-vesta-capabilities-badge]')
    render(<CapabilitiesChip {...props(view())} />)
    expect(badge()).toBeNull()
    cleanup()
    render(<CapabilitiesChip {...props(view({ off: ['home', 'browser'] }))} />)
    expect(badge()?.textContent).toBe('2')
    cleanup()
    // Off by default and untouched: the chat is at its defaults, the pill says nothing.
    render(<CapabilitiesChip {...props(view({ off: ['home'], defaults: ['home'] }))} />)
    expect(badge()).toBeNull()
    cleanup()
    // Everything on where a group is off by default: changed, but nothing to count.
    render(<CapabilitiesChip {...props(view({ off: [], defaults: ['home'] }))} />)
    expect(badge()).toBeNull()
  })

  it('counts several, says all on when a group off by default was switched on, and reads the waiting change', () => {
    render(<CapabilitiesChip {...props(view({ off: ['home', 'browser'] }))} />)
    expect(pill().querySelector('span')?.textContent).toBe('2 off')
    expect(pill().getAttribute('aria-label')).toBe('Capabilities: 2 off')
    cleanup()
    render(<CapabilitiesChip {...props(view({ off: [], defaults: ['home'] }))} />)
    expect(pill().textContent).toBe('All on')
    cleanup()
    // What the user chose, also while it waits for the next message.
    render(<CapabilitiesChip {...props(view({ off: [], pending: ['web-search'] }), { running: true })} />)
    expect(pill().getAttribute('aria-label')).toBe('Capabilities: Web search off')
  })

  it('stays away where the switches do not apply', () => {
    const { container } = render(<CapabilitiesChip {...props(undefined)} />)
    expect(container.textContent).toBe('')
    cleanup()
    render(<CapabilitiesChip {...props(view({ presets: ['voice'] }), { preset: 'standard' })} />)
    expect(pill()).toBeNull()
    cleanup()
    render(<CapabilitiesChip {...props(view({ presets: ['voice'] }), { preset: undefined })} />)
    expect(pill()).toBeNull()
    cleanup()
    render(<CapabilitiesChip {...props(view({ presets: ['voice'] }), { preset: 'voice' })} />)
    expect(pill()).not.toBeNull()
  })
})

describe('the widget', () => {
  it('opens anchored to the pill under its name, with the state on top: the count, a mark each, what is off, Reset', () => {
    const { dialog } = show(view({ off: ['home'] }))
    expect(pill().getAttribute('aria-expanded')).toBe('true')
    // A popover at the pill, not a centred dialog: the kit's sheet, given its anchor.
    expect(dialog.parentElement?.className).toMatch(/popover/)
    expect(dialog.querySelector('[data-vesta-capabilities-panel]')?.getAttribute('data-vesta-capabilities-panel')).toBe('widget')
    const state = dialog.querySelector<HTMLElement>('[data-vesta-capabilities-state]')!
    expect(state.getAttribute('aria-label')).toBe('Capabilities')
    // The panel does not say "This chat".
    expect(within(dialog).queryByText('This chat')).toBeNull()
    expect(within(state).getByText('2 of 3 on')).toBeTruthy()
    expect(within(state).getByText('Home off')).toBeTruthy()
    const marks = [...dialog.querySelectorAll('[data-vesta-capability-marks] > span')]
    expect(marks.map(mark => mark.hasAttribute('data-on'))).toEqual([true, false, true])
    expect(dialog.querySelector('[data-vesta-capability-marks]')?.getAttribute('aria-hidden')).toBe('true')
    expect(within(dialog).getByRole('button', { name: 'Reset' })).toBeTruthy()
  })

  it('lists every capability as a row that is its own switch, the locked ones last without one', () => {
    const { dialog } = show(view({ off: ['home'] }))
    const switches = within(dialog).getAllByRole('switch')
    expect(switches.map(s => s.getAttribute('aria-checked'))).toEqual(['true', 'false', 'true'])
    expect(switches.map(s => s.getAttribute('data-vesta-capability'))).toEqual(['web-search', 'home', 'browser'])
    // The name is the switch's name, the description its description.
    expect(within(dialog).getByRole('switch', { name: 'Web search' }).getAttribute('aria-describedby')).toBe(row('web-search').querySelector('span[id$="-note"]')?.id)
    expect(row('web-search').textContent).toBe('Web searchSearch the web and read the results')
    expect(row('home').getAttribute('data-state')).toBe('off')
    expect(row('web-search').getAttribute('data-state')).toBe('on')
    // A configured glyph is drawn from the page's sprite; a name it lacks, or none, is a dot.
    expect(row('home').querySelector('svg')?.hasAttribute('data-vesta-capability-dot')).toBe(true)
    expect(row('browser').querySelector('svg')?.hasAttribute('data-vesta-capability-dot')).toBe(true)
    const locked = row('read')
    expect(locked.getAttribute('role')).toBeNull()
    expect(locked.tagName).toBe('DIV')
    expect(locked.getAttribute('data-state')).toBe('locked')
    expect(within(dialog).getByRole('group', { name: 'Always on' }).contains(locked)).toBe(true)
    // "Always on" is the section's name: a description that only repeats it is not drawn twice.
    expect(locked.textContent).toBe('Read files & memory')
  })

  it('draws a locked group\'s own description, and no section without locked groups', () => {
    const groups = view().groups.map(group => group.locked ? { ...group, description: 'Files and notes, read only' } : group)
    const { dialog } = show(view({ groups }))
    expect(row('read').textContent).toBe('Read files & memoryFiles and notes, read only')
    cleanup()
    show(view({ groups: groups.filter(group => !group.locked) }))
    expect(screen.queryByRole('group', { name: 'Always on' })).toBeNull()
    expect(dialog.isConnected).toBe(false)
  })

  it('draws a glyph the sprite holds from the sprite, so the icon pack applies', () => {
    document.body.innerHTML = '<svg><symbol id="dsw-icon-globe-outline-regular"></symbol></svg>'
    const { container } = render(<><CapabilityGlyph name="globe-outline" /><CapabilityGlyph name="nope" /><CapabilityGlyph name={undefined} /></>)
    const [known, unknown, none] = [...container.querySelectorAll('svg')]
    expect(known?.querySelector('use')?.getAttribute('href')).toBe('#dsw-icon-globe-outline-regular')
    expect(unknown?.hasAttribute('data-vesta-capability-dot')).toBe(true)
    expect(none?.hasAttribute('data-vesta-capability-dot')).toBe(true)
  })

  it('switches at once with the plugin\'s command and stays open', async () => {
    let settleRun!: (result: { ok: boolean }) => void
    const run = vi.fn(() => new Promise<{ ok: boolean }>((resolve) => { settleRun = resolve }))
    const { dialog, rerender, given } = show(view(), { run })
    fireEvent.click(row('home'))
    expect(run).toHaveBeenCalledWith('home off')
    // Before the Host answers: the row, the summary, the marks and the pill already say it.
    expect(row('home').getAttribute('aria-checked')).toBe('false')
    expect(within(dialog).getByText('2 of 3 on')).toBeTruthy()
    expect(pill().textContent).toBe('Home off1 off1')
    // Other rows stay live meanwhile: nothing is disabled while a command is on its way.
    fireEvent.click(row('browser'))
    expect(run).toHaveBeenLastCalledWith('browser off')
    expect(pill().textContent).toBe('2 off2')
    // The projection catches up with the first; the second is still shown as asked.
    rerender(<CapabilitiesChip {...given} useProjection={name => name === 'vestaCapabilities' ? view({ revision: 4, off: ['home'] }) : 'standard'} />)
    expect([row('home'), row('browser')].map(r => r.getAttribute('aria-checked'))).toEqual(['false', 'false'])
    await act(async () => { settleRun({ ok: true }) })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(dialog.isConnected).toBe(true)
    // Switching back on sends the other command.
    fireEvent.click(row('home'))
    expect(run).toHaveBeenLastCalledWith('home on')
  })

  it('returns a refused switch to what the Host says, with the Host\'s reason', async () => {
    const run = vi.fn(async () => ({ ok: false, text: 'Home is switched off in the conversation that started this one.' }))
    show(view({ off: ['home'] }), { run })
    await act(async () => { fireEvent.click(row('home')) })
    expect(row('home').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('alert').textContent).toBe('Home is switched off in the conversation that started this one.')
    // The next change clears the notice.
    run.mockResolvedValueOnce({ ok: true, text: '' })
    await act(async () => { fireEvent.click(row('browser')) })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says so when a change fails without a reason or the command cannot be sent', async () => {
    const run = vi.fn<CapabilitiesChipProps['run']>(async () => ({ ok: false }))
    show(view(), { run })
    await act(async () => { fireEvent.click(row('home')) })
    expect(screen.getByRole('alert').textContent).toBe('That change did not go through.')
    expect(row('home').getAttribute('aria-checked')).toBe('true')
    run.mockRejectedValueOnce(new Error('offline'))
    await act(async () => { fireEvent.click(row('browser')) })
    expect(screen.getByRole('alert').textContent).toBe('That change did not go through.')
    run.mockResolvedValueOnce({ ok: false, text: '' })
    await act(async () => { fireEvent.click(row('browser')) })
    expect(screen.getByRole('alert').textContent).toBe('That change did not go through.')
  })

  it('resets to the defaults, and offers that only when something differs', async () => {
    const run = vi.fn(async () => ({ ok: true }))
    const { dialog } = show(view({ off: ['home'] }), { run })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(run).toHaveBeenCalledWith('reset')
    cleanup()
    const fresh = show(view())
    expect(within(fresh.dialog).queryByRole('button', { name: 'Reset' })).toBeNull()
    cleanup()
    const refused = vi.fn(async () => ({ ok: false, text: 'Capabilities apply to Vesta conversations only.' }))
    const again = show(view({ off: ['home'] }), { run: refused })
    await act(async () => { fireEvent.click(within(again.dialog).getByRole('button', { name: 'Reset' })) })
    expect(screen.getByRole('alert').textContent).toBe('Capabilities apply to Vesta conversations only.')
  })

  it('says a change waits while a reply runs, on the rows it moves', () => {
    const { dialog } = show(view({ off: ['home'], pending: ['browser'] }), { running: true })
    expect(within(dialog).getByText('A reply is running. Changes apply from your next message.')).toBeTruthy()
    expect(row('home').textContent).toBe('HomeOn from your next message')
    expect(row('home').hasAttribute('data-waiting')).toBe(true)
    expect(row('browser').textContent).toBe('BrowserOff from your next message')
    expect(row('web-search').hasAttribute('data-waiting')).toBe(false)
    // Polite: the notices' region is there before anything is said in it.
    expect(dialog.querySelector('[aria-live="polite"]')).not.toBeNull()
  })

  it('moves through the rows with the arrows, Home and End; one row is the Tab stop', () => {
    vi.useFakeTimers()
    const { dialog } = show(view())
    const rows = within(dialog).getAllByRole('switch')
    expect(rows.map(r => r.tabIndex)).toEqual([0, -1, -1])
    // On open the focus is on the first row (a pointer that is not a finger).
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(rows[0])
    fireEvent.keyDown(rows[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows[1])
    fireEvent.keyDown(rows[1]!, { key: 'End' })
    expect(document.activeElement).toBe(rows[2])
    fireEvent.keyDown(rows[2]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows[2])
    fireEvent.keyDown(rows[2]!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(rows[1])
    fireEvent.keyDown(rows[1]!, { key: 'Home' })
    expect(document.activeElement).toBe(rows[0])
    // Other keys are the row's own (Space and Enter switch, as on any button), and a key outside the rows is left alone.
    fireEvent.keyDown(rows[0]!, { key: 'a' })
    expect(document.activeElement).toBe(rows[0])
    fireEvent.keyDown(row('read'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows[0])
  })

  it('leaves the focus alone when it is already inside', () => {
    vi.useFakeTimers()
    const { dialog } = show(view())
    const rows = within(dialog).getAllByRole('switch')
    rows[2]!.focus()
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(rows[2])
  })

  it('closes with Escape, and forgets what it showed when the composer moves to another chat', async () => {
    vi.useFakeTimers()
    let settleRun!: (result: { ok: boolean }) => void
    const run = vi.fn(() => new Promise<{ ok: boolean }>((resolve) => { settleRun = resolve }))
    const { rerender, given } = show(view(), { run })
    fireEvent.click(row('home'))
    // The user goes to another chat (later than a new chat takes to become one).
    vi.advanceTimersByTime(CARRY_MS + 1)
    rerender(<CapabilitiesChip {...given} sessionId="chat-2" />)
    expect(pill().getAttribute('aria-expanded')).toBe('false')
    // The other chat's switches are its own: the switch asked for in the first is not shown here…
    expect(pill().textContent).toBe('Capabilities')
    // …and its late refusal is not reported here.
    await act(async () => { settleRun({ ok: false }) })
    fireEvent.click(pill())
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(pill().getAttribute('aria-expanded')).toBe('false')
  })

  it('stays open over a new chat\'s first switch, when the composer is handed the chat\'s session', () => {
    vi.useFakeTimers()
    const { rerender, given } = show(view({ groups: [...view().groups.slice(0, 3)] }), { sessionId: 'draft' })
    fireEvent.click(row('browser'))
    // The switch made the draft a chat: DSH gives the same composer that chat's session, where the switch is recorded.
    rerender(<CapabilitiesChip {...given} sessionId="chat-9" useProjection={name => name === 'vestaCapabilities' ? view({ off: ['browser'] }) : 'standard'} />)
    expect(pill().getAttribute('aria-expanded')).toBe('true')
    expect(row('browser').getAttribute('aria-checked')).toBe('false')
    // The focus returns to the row in hand, not to the top of the list.
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(row('browser'))
  })

  it('stays open over a new chat\'s first switch, when a new composer is drawn for the chat', () => {
    vi.useFakeTimers()
    const first = show(view(), { sessionId: 'draft' })
    fireEvent.click(row('home'))
    first.unmount()
    render(<CapabilitiesChip {...props(view({ off: ['home'] }), { sessionId: 'chat-9' })} />)
    expect(pill().getAttribute('aria-expanded')).toBe('true')
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(row('home'))
    // Carried once: a composer drawn after that starts closed.
    cleanup()
    render(<CapabilitiesChip {...props(view({ off: ['home'] }), { sessionId: 'chat-9' })} />)
    expect(pill().getAttribute('aria-expanded')).toBe('false')
  })

  it('does not reopen in a composer drawn later, or after the user closed the panel', () => {
    vi.useFakeTimers()
    const first = show(view(), { sessionId: 'draft' })
    fireEvent.click(row('home'))
    first.unmount()
    vi.advanceTimersByTime(CARRY_MS + 1)
    render(<CapabilitiesChip {...props(view({ off: ['home'] }), { sessionId: 'chat-9' })} />)
    expect(pill().getAttribute('aria-expanded')).toBe('false')
    cleanup()
    const second = show(view(), { sessionId: 'draft' })
    fireEvent.click(row('home'))
    fireEvent.keyDown(document, { key: 'Escape' })
    second.unmount()
    render(<CapabilitiesChip {...props(view({ off: ['home'] }), { sessionId: 'chat-9' })} />)
    expect(pill().getAttribute('aria-expanded')).toBe('false')
    // Opened by hand, the focus starts on the first row again.
    fireEvent.click(pill())
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(row('web-search'))
  })

  it('keeps the focus in the panel when Reset goes', () => {
    const run = vi.fn(async () => ({ ok: true }))
    const { dialog, rerender, given } = show(view({ off: ['home'] }), { run })
    const reset = within(dialog).getByRole('button', { name: 'Reset' })
    reset.focus()
    fireEvent.click(reset)
    expect(document.activeElement).toBe(row('web-search'))
    rerender(<CapabilitiesChip {...given} useProjection={name => name === 'vestaCapabilities' ? view({ revision: 4 }) : 'standard'} />)
    expect(reset.isConnected).toBe(false)
    expect(document.activeElement).toBe(row('web-search'))
  })
})

describe('the phone\'s sheet', () => {
  it('says its name in the title bar like every sheet, then the state, rows for the thumb, and Reset docked at the bottom', () => {
    onPhone()
    vi.useFakeTimers()
    const { dialog } = show(view({ off: ['home'] }))
    const panel = dialog.querySelector<HTMLElement>('[data-vesta-capabilities-panel]')!
    expect(panel.getAttribute('data-vesta-capabilities-panel')).toBe('sheet')
    const state = dialog.querySelector<HTMLElement>('[data-vesta-capabilities-state]')!
    expect(panel.contains(state)).toBe(true)
    expect(within(state).getByText('2 of 3 on')).toBeTruthy()
    expect(within(state).getByText('Home off')).toBeTruthy()
    expect(state.querySelectorAll('[data-vesta-capability-marks] > span')).toHaveLength(3)
    // Reset is the last thing in the panel, after the list.
    const reset = within(dialog).getByRole('button', { name: 'Reset to defaults' })
    expect(panel.lastElementChild?.contains(reset)).toBe(true)
    expect(within(dialog).queryByRole('button', { name: 'Reset' })).toBeNull()
    // A finger opened it: the focus is not moved onto a row.
    act(() => { vi.runAllTimers() })
    expect(within(dialog).getAllByRole('switch')).not.toContain(document.activeElement)
  })

  it('rests at two heights once the catalogue is long, one that fits a short one', () => {
    onPhone()
    const { dialog } = show(view())
    expect(dialog.hasAttribute('data-detent')).toBe(false)
    cleanup()
    const groups = Array.from({ length: TALL_AFTER + 1 }, (_, i) => ({ id: `g${String(i)}`, label: `Group ${String(i)}`, description: 'x', locked: false }))
    expect(show(view({ groups })).dialog.getAttribute('data-detent')).toBe('medium')
  })
})

describe('standing in for the plugin\'s control', () => {
  it('registers the plugin\'s list entry at a lower priority and runs the plugin\'s command', async () => {
    const registered: { options: Record<string, unknown>; component: unknown }[] = []
    const execute = vi.fn(async (_session: string, line: string) => line.endsWith('bad')
      ? { ok: true, value: { result: { kind: 'error' as const, text: 'Home is always on.' } } }
      : { ok: true, value: { result: { kind: 'success' as const, text: 'Home switched off.' } } })
    const remote = { commands: { execute } as { execute: typeof execute } | undefined }
    const scope = {
      remote,
      slots: {
        inject: (_name: string, factory: () => unknown) => { factory() },
        register: (options: Record<string, unknown>, component: unknown) => { registered.push({ options, component }); return () => {} },
      },
    }
    const needs: string[][] = []
    applyCapabilities({ inject: (services: string[], callback: (scope: unknown) => void) => { needs.push(services); callback(scope) } } as never)
    // The same services the plugin's own control needs: where the plugin's is, this one is.
    expect(needs).toEqual([['remote', 'remote.commands']])
    expect(registered).toHaveLength(1)
    expect(registered[0]?.options).toMatchObject({ name: CAPABILITIES_ENTRY.slot, id: CAPABILITIES_ENTRY.id, order: CAPABILITIES_ENTRY.order, priority: -1, locale: 'vesta-composer' })
    expect(CAPABILITIES_ENTRY).toEqual({ slot: 'conversation.input.left', id: 'vesta-capabilities', order: -10 })
    expect(registered[0]?.component).toBe(CapabilitiesChip)
    const inject = registered[0]?.options.inject as (sessionId: string | undefined) => { run: CapabilitiesChipProps['run'] }
    expect(await inject('chat').run('home off')).toEqual({ ok: true, text: 'Home switched off.' })
    expect(execute).toHaveBeenCalledWith('chat', '/capabilities home off', [])
    // A refusal comes back with the Host's reason.
    expect(await inject('chat').run('bad')).toEqual({ ok: false, text: 'Home is always on.' })
    expect(await inject(undefined).run('home off')).toEqual({ ok: false })
    execute.mockResolvedValueOnce({ ok: false } as never)
    expect(await inject('chat').run('home off')).toEqual({ ok: false, text: undefined })
    execute.mockRejectedValueOnce(new Error('offline'))
    expect(await inject('chat').run('home off')).toEqual({ ok: false })
    remote.commands = undefined
    expect(await inject('chat').run('home off')).toEqual({ ok: false })
  })
})

describe('the control\'s look', () => {
  const sheet = readFileSync(join(import.meta.dirname, '..', 'src', 'client', 'composer', 'Capabilities.module.css'), 'utf8')
  const bare = sheet.replace(/\/\*[\s\S]*?\*\//g, '')

  /** WCAG contrast of two opaque colours given as #rrggbb. */
  const channels = (hex: string): number[] => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))
  const luminance = (rgb: number[]) => {
    const [r, g, b] = rgb.map(v => v / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(channels(a)), luminance(channels(b))].sort((x, y) => y - x) as [number, number]
    return (hi + 0.05) / (lo + 0.05)
  }

  it('keeps every ink readable on the ground it stands on, in every palette', () => {
    for (const p of Object.values(PALETTES)) {
      // The pill: label-2 on the pill's fill at the defaults, the primary ink once something differs.
      for (const ink of [p.label2, p.label1]) expect(contrast(ink, p.fill), `${p.id} pill ${ink}`).toBeGreaterThanOrEqual(4.5)
      // The panel's ground: the popover (raised) and the sheet (raised in the dark palettes, the canvas in Light); the hero card is the surface.
      const grounds = [p.raised, p.scheme === 'dark' ? p.raised : p.canvas, p.surface]
      for (const ground of grounds) {
        // An off row's name and every description are tertiary ink.
        expect(contrast(p.label3, ground), `${p.id} off row on ${ground}`).toBeGreaterThanOrEqual(4.5)
        // Marks, glyphs and the switch's drawing are graphics: 3:1.
        for (const mark of [p.label1, p.label4, p.controlEdge]) expect(contrast(mark, ground), `${p.id} mark ${mark} on ${ground}`).toBeGreaterThanOrEqual(3)
      }
      // On: the knob in primary ink on the selection's fill.
      expect(contrast(p.label1, p.selected), `${p.id} knob`).toBeGreaterThanOrEqual(3)
    }
  })

  it('draws from the tokens only: no raw colour, size, time or curve, and nothing amber', () => {
    expect(bare).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(bare).not.toMatch(/\d+(\.\d+)?m?s\b/)
    expect(bare).not.toMatch(/cubic-bezier/)
    // The only lengths written out: the two breakpoints, and the kit's own 1px control ring and top highlight.
    expect(bare.match(/[\d.]+px/g)).toEqual(['560px', '440px', '1px', '1px', '1px', '767.98px'])
    expect(bare).not.toMatch(/accent|ember|warn-soft|switch-on/)
    // One family of motion, and reduced motion honoured.
    expect(bare).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^}]*\.toggle,\s*\.knob,\s*\.mark,\s*\.glyph \{\s*transition: none;/)
  })

  it('says how many are off with a neutral badge on the glyph where a phone\'s foot has no room for words', () => {
    // jsdom has no container queries: the rules are read from the stylesheet.
    expect(bare).toMatch(/\.chipBadge \{\s*display: none;\s*\}/)
    const at = bare.indexOf('@container (max-width: 440px) {')
    const phone = bare.slice(at, bare.indexOf('\n}\n', at))
    expect(phone).toMatch(/\.chip\[data-changed\] \{\s*width: var\(--vesta-composer-control, var\(--vesta-h-32\)\);\s*justify-content: center;\s*padding: 0;/)
    expect(phone).toMatch(/\.chip\[data-changed\] :is\(\.chipLabel, \.chipShort\) \{\s*display: none;/)
    const badge = /\.chipBadge \{([^}]*)\}/.exec(phone)?.[1] ?? ''
    for (const declaration of [
      'display: block;', 'min-width: var(--vesta-space-16);', 'height: var(--vesta-space-16);',
      'background-color: var(--vesta-label-1);', 'color: var(--vesta-fill);', 'box-shadow: 0 0 0 var(--vesta-space-2) var(--vesta-fill);',
      'font-size: var(--vesta-fs-overline);', 'font-variant-numeric: tabular-nums;',
    ]) expect(badge, declaration).toContain(declaration)
    // The digit on the badge: the pill's fill on the primary ink, the same pair as the pill's own words, reversed.
    for (const p of Object.values(PALETTES)) expect(contrast(p.fill, p.label1), p.id).toBeGreaterThanOrEqual(4.5)
  })

  it('draws the switch on the grid: 32 by 20 under a mouse, the kit switch\'s 48 by 28 on touch and on the phone', () => {
    expect(bare).toMatch(/\.panel \{\s*--toggle-w: var\(--vesta-space-32\);\s*--toggle-h: var\(--vesta-space-20\);/)
    expect(bare.match(/--toggle-w: var\(--vesta-space-48\);\s*--toggle-h: var\(--vesta-h-28\);/g)).toHaveLength(2)
    expect(bare).toMatch(/@media \(pointer: coarse\) \{\s*\.panel \{\s*--toggle-w: var\(--vesta-space-48\)/)
  })

  it('lets an off row step back without colour: tertiary name, the mark colour for its glyph, a hollow knob', () => {
    expect(bare).toMatch(/\.row\[data-state='off'\] \{\s*color: var\(--vesta-label-3\);/)
    expect(bare).toMatch(/\.row\[data-state='off'\] \.glyph \{\s*color: var\(--vesta-label-4\);/)
    expect(bare).toMatch(/\.knob \{[^}]*background-color: transparent;\s*box-shadow: inset 0 0 0 var\(--vesta-space-2\) var\(--vesta-label-4\);/)
    expect(bare).toMatch(/\.row\[aria-checked='true'\] \.knob \{\s*background-color: var\(--vesta-label-1\);/)
  })

  it('shows a description on one line in the widget and whole on the phone', () => {
    expect(bare).toMatch(/\.note \{[^}]*text-overflow: ellipsis;\s*white-space: nowrap;/)
    const phone = bare.slice(bare.indexOf('@media (max-width: 767.98px)'))
    expect(phone).toMatch(/\.note \{[^}]*white-space: normal;[^}]*-webkit-line-clamp: 3;/)
    expect(phone).toMatch(/\.glyph \{\s*width: var\(--vesta-icon-20\);/)
  })
})

describe('the resting tip', () => {
  afterEach(() => { vi.useRealTimers(); cleanup() })
  /** Make a row's note report itself as cut off (jsdom lays nothing out). */
  function cutOff(id: string, cut = true): void {
    const note = row(id).querySelector<HTMLElement>('[id$="-note"]')!
    Object.defineProperty(note, 'scrollWidth', { configurable: true, value: cut ? 400 : 100 })
    Object.defineProperty(note, 'clientWidth', { configurable: true, value: 100 })
  }
  const tip = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"] [role="tooltip"]')

  it('shows the whole description after the pointer rests, and hides when it leaves', () => {
    vi.useFakeTimers()
    show(view())
    cutOff('web-search')
    fireEvent.pointerEnter(row('web-search'), { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(TIP_DELAY_MS - 1) })
    expect(tip()).toBeNull()
    act(() => { vi.advanceTimersByTime(1) })
    expect(tip()?.textContent).toBe('Search the web and read the results')
    fireEvent.pointerLeave(row('web-search'), { pointerType: 'mouse' })
    expect(tip()).toBeNull()
  })

  it('stays away when the line is whole, on touch, and before the pause ends', () => {
    vi.useFakeTimers()
    show(view())
    cutOff('home', false)
    fireEvent.pointerEnter(row('home'), { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(TIP_DELAY_MS * 2) })
    expect(tip()).toBeNull()
    cutOff('web-search')
    fireEvent.pointerEnter(row('web-search'), { pointerType: 'touch' })
    act(() => { vi.advanceTimersByTime(TIP_DELAY_MS * 2) })
    expect(tip()).toBeNull()
    fireEvent.pointerEnter(row('web-search'), { pointerType: 'mouse' })
    fireEvent.pointerLeave(row('web-search'), { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(TIP_DELAY_MS * 2) })
    expect(tip()).toBeNull()
  })
})

