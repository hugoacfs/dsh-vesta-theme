// @vitest-environment jsdom
/**
 * The model picker: one idea in two builds. The widget (wide screens) leads with the current model, its provider and
 * its thinking effort and lists the other models in dense rows; the sheet (the phone) carries the current model as a
 * hero card in its handle strip and docks the thinking control at the bottom. Each thing once; the keys; only the data
 * DSH gives; the meter readable in every palette.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ModelChip, type ModelChipProps } from '../src/client/composer/Chips.tsx'
import { en } from '../src/client/composer/locales.ts'
import {
  RECENT_KEY, arrangeCatalogue, badgeText, canThink, catalogueEntries, effortMeter, entryKey, readRecent, rememberPick, searchRank,
} from '../src/client/composer/model-catalogue.ts'
import { pickerStops } from '../src/client/composer/ModelPicker.tsx'
import type { ModelDirectoryState, ModelGroup } from '../src/client/dsh.ts'
import { PHONE_QUERY } from '../src/client/kit/sheet-physics.ts'
import { ACCENTS, PALETTES, withAccent } from '../src/client/theme/palettes.ts'

afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); vi.unstubAllGlobals() })

const t = ((key: keyof typeof en, params?: Record<string, string>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => params?.[name] ?? '')) as ModelChipProps['t']

const EFFORTS = [
  { id: 'off', name: 'Off' }, { id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium', description: 'Balanced speed and depth.' },
  { id: 'high', name: 'High' }, { id: 'xhigh', name: 'XHigh' },
]

const GROUPS: ModelGroup[] = [
  {
    id: 'local', name: 'Local', models: [
      { id: 'qwen', name: 'Qwen 27B', description: 'Everyday work on the home server.', reasoning: { efforts: EFFORTS, defaultEffort: 'medium' } },
      { id: 'small', name: 'Small brain' },
    ],
  },
  {
    id: 'cloud', name: 'Cloud', models: [
      { id: 'alpha', name: 'Alpha Pro', badge: { text: { en: 'New', zh: 'x' }, tone: 'info' } },
      { id: 'beta', name: 'Beta Mini', description: 'Quick answers.' },
      { id: 'gamma', name: 'Gamma', reasoning: { efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }] } },
      { id: 'delta', name: 'Delta Coder' },
      { id: 'epsilon', name: 'Epsilon' },
    ],
  },
]

const stateWith = (over: Partial<ModelDirectoryState> = {}): ModelDirectoryState => ({
  status: 'ready', pending: null, error: null, current: { provider: 'local', model: 'qwen', reasoningEffort: 'high' }, groups: GROUPS, ...over,
})

function show(state: ModelDirectoryState, select = vi.fn(async () => true), load = vi.fn()) {
  const props = { useModelDirectory: (pick: (v: ModelDirectoryState) => unknown) => pick(state), load, select, t } as unknown as ModelChipProps
  render(<ModelChip {...props} />)
  fireEvent.click(screen.getByRole('button', { name: /^Model:/ }))
  return { select, load, dialog: screen.getByRole('dialog', { name: 'Model' }) }
}

/** The models listed to switch to, by name, in order. */
const listed = (dialog: HTMLElement): string[] => [...dialog.querySelectorAll<HTMLElement>('[data-vesta-model]')].map(row => row.dataset.name ?? '')

/** A phone: the window where the kit's Sheet is a bottom sheet. */
function onPhone(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PHONE_QUERY, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
}

