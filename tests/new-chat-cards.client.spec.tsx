// @vitest-environment jsdom
/** Other plugins' readings on the new-chat screen: the slot the hero renders, the group it draws, and where it gives way. */
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { HeroFrame } from '../src/client/hero/Hero.tsx'
import { HOME_CARDS_MAX, HOME_CARDS_SLOT, renderHomeCards, type HomeCardsOwnerProps } from '../src/client/hero/extra.tsx'
import { fitHero } from '../src/client/hero/layout.ts'
import type { HomeData } from '../src/client/hero/source.ts'
import { en } from '../src/client/hero/locales.ts'

afterEach(cleanup)

const t = (key: keyof typeof en, params?: Record<string, string | number>) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replace(`{${name}}`, String(value)), en[key])
const now = Date.now()
const top: HomeData = {
  scope: { kind: 'top' },
  chats: [{ id: 'a', title: 'Flights to Lisbon', updatedAt: now, running: false }],
  jobs: [], tasks: [], watch: [], jobsOn: false,
}

/** A plugin entry of the slot, as DSH's renderer would call it with the hero's owner props. */
function draw(data: HomeData, entry: (owner: HomeCardsOwnerProps) => ReactNode) {
  const renderSlot = vi.fn((slot: string, owner: object) => slot === HOME_CARDS_SLOT ? entry(owner as HomeCardsOwnerProps) : null)
  const view = render(<HeroFrame hero renderSlot={renderSlot} useHome={select => select(data)} open={vi.fn()} openTasks={vi.fn()} watchJobs={() => () => {}} t={t}><div /></HeroFrame>)
  return { view, renderSlot }
}

it('renders the slot at the top level, under the theme\'s own cards: one captioned surface of readings', () => {
  const open = vi.fn()
  const { view } = draw(top, ({ renderHomeCards: cards }) => cards({ label: 'Server', cards: [
    { key: 'gpu', title: 'RTX 3090', value: '23.1 / 24 GB', detail: '87% load', icon: 'squares-four', meter: 0.96, onSelect: open },
    { key: 'svc', title: 'Services', value: '2 need attention', icon: 'warning-circle', tone: 'attention' },
  ] }))
  const group = view.getByRole('group', { name: 'Server' })
  // After Continue in the page order: the plugin's group never stands above the theme's cards.
  const continueStrip = view.getByRole('navigation', { name: 'Continue' })
  expect(continueStrip.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(group.querySelector('p')?.textContent).toBe('Server')
  // One row on one surface: the cells are the row's children, which is what the fit measures and hides.
  const row = group.querySelector<HTMLElement>('[data-home-cards-strip]')!
  const [gpu, svc] = [...row.children] as HTMLElement[]
  expect([gpu!.dataset.kind, svc!.dataset.kind]).toEqual(['extra', 'extra'])
  // A reading with an action is a button; one without is not a control. Name, value, detail, in that order.
  expect(gpu!.tagName).toBe('BUTTON')
  expect([...gpu!.children].map(part => part.textContent)).toEqual(['RTX 3090', '23.1 / 24 GB', '87% load'])
  // A share is a bar in the icon's place (not both); the number stays in the text.
  expect(gpu!.querySelector<HTMLElement>('[data-home-card-meter]')?.style.getPropertyValue('--home-reading-share')).toBe('0.96')
  expect(gpu!.querySelector('svg')).toBeNull()
  fireEvent.click(gpu!)
  expect(open).toHaveBeenCalledOnce()
  expect(svc!.tagName).toBe('DIV')
  expect(svc!.dataset.tone).toBe('attention')
  expect(svc!.querySelector('[data-home-card-meter]')).toBeNull()
  expect(svc!.querySelector('svg')).not.toBeNull()
  // One reading has a detail, so every cell keeps the line and the values stand on one line.
  expect([...svc!.children].map(part => part.textContent)).toEqual(['Services', '2 need attention', ''])
  // Nothing left to a hover title.
  expect(group.querySelector('[title]')).toBeNull()
})

it('a group without any detail has two-line cells, and a reading without an icon or a share has no glyph', () => {
  const view = render(<>{renderHomeCards({ label: 'Plain', cards: [{ key: 'a', title: 'Queue', value: '3 waiting' }, { key: 'b', title: 'Unknown icon', icon: 'not-an-icon' }] })}</>)
  const [plain, unknown] = [...view.container.querySelectorAll<HTMLElement>('[data-kind="extra"]')]
  expect([...plain!.children].map(part => part.textContent)).toEqual(['Queue', '3 waiting'])
  expect(plain!.querySelector('svg, [data-home-card-meter]')).toBeNull()
  // A name the theme does not have draws the default icon.
  expect(unknown!.querySelector('svg')).not.toBeNull()
})

it('is not rendered in a folder, nor without DSH\'s slot renderer', () => {
  const { view, renderSlot } = draw({ ...top, scope: { kind: 'folder', id: 'f', title: 'Trips', count: 1 } }, ({ renderHomeCards: cards }) => cards({ label: 'Server', cards: [{ key: 'a', title: 'A' }] }))
  expect(renderSlot).not.toHaveBeenCalled()
  expect(view.queryByRole('group')).toBeNull()
  cleanup()
  const plain = render(<HeroFrame hero useHome={select => select(top)} open={vi.fn()} openTasks={vi.fn()} watchJobs={() => () => {}} t={t}><div /></HeroFrame>)
  expect(plain.container.querySelector('[data-strip="extra"]')).toBeNull()
})

it('draws nothing for an empty or malformed group, drops malformed cards, caps the count, and clamps the meter and tone', () => {
  expect(renderHomeCards({ label: 'Server', cards: [] })).toBeNull()
  expect(renderHomeCards({ label: ' ', cards: [{ key: 'a', title: 'A' }] })).toBeNull()
  expect(renderHomeCards(null as never)).toBeNull()
  const many = Array.from({ length: HOME_CARDS_MAX + 3 }, (_, index) => ({ key: String(index), title: `Card ${index}` }))
  const view = render(<>{renderHomeCards({ label: 'Many', cards: [
    { key: 'x', title: '' }, { title: 'no key' } as never, null as never,
    { key: 'm', title: 'Meter', meter: 7, tone: 'loud' as never, icon: 'not-an-icon' },
    ...many,
  ] })}</>)
  const cards = [...view.container.querySelectorAll<HTMLElement>('[data-kind="extra"]')]
  expect(cards).toHaveLength(HOME_CARDS_MAX)
  expect(cards[0]!.textContent).toBe('Meter')
  expect(cards[0]!.dataset.tone).toBe('neutral')
  expect(cards[0]!.querySelector<HTMLElement>('[data-home-card-meter]')?.style.getPropertyValue('--home-reading-share')).toBe('1')
})

it('the plugin rows give way before the theme\'s cards, found again on every fit', () => {
  const root = document.createElement('div')
  const greeting = document.createElement('div')
  const own = document.createElement('nav')
  const extra = document.createElement('div')
  greeting.append(own, extra)
  root.append(greeting)
  vi.spyOn(greeting, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 200))
  const place = (strip: HTMLElement, top: number) => {
    const button = document.createElement('button')
    strip.append(button)
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 160, 72))
    vi.spyOn(button, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList)
    return button
  }
  const card = place(own, 60)
  const strips = () => [own, ...Array.from(extra.querySelectorAll<HTMLElement>('[data-home-cards-strip]'))]
  fitHero(root, greeting, null, strips)
  expect(card.hidden).toBe(false)
  // A group that arrives later is measured on the next fit, and its row, which does not fit, goes.
  const strip = document.createElement('div')
  strip.dataset.homeCardsStrip = ''
  extra.append(strip)
  const reading = place(strip, 150)
  fitHero(root, greeting, null, strips)
  expect(card.hidden).toBe(false)
  expect(reading.hidden).toBe(true)
  expect(strip.hidden).toBe(true)
})