describe('the catalogue', () => {
  it('ranks a search by the name first, then id, provider and description; every term must match', () => {
    const [qwen, small, alpha, beta] = catalogueEntries(GROUPS)
    expect(searchRank(alpha!, 'alp')).toBe(0)
    expect(searchRank(alpha!, 'pro')).toBe(1)
    expect(searchRank(qwen!, '27')).toBe(1)
    expect(searchRank(small!, 'local')).toBe(4)
    expect(searchRank(beta!, 'quick')).toBe(5)
    expect(searchRank(beta!, 'beta quick')).toBe(5)
    expect(searchRank(beta!, 'beta zzz')).toBeUndefined()
  })

  it('is the recent picks, then the models of each provider under that name; every model once, the current one not at all', () => {
    const recent = [entryKey('cloud', 'delta'), entryKey('gone', 'x'), entryKey('local', 'qwen'), entryKey('local', 'small')]
    const sections = arrangeCatalogue(GROUPS, '', recent, entryKey('local', 'qwen'))
    expect(sections.map(s => s.id)).toEqual(['recent', 'models'])
    expect(sections[1]!.provider).toBe('Cloud')
    expect(sections[0]!.entries.map(e => e.model.id)).toEqual(['delta', 'small'])
    expect(sections[1]!.entries.map(e => e.model.id)).toEqual(['alpha', 'beta', 'gamma', 'epsilon'])
    // Without recent picks it is the providers alone, in the catalogue's order.
    expect(arrangeCatalogue(GROUPS, '', []).map(s => [s.provider, s.entries.length])).toEqual([['Local', 2], ['Cloud', 5]])
    expect(arrangeCatalogue([{ id: 'one', name: 'One', models: [{ id: 'm', name: 'M' }] }], '', [], entryKey('one', 'm'))).toEqual([])
  })

  it('searches across providers, best match first, without the recent picks', () => {
    const found = arrangeCatalogue(GROUPS, 'a', [entryKey('cloud', 'delta')])
    expect(found.map(s => s.id)).toEqual(['models'])
    // "Alpha Pro" starts with it; "Small brain" and "Beta Mini" only hold it; equal ranks keep the catalogue's order.
    expect(found[0]!.entries.map(e => e.model.name).slice(0, 3)).toEqual(['Alpha Pro', 'Small brain', 'Beta Mini'])
    expect(arrangeCatalogue(GROUPS, 'coder', []).map(s => s.entries.map(e => e.model.name))).toEqual([['Delta Coder']])
    expect(arrangeCatalogue(GROUPS, 'nothing like it', [])).toEqual([])
    expect(arrangeCatalogue(GROUPS, 'qwen', [], entryKey('local', 'qwen'))).toEqual([])
  })

  it('keeps the recent picks in the browser, the latest first, without repeats', () => {
    const store = new Map<string, string>()
    const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } }
    rememberPick({ provider: 'local', model: 'qwen' }, fake)
    rememberPick({ provider: 'cloud', model: 'beta' }, fake)
    rememberPick({ provider: 'local', model: 'qwen' }, fake)
    expect(readRecent(fake)).toEqual([entryKey('local', 'qwen'), entryKey('cloud', 'beta')])
    store.set(RECENT_KEY, 'not json')
    expect(readRecent(fake)).toEqual([])
  })

  it('draws the thinking meter: the same ticks over each effort, rising, lit as far as the chosen one', () => {
    const { index, ticks } = effortMeter(EFFORTS, 'medium')
    expect(index).toBe(2)
    expect(ticks).toHaveLength(40)
    const per = (place: number) => ticks.slice(place * 8, place * 8 + 8)
    // "Off" is the flat baseline and never lit; the scale rises from the first thinking effort to the top.
    expect(per(0).every(tick => tick.at === 0 && !tick.lit)).toBe(true)
    expect(per(1)[0]!.at).toBe(0)
    expect(ticks[39]!.at).toBe(1)
    const heights = ticks.slice(8).map(tick => tick.at)
    expect([...heights].sort((a, b) => a - b)).toEqual(heights)
    expect([0, 1, 2, 3, 4].map(place => per(place).filter(tick => tick.lit).length)).toEqual([0, 8, 8, 0, 0])
    // With thinking off, or no effort chosen, the meter is dark.
    expect(effortMeter(EFFORTS, 'off').ticks.some(tick => tick.lit)).toBe(false)
    expect(effortMeter(EFFORTS, undefined)).toMatchObject({ index: -1 })
    expect(effortMeter(EFFORTS, undefined).ticks.some(tick => tick.lit)).toBe(false)
    // Two efforts share the same forty ticks; many efforts keep at least four each.
    const two = effortMeter([{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }], 'low')
    expect(two.ticks.map(tick => tick.lit)).toEqual([...Array<boolean>(20).fill(true), ...Array<boolean>(20).fill(false)])
    expect(effortMeter(Array.from({ length: 12 }, (_, i) => ({ id: `e${String(i)}`, name: String(i) })), 'e0').ticks).toHaveLength(48)
  })

  it('reads only what the catalogue states', () => {
    expect(canThink(GROUPS[0]!.models[0]!)).toBe(true)
    expect(canThink(GROUPS[0]!.models[1]!)).toBe(false)
    expect(canThink({ id: 'x', name: 'X', reasoning: { efforts: [{ id: 'off', name: 'Off' }] } })).toBe(false)
    expect(badgeText({ text: { en: 'New' }, tone: 'info' })).toBe('New')
    expect(badgeText({ text: '  ', tone: 'info' })).toBeUndefined()
  })
})