it('on a short screen the theme\'s rows after the second go before a plugin\'s row, and that before the first two', () => {
  // A stand-in for the page's layout: every showing card stacks under the last, so a hidden row lets the rest move up.
  const root = document.createElement('div')
  const greeting = document.createElement('div')
  const own = document.createElement('nav')
  const extra = document.createElement('div')
  extra.dataset.homeCardsStrip = ''
  greeting.append(own, extra)
  root.append(greeting)
  let height = 0
  vi.spyOn(greeting, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 400, height))
  const all: HTMLElement[] = []
  const place = (strip: HTMLElement) => {
    const button = document.createElement('button')
    strip.append(button)
    all.push(button)
    const top = () => all.slice(0, all.indexOf(button)).filter(other => !other.hidden).length * 80
    vi.spyOn(button, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, top(), 160, 72))
    vi.spyOn(button, 'getClientRects').mockImplementation(() => ({ length: button.hidden ? 0 : 1 }) as DOMRectList)
    return button
  }
  const cards = [place(own), place(own), place(own), place(own)]
  const reading = place(extra)
  const showing = () => [...cards, reading].map(button => !button.hidden)
  // Room for everything.
  height = 5 * 80
  fitHero(root, greeting, null, [own, extra])
  expect(showing()).toEqual([true, true, true, true, true])
  // One row short: the fourth card goes, and the reading moves up into its place.
  height = 4 * 80
  fitHero(root, greeting, null, [own, extra])
  expect(showing()).toEqual([true, true, true, false, true])
  // Two short: the third card too; the first two and the reading stay.
  height = 3 * 80
  fitHero(root, greeting, null, [own, extra])
  expect(showing()).toEqual([true, true, false, false, true])
  // Three short: now the reading, never the theme's first two rows.
  height = 2 * 80
  fitHero(root, greeting, null, [own, extra])
  expect(showing()).toEqual([true, true, false, false, false])
  expect(extra.hidden).toBe(true)
  // Then the first rows, from the bottom up; and everything returns with the room.
  height = 80
  fitHero(root, greeting, null, [own, extra])
  expect(showing()).toEqual([true, false, false, false, false])
  height = 5 * 80
  fitHero(root, greeting, null, [own, extra])
  expect(showing()).toEqual([true, true, true, true, true])
  expect(extra.hidden).toBe(false)
})