describe('the widget', () => {
  it('leads with the current model, its provider and what it is for, then its thinking effort', () => {
    const { dialog } = show(stateWith())
    expect(dialog.querySelector('[data-vesta-model-picker]')!.getAttribute('data-vesta-model-picker')).toBe('widget')
    const current = within(dialog).getByRole('region', { name: 'Qwen 27B' })
    expect(current.textContent).toContain('Local')
    expect(current.textContent).toContain('Everyday work on the home server.')
    const thinking = within(dialog).getByRole('radiogroup', { name: 'Thinking' })
    expect(within(thinking).getAllByRole('radio').map(r => r.textContent)).toEqual(['Off', 'Low', 'Medium', 'High', 'XHigh'])
    expect(within(thinking).getByRole('radio', { name: 'High' }).getAttribute('aria-checked')).toBe('true')
    // The meter: lit through Low, Medium and High (never over Off), dark beyond.
    const effort = dialog.querySelector('[data-vesta-effort]')!
    expect(effort.getAttribute('data-vesta-effort')).toBe('3')
    const ticks = [...effort.querySelectorAll<HTMLElement>('[aria-hidden="true"] > span')]
    expect(ticks).toHaveLength(40)
    expect(ticks.map(tick => tick.hasAttribute('data-lit')).join('')).toBe('false'.repeat(8) + 'true'.repeat(24) + 'false'.repeat(8))
    expect(ticks[39]!.style.getPropertyValue('--at')).toBe('1')
    // On open the light runs up from the first tick it reaches; the highest lit tick is the lead.
    expect([8, 9, 31, 32].map(i => ticks[i]!.style.getPropertyValue('--wait'))).toEqual(['0', '0.025', '0.575', '0'])
    expect(ticks.map((tick, i) => tick.hasAttribute('data-lead') ? i : -1).filter(i => i >= 0)).toEqual([31])
    // The chosen segment's chip stands at its place among the five.
    const chip = thinking.querySelector<HTMLElement>('span[aria-hidden="true"]')!
    expect([chip.hasAttribute('data-on'), chip.style.getPropertyValue('--place'), chip.style.getPropertyValue('--count')]).toEqual([true, '3', '5'])
    // The current model and its effort come before the models to switch to.
    const first = dialog.querySelector('[data-vesta-model]')!
    expect(thinking.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows each thing once: the current model is not listed again, and a provider is named once, over its models', () => {
    const { dialog } = show(stateWith({ groups: [GROUPS[0]!, { ...GROUPS[1]!, models: GROUPS[1]!.models.slice(0, 3) }] }))
    expect(listed(dialog)).toEqual(['Small brain', 'Alpha Pro', 'Beta Mini', 'Gamma'])
    expect(dialog.textContent!.split('Qwen 27B')).toHaveLength(2)
    expect(within(dialog).queryByRole('button', { name: 'Qwen 27B' })).toBeNull()
    // A provider is not repeated, cut off, on every row. Its heading says it; the rows do not
    // (a screen reader still hears it in each row's description).
    const tag = within(dialog).getByRole('button', { name: 'Alpha Pro' }).lastElementChild as HTMLElement
    expect([tag.textContent, tag.hidden]).toEqual(['Cloud', true])
    expect(within(dialog).getAllByRole('group').map(g => g.getAttribute('aria-label'))).toEqual(['Local', 'Cloud'])
    // The current model: its name with the tick, its provider whole on the line under it.
    expect(within(dialog).getByRole('region', { name: 'Qwen 27B' }).textContent).toBe('Qwen 27BLocalEveryday work on the home server.')
    expect(dialog.textContent).not.toMatch(/Models|Recent/)
  })

  it('shows a capability only where the catalogue states it, as a glyph, and invents nothing', () => {
    const { dialog } = show(stateWith())
    const gamma = within(dialog).getByRole('button', { name: 'Gamma' })
    expect(within(gamma).getByRole('img', { name: 'Can think' }).querySelector('svg')).not.toBeNull()
    const small = within(dialog).getByRole('button', { name: 'Small brain' })
    expect(within(small).queryByRole('img')).toBeNull()
    expect(small.textContent).toBe('Small brainLocal')
    expect(within(dialog).getByRole('button', { name: 'Beta Mini' }).textContent).toContain('Quick answers.')
    expect(dialog.textContent).not.toMatch(/vision|tools|context|tokens|\$/i)
  })

  it('changes the effort in place, with Left and Right too, and says what the effort means when the model does', () => {
    const { select, dialog } = show(stateWith({ current: { provider: 'local', model: 'qwen', reasoningEffort: 'medium' } }))
    const thinking = within(dialog).getByRole('radiogroup', { name: 'Thinking' })
    expect(dialog.textContent).toContain('Balanced speed and depth.')
    fireEvent.click(within(thinking).getByRole('radio', { name: 'XHigh' }))
    expect(select).toHaveBeenLastCalledWith({ provider: 'local', model: 'qwen', reasoningEffort: 'xhigh' })
    fireEvent.keyDown(within(thinking).getByRole('radio', { name: 'Medium' }), { key: 'ArrowLeft' })
    expect(select).toHaveBeenLastCalledWith({ provider: 'local', model: 'qwen', reasoningEffort: 'low' })
    fireEvent.keyDown(within(thinking).getByRole('radio', { name: 'Medium' }), { key: 'End' })
    expect(select).toHaveBeenLastCalledWith({ provider: 'local', model: 'qwen', reasoningEffort: 'xhigh' })
    expect(screen.queryByRole('dialog', { name: 'Model' })).not.toBeNull()
  })

  it('runs the light on from where it stood when the effort rises, and previews a level under the mouse', () => {
    const state = stateWith({ current: { provider: 'local', model: 'qwen', reasoningEffort: 'low' } })
    const props = { useModelDirectory: (pick: (v: ModelDirectoryState) => unknown) => pick(state), load: vi.fn(), select: vi.fn(async () => true), t } as unknown as ModelChipProps
    vi.useFakeTimers()
    const view = render(<ModelChip {...props} />)
    fireEvent.click(screen.getByRole('button', { name: /^Model:/ }))
    // The meter is live from its first effect (drawn dark, then lit: the opening sweep).
    expect(screen.getByRole('dialog', { name: 'Model' }).querySelector('[data-vesta-effort] > [data-live]')).not.toBeNull()
    // The opening sweep has to finish before the mouse previews.
    act(() => { vi.advanceTimersByTime(600) })
    const ticks = () => [...screen.getByRole('dialog', { name: 'Model' }).querySelectorAll<HTMLElement>('[data-vesta-effort] [aria-hidden="true"] > span:not([data-on])')].slice(0, 40)
    const marked = (name: string) => ticks().map((tick, i) => tick.hasAttribute(name) ? i : -1).filter(i => i >= 0)
    expect(marked('data-lit')).toEqual([8, 9, 10, 11, 12, 13, 14, 15])
    // A mouse on High: Medium's and High's ticks would come on (a preview); a touch does not preview.
    fireEvent.pointerEnter(screen.getByRole('radio', { name: 'High' }), { pointerType: 'touch' })
    expect(marked('data-ghost')).toEqual([])
    fireEvent.pointerEnter(screen.getByRole('radio', { name: 'High' }), { pointerType: 'mouse' })
    expect(marked('data-ghost')).toEqual(Array.from({ length: 16 }, (_, i) => 16 + i))
    // On Off: Low's lit ticks would go out, and Off's own flat ticks never light.
    fireEvent.pointerEnter(screen.getByRole('radio', { name: 'Off' }), { pointerType: 'mouse' })
    expect([marked('data-ghost'), marked('data-dim')]).toEqual([[], [8, 9, 10, 11, 12, 13, 14, 15]])
    fireEvent.pointerLeave(screen.getByRole('radiogroup', { name: 'Thinking' }))
    expect([marked('data-ghost'), marked('data-dim')]).toEqual([[], []])
    // The effort rises to High: the ticks already lit do not wait, the new ones follow from the old level.
    state.current = { provider: 'local', model: 'qwen', reasoningEffort: 'high' }
    view.rerender(<ModelChip {...props} />)
    expect(marked('data-lit')).toHaveLength(24)
    expect([8, 15, 16, 17, 31].map(i => ticks()[i]!.style.getPropertyValue('--wait'))).toEqual(['0', '0', '0', '0.025', '0.375'])
    // A re-render that changes no light keeps the sweep's timing.
    view.rerender(<ModelChip {...props} />)
    expect(ticks()[31]!.style.getPropertyValue('--wait')).toBe('0.375')
    // Lowered to Low, the light runs back down from the top tick that was lit; the mouse does not preview mid-sweep.
    state.current = { provider: 'local', model: 'qwen', reasoningEffort: 'low' }
    view.rerender(<ModelChip {...props} />)
    expect([15, 16, 30, 31, 32].map(i => ticks()[i]!.style.getPropertyValue('--wait'))).toEqual(['0', '0.375', '0.025', '0', '0'])
    fireEvent.pointerEnter(screen.getByRole('radio', { name: 'Medium' }), { pointerType: 'mouse' })
    expect(marked('data-ghost')).toEqual([])
    // One sweep later every tick answers at once again, and the preview with it.
    act(() => { vi.advanceTimersByTime(600) })
    expect(new Set(ticks().map(tick => tick.style.getPropertyValue('--wait')))).toEqual(new Set(['0']))
    expect(marked('data-ghost')).toEqual([16, 17, 18, 19, 20, 21, 22, 23])
    // The arrow keys take over from a resting mouse: its preview goes.
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Low' }), { key: 'ArrowRight' })
    expect(marked('data-ghost')).toEqual([])
  })

  it('says the provider\'s default applies while no effort is chosen, with no segment marked and the meter dark', () => {
    const { dialog } = show(stateWith({ current: { provider: 'local', model: 'qwen' }, groups: [{ ...GROUPS[0]!, models: [{ ...GROUPS[0]!.models[0]!, reasoning: { efforts: EFFORTS } }] }] }))
    const thinking = within(dialog).getByRole('radiogroup', { name: 'Thinking' })
    expect(within(thinking).getAllByRole('radio').every(r => r.getAttribute('aria-checked') === 'false')).toBe(true)
    expect(within(thinking).getAllByRole('radio')[0]!.tabIndex).toBe(0)
    expect(dialog.querySelector('[data-lit]')).toBeNull()
    expect(thinking.querySelector('span[aria-hidden="true"]')!.hasAttribute('data-on')).toBe(false)
    expect(dialog.textContent).toContain('The provider’s default until you choose.')
    // The catalogue's one model is the current one: there is nothing to list.
    expect(dialog.querySelector('[data-vesta-model]')).toBeNull()
    expect(within(dialog).queryByRole('group')).toBeNull()
  })

  it('picks a model in one tap, closes and remembers it', () => {
    const { select, dialog } = show(stateWith())
    fireEvent.click(within(dialog).getByRole('button', { name: 'Beta Mini' }))
    expect(select).toHaveBeenCalledWith({ provider: 'cloud', model: 'beta' })
    // The pick is the latest recent, the model left the one before it: it leads the list next time, one tap back.
    expect(readRecent()).toEqual([entryKey('cloud', 'beta'), entryKey('local', 'qwen')])
    expect(screen.getByRole('button', { name: /^Model:/ }).getAttribute('aria-expanded')).toBe('false')
  })

  it('gets a search field past six models: it filters, Enter takes the best match, Down enters the list', () => {
    const { select, dialog } = show(stateWith())
    const field = within(dialog).getByRole('searchbox', { name: 'Search models' })
    fireEvent.change(field, { target: { value: 'coder' } })
    expect(listed(dialog)).toEqual(['Delta Coder'])
    fireEvent.change(field, { target: { value: 'zzz' } })
    expect(dialog.textContent).toContain('No other model matches “zzz”.')
    fireEvent.change(field, { target: { value: 'beta' } })
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Beta Mini' }))
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(select).toHaveBeenCalledWith({ provider: 'cloud', model: 'beta' })
  })

  it('does not pick on Enter with nothing typed', () => {
    const { select, dialog } = show(stateWith())
    fireEvent.keyDown(within(dialog).getByRole('searchbox'), { key: 'Enter' })
    expect(select).not.toHaveBeenCalled()
  })

  it('is driven from the keyboard: Up and Down through the effort, the field and the models; typing searches', () => {
    const { select, dialog } = show(stateWith())
    const field = within(dialog).getByRole<HTMLInputElement>('searchbox')
    const row = (name: string) => within(dialog).getByRole('button', { name })
    const high = within(dialog).getByRole('radio', { name: 'High' })
    // One Tab stop in the list: its first model.
    expect([...dialog.querySelectorAll<HTMLElement>('[data-vesta-model]')].map(r => r.tabIndex)).toEqual([0, -1, -1, -1, -1, -1])
    row('Small brain').focus()
    fireEvent.keyDown(row('Small brain'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row('Alpha Pro'))
    fireEvent.keyDown(row('Alpha Pro'), { key: 'End' })
    expect(document.activeElement).toBe(row('Epsilon'))
    // The list does not wrap: Down at its end stays.
    fireEvent.keyDown(row('Epsilon'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row('Epsilon'))
    fireEvent.keyDown(row('Epsilon'), { key: 'Home' })
    fireEvent.keyDown(row('Small brain'), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(field)
    fireEvent.keyDown(field, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(high)
    fireEvent.keyDown(high, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(field)
    // A letter typed on a model, or on the effort, goes to the search field.
    row('Small brain').focus()
    fireEvent.keyDown(row('Small brain'), { key: 'd' })
    expect(document.activeElement).toBe(field)
    expect(field.value).toBe('d')
    // Focus never picked anything.
    expect(select).not.toHaveBeenCalled()
  })

  it('lists the recent picks first, once; a small catalogue has neither search nor recents, and Up from its top reaches the effort', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify([entryKey('cloud', 'delta'), entryKey('local', 'qwen')]))
    const { dialog } = show(stateWith())
    const recent = within(dialog).getByRole('group', { name: 'Recent' })
    expect(listed(recent)).toEqual(['Delta Coder'])
    expect(listed(within(dialog).getByRole('group', { name: 'Cloud' }))).not.toContain('Delta Coder')
    expect(listed(dialog)).toHaveLength(6)
    cleanup()
    const { dialog: small } = show(stateWith({ groups: [GROUPS[0]!] }))
    expect(within(small).queryByRole('searchbox')).toBeNull()
    expect(within(small).queryByRole('group', { name: 'Recent' })).toBeNull()
    const only = within(small).getByRole('button', { name: 'Small brain' })
    only.focus()
    fireEvent.keyDown(only, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(within(small).getByRole('radio', { name: 'High' }))
    // Without a field a letter jumps to the next model that starts with it.
    fireEvent.keyDown(within(small).getByRole('radio', { name: 'High' }), { key: 's' })
    expect(document.activeElement).toBe(only)
  })

  it('says when the catalogue failed and tries again; names a provider that failed and a model no longer offered', () => {
    const { load, dialog } = show(stateWith({ groups: [], status: 'error', error: 'offline' }))
    expect(within(dialog).getByRole('alert').textContent).toContain('The models could not be loaded.')
    load.mockClear()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }))
    expect(load).toHaveBeenCalledTimes(1)
    cleanup()
    const { dialog: partial } = show(stateWith({
      routable: false, current: { provider: 'gone', model: 'old-model' },
      failures: [{ id: 'remote', name: 'Remote', message: 'timed out' }],
    }))
    expect(partial.textContent).toContain('Remote: timed out')
    expect(within(partial).getByRole('region', { name: 'old-model' }).textContent).toContain('Not available right now')
    // Nothing is current in the catalogue, so every model is listed, and there is no effort to set.
    expect(listed(partial)).toHaveLength(7)
    expect(within(partial).queryByRole('radiogroup')).toBeNull()
  })
})

describe('the phone\'s sheet', () => {
  it('is named Model in the title bar like every sheet, with the current model on top of the panel', () => {
    onPhone()
    const { dialog } = show(stateWith())
    expect(dialog.querySelector('[data-vesta-model-picker]')!.getAttribute('data-vesta-model-picker')).toBe('sheet')
    const heroes = dialog.querySelectorAll('[data-vesta-model-current]')
    expect(heroes).toHaveLength(1)
    const hero = within(dialog).getByRole('region', { name: 'Qwen 27B' })
    expect(hero).toBe(heroes[0])
    expect(hero.textContent).toBe('Qwen 27BLocalEveryday work on the home server.')
    expect(dialog.querySelector('[data-vesta-model-picker]')!.contains(hero)).toBe(true)
    expect(within(dialog).getByText('Model')).toBeTruthy()
  })

  it('docks the thinking control under the models, in the thumb\'s reach, and the keys follow that order', () => {
    onPhone()
    const { select, dialog } = show(stateWith())
    const thinking = within(dialog).getByRole('radiogroup', { name: 'Thinking' })
    const rows = [...dialog.querySelectorAll<HTMLElement>('[data-vesta-model]')]
    const last = rows[rows.length - 1]!
    expect(last.compareDocumentPosition(thinking) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(dialog).getByRole('searchbox').compareDocumentPosition(rows[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    last.focus()
    fireEvent.keyDown(last, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(within(thinking).getByRole('radio', { name: 'High' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(last)
    fireEvent.click(within(thinking).getByRole('radio', { name: 'Low' }))
    expect(select).toHaveBeenLastCalledWith({ provider: 'local', model: 'qwen', reasoningEffort: 'low' })
    fireEvent.click(rows[0]!)
    expect(select).toHaveBeenLastCalledWith({ provider: 'local', model: 'small' })
  })

  it('stacks its parts for each build', () => {
    const all = { effort: true, search: true, list: true }
    expect(pickerStops('widget', all)).toEqual(['effort', 'search', 'list'])
    expect(pickerStops('sheet', all)).toEqual(['search', 'list', 'effort'])
    expect(pickerStops('sheet', { effort: true, search: false, list: false })).toEqual(['effort'])
  })
})

describe('the picker\'s look', () => {
  const sheet = readFileSync(join(import.meta.dirname, '..', 'src', 'client', 'composer', 'ModelPicker.module.css'), 'utf8')
  const rule = (selector: string): string => new RegExp(`(?:^|\\n)${selector.replace(/[.[\]:()'=*+>]/g, '\\$&')} \\{([^}]*)\\}`).exec(sheet)?.[1] ?? ''
  const phone = sheet.slice(sheet.indexOf('@media (max-width: 767.98px)'), sheet.indexOf('/* Reduced motion'))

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

  it('keeps every ink readable on the grounds it uses, in every palette and accent', () => {
    for (const base of Object.values(PALETTES)) {
      for (const accent of Object.keys(ACCENTS) as (keyof typeof ACCENTS)[]) {
        const p = withAccent(base, accent)
        // The widget's ground (the popover) and the sheet's (theme/palettes.ts: raised in the dark palettes, the canvas in Light).
        const grounds = [p.raised, p.scheme === 'dark' ? p.raised : p.canvas]
        // Captions and provider tags: on those, on the hero card (surface) and in the search field (fill).
        for (const ground of [...grounds, p.surface, p.fill]) expect(contrast(p.label3, ground), `${p.id} caption on ${ground}`).toBeGreaterThanOrEqual(4.5)
        // The meter's ticks are marks: 3:1, unlit and at both ends of the ember the lit ones are mixed from (both
        // ends stand on the same side of the ground, so every mix between them does too), and the mouse's preview.
        for (const ground of grounds) {
          for (const ember of [p.ember1, p.ember3]) {
            expect(contrast(ember, ground), `${p.id}/${accent} lit tick ${ember} on ${ground}`).toBeGreaterThanOrEqual(3)
            expect(Math.sign(luminance(channels(ember)) - luminance(channels(ground)))).toBe(p.scheme === 'dark' ? 1 : -1)
          }
          for (const mark of [p.label4, p.label2]) expect(contrast(mark, ground), `${p.id} unlit tick ${mark} on ${ground}`).toBeGreaterThanOrEqual(3)
        }
        // The segments: their labels on the track and on the chosen chip.
        for (const ink of [p.label1, p.label2]) expect(contrast(ink, p.fill), `${p.id} segment ${ink}`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(p.label1, p.selected)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('has one warm element, the meter\'s lit ticks, in the theme\'s ember; the selection is neutral', () => {
    const lit = rule('.meter[data-live] .tick[data-lit]::before')
    expect(lit).toMatch(/background-color: color-mix\(in srgb, var\(--vesta-ember-3\) calc\(var\(--at, 0\) \* 100%\), var\(--vesta-ember-1\)\);/)
    expect(lit).toMatch(/box-shadow: 0 0 calc\(var\(--at, 0\) \* var\(--vesta-space-8\)\) var\(--vesta-pilot-glow\);/)
    expect(rule('.tick::before')).toMatch(/background-color: var\(--vesta-label-4\)/)
    expect(rule('.meter[data-live] .tick[data-lead]::before')).toMatch(/box-shadow: 0 0 var\(--vesta-space-8\) var\(--vesta-pilot-glow\);/)
    const withoutComments = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
    // No other accent in the sheet (the focus rings and the field's focus are the theme's own tokens).
    expect(withoutComments.match(/--vesta-(accent|pilot|ember|glow)[\w-]*/g)).toEqual(['--vesta-ember-3', '--vesta-ember-1', '--vesta-pilot-glow', '--vesta-pilot-glow'])
    // The chosen segment is the kit's neutral chip.
    expect(rule('.thumb') + rule('.segmentOn')).not.toMatch(/accent|ember|pilot/)
    expect(rule('.thumb')).toMatch(/background: var\(--vesta-selected\)/)
    expect(rule('.thumb')).toMatch(/box-shadow: inset 0 0 0 1px var\(--vesta-control-edge\), inset 0 1px 0 var\(--vesta-highlight\)/)
    expect(rule('.segmentOn')).toMatch(/font-weight: var\(--vesta-fw-semibold\)/)
  })

  it('moves cheaply and cannot loop or restart: transitions only, the chip by transform, nothing with reduced motion', () => {
    expect(rule('.thumb')).toMatch(/transform: translateX\(calc\(var\(--place, 0\) \* 100%\)\);/)
    expect(rule('.thumb')).toMatch(/transition: transform var\(--vesta-dur-base\) var\(--vesta-ease-standard\), opacity /)
    const tick = rule('.tick::before')
    expect(tick.match(/transition: ([^;]*);/)?.[1]?.match(/(?:^|, )([\w-]+) /g)?.map(p => p.replace(/[ ,]/g, ''))).toEqual(['background-color', 'box-shadow', 'opacity'])
    expect(tick).toMatch(/transition-delay: calc\(var\(--wait, 0\) \* var\(--vesta-dur-base\)\);/)
    // No keyframes: the theme re-applies its styles when a setting is saved (a model change saves one), which would
    // restart a running animation mid-sweep; a transition is not touched by it.
    expect(sheet.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/@keyframes|animation/)
    // Lit only once live, so opening the picker has a dark style to run the light up from.
    expect(sheet).toMatch(/\.meter\[data-live\] \.tick\[data-lit\]::before \{/)
    expect(sheet).not.toMatch(/\n\.tick\[data-(lit|lead)\]::before \{/)
    const reduced = sheet.slice(sheet.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.tick::before,\s*\.thumb,[^{]*\{\s*transition: none;/)
  })

  it('is a small widget on wide screens: 320 wide, rows 36, controls 32, one fixed height while it filters', () => {
    expect(sheet).toMatch(/\.panel\.panel\[role='dialog'\] \{\s*width: min\(320px, /)
    expect(sheet).toMatch(/\.panel\.panel\.steady\[role='dialog'\] \{\s*height: min\(416px, /)
    expect(rule('.row')).toMatch(/min-height: var\(--vesta-h-36\)/)
    expect(rule('.segment')).toMatch(/min-height: var\(--vesta-h-32\)/)
    expect(rule('.search')).toMatch(/height: var\(--vesta-h-36\)/)
  })

  it('is built for the thumb on the phone: 44 targets, a larger meter, its own medium height; touch on a tablet gets 44 too', () => {
    for (const part of ['.segment', '.row']) expect(phone).toMatch(new RegExp(`\\${part} \\{[^}]*min-height: var\\(--vesta-h-44\\)`))
    expect(phone).toMatch(/\.search \{\s*height: var\(--vesta-h-44\)/)
    expect(phone).toMatch(/--meter-max: var\(--vesta-space-24\)/)
    expect(phone).toMatch(/\.panel\.panel\[data-detent='medium'\] \{\s*height: 64dvh;/)
    expect(sheet).toMatch(/@media \(pointer: coarse\) \{\s*\.segment,\s*\.row \{\s*min-height: var\(--vesta-h-44\)/)
    // A segment's hit area covers its share of the meter above it.
    expect(rule('.segment::before')).toMatch(/inset: calc\(-1 \* \(var\(--meter-max\) \+ var\(--vesta-space-4\)\)\) 0 0;/)
    expect(rule('.meter')).toMatch(/pointer-events: none/)
  })

  // The four menus are one family, so their titles match.
  it('names the four composer menus the same way: one overline, at one place', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
    const rule = (css: string, start: string) => css.slice(css.indexOf(start), css.indexOf('}', css.indexOf(start)))
    const place = 'padding: var(--vesta-space-12) var(--vesta-space-12) var(--vesta-space-4);'
    expect(rule(sheet, '\n.title {')).toContain(place)
    expect(rule(sheet, '\n.title {')).toContain('font-size: var(--vesta-fs-overline);')
    expect(rule(read('src/client/composer/AccessPanel.module.css'), '\n.head {')).toContain(place)
    expect(read('src/styles/profile.css')).toContain(place)
    expect(read('src/client/composer/Capabilities.tsx')).toContain('clsx(picker.title, css.titleLine)')
    expect(sheet.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/:has\([^)]*:has\(/)
  })
})
