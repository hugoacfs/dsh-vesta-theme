// @vitest-environment jsdom
/** The new-chat screen draws the mark, the date, the greeting or the folder, and the Now strip or the starters; a tap does the right thing. */
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { HeroFrame, STARTER_ICON, starterCards } from '../src/client/hero/Hero.tsx'
import type { HomeData } from '../src/client/hero/source.ts'
import { en } from '../src/client/hero/locales.ts'

afterEach(cleanup)

const t = (key: keyof typeof en, params?: Record<string, string | number>) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replace(`{${name}}`, String(value)), en[key])
const now = Date.now()
const busy: HomeData = {
  scope: { kind: 'top' },
  chats: [
    { id: 'run', title: 'Flights to Lisbon', updatedAt: now, running: true },
    { id: 'jobchat', title: 'Tidy the photos', updatedAt: now - 1000, running: false },
    { id: 'old', title: 'Kitchen lights', updatedAt: now - 2000, running: false, folder: 'Home' },
  ],
  jobs: [{ id: 'j', label: 'Photo backup sync', chatId: 'jobchat', startedAt: now }],
  tasks: [{ id: 'task', title: 'Evening wind-down', at: now + 3_600_000, repeat: 'daily' }],
  watch: ['run', 'jobchat', 'old'],
  jobsOn: true,
}

const idle: HomeData = { ...busy, chats: busy.chats.map(chat => ({ ...chat, running: false })).concat({ id: 'blank', title: '', updatedAt: now + 1, running: false }), jobs: [], tasks: [] }
const brand = { name: 'Harness', badge: '', mark: '/mark.svg' }

function draw(data: HomeData, composer?: JSX.Element) {
  const open = vi.fn()
  const openTasks = vi.fn()
  const unwatch = vi.fn()
  const watchJobs = vi.fn(() => unwatch)
  const view = render(<HeroFrame hero useHome={select => select(data)} useBrand={select => select(brand)} open={open} openTasks={openTasks} watchJobs={watchJobs} t={t}>{composer ?? <div />}</HeroFrame>)
  return { view, open, openTasks, watchJobs, unwatch }
}

it('at the top level: no mark, the date, the greeting and the prompt, then the Now strip of what is in motion', () => {
  const { view, watchJobs } = draw(busy)
  expect(view.container.querySelector('h1')?.textContent).toMatch(/^Good (morning|afternoon|evening)|Still up\?$/)
  expect(view.container.querySelector('img[data-vesta-home-mark]')).toBeNull()
  expect(view.getByText('What can I help with?')).toBeTruthy()
  const strip = view.getByRole('navigation', { name: 'Now' })
  const kinds = [...strip.querySelectorAll('button')].map(card => card.dataset.kind)
  expect(kinds).toEqual(['running', 'job', 'task'])
  expect(view.getByText('Running')).toBeTruthy()
  expect(view.getByText('Scheduled')).toBeTruthy()
  expect(view.queryByText('Kitchen lights')).toBeNull()
  // Rich cards: a lead (the pilot light for a running chat, an icon for the rest), the title, then state, detail and
  // time in the card itself, none of it left to a hover title.
  const [running, job, task] = [...strip.querySelectorAll('button')]
  expect(running!.querySelector('[aria-hidden] > span')).not.toBeNull()
  expect(running!.querySelector('svg')).toBeNull()
  expect(job!.querySelector('[aria-hidden] svg')).not.toBeNull()
  expect(job!.textContent).toContain('In: Tidy the photos')
  expect(task!.textContent).toContain('Every day')
  expect(strip.querySelector('[title]')).toBeNull()
  // No starters unless the settings name some.
  expect(view.queryByRole('navigation', { name: 'Suggestions' })).toBeNull()
  expect(watchJobs).toHaveBeenCalledWith(['run', 'jobchat', 'old'])
})

it('with nothing in motion: the latest titled chats to continue, no starters and no untitled chat', () => {
  const { view } = draw(idle)
  const strip = view.getByRole('navigation', { name: 'Continue' })
  expect([...strip.querySelectorAll('button')].map(card => card.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Flights to Lisbon')]))
  expect(view.queryByRole('navigation', { name: 'Suggestions' })).toBeNull()
  expect(view.queryByRole('navigation', { name: 'Now' })).toBeNull()
  expect(view.container.textContent).not.toMatch(/Untitled/)
})

it('takes the starters from the settings when they are set', () => {
  const { view } = draw({ ...idle, starters: [{ text: 'Plan a trip' }, { text: 'Fix a bug' }] })
  expect([...view.getByRole('navigation', { name: 'Suggestions' }).querySelectorAll('button')].map(chip => chip.textContent)).toEqual(['Plan a trip', 'Fix a bug'])
})

it('a configured starter keeps its own line and icon; a plain one that is the theme\'s own takes that one\'s; any other gets the default icon', () => {
  const cards = starterCards([
    { text: 'Plan a trip', description: 'Flights, beds and a route', icon: 'compass' },
    { text: 'plan my day' },
    { text: 'Fix a bug', icon: 'no-such-icon' },
  ], t)
  expect(cards).toEqual([
    { text: 'Plan a trip', description: 'Flights, beds and a route', icon: 'compass' },
    { text: 'plan my day', description: en['starter.1.description'], icon: 'calendar-blank' },
    { text: 'Fix a bug', description: undefined, icon: STARTER_ICON },
  ])
  expect(starterCards([], t)).toEqual([])
  expect(starterCards(undefined, t)).toEqual([])
})

it('a starter goes into the composer, after a draft already there', () => {
  const { view } = draw({ ...idle, starters: [{ text: en['starter.1'] }, { text: en['starter.2'] }] }, <div data-composer-input="" contentEditable suppressContentEditableWarning tabIndex={0} />)
  const input = view.container.querySelector<HTMLElement>('[data-composer-input]')!
  const exec = vi.fn(() => true)
  document.execCommand = exec
  try {
    fireEvent.click(view.getByText(en['starter.1']))
    expect(document.activeElement).toBe(input)
    expect(exec).toHaveBeenLastCalledWith('insertText', false, en['starter.1'])
    input.textContent = 'Tomorrow'
    fireEvent.click(view.getByText(en['starter.2']))
    expect(exec).toHaveBeenLastCalledWith('insertText', false, ` ${en['starter.2']}`)
  } finally {
    delete (document as { execCommand?: unknown }).execCommand
  }
})

it('shows no mark when none is configured', () => {
  const view = render(<HeroFrame hero useHome={select => select(busy)} useBrand={select => select({ ...brand, mark: '' })} open={vi.fn()} openTasks={vi.fn()} watchJobs={vi.fn(() => () => {})} t={t}><div /></HeroFrame>)
  expect(view.container.querySelector('img')).toBeNull()
})

it('opens the chat for a chat or a job, and the tasks panel for a task with no chat', () => {
  const { view, open, openTasks } = draw(busy)
  fireEvent.click(view.getByText('Flights to Lisbon'))
  fireEvent.click(view.getByText('Photo backup sync'))
  fireEvent.click(view.getByText('Evening wind-down'))
  expect(open.mock.calls).toEqual([['run'], ['jobchat']])
  expect(openTasks).toHaveBeenCalledTimes(1)
})

it('in a folder: the folder takes the greeting\'s place, with its chat count, and no mark or starters', () => {
  const { view } = draw({ ...idle, scope: { kind: 'folder', id: 'trip', title: 'Lisbon trip', count: 3 } })
  expect(view.container.querySelector('h1')?.textContent).toBe('Lisbon trip')
  expect(view.getByText('3 chats')).toBeTruthy()
  expect(view.container.querySelector('img')).toBeNull()
  expect(view.queryByRole('navigation', { name: 'Suggestions' })).toBeNull()
  // Nothing in motion there: up to three titled chats to continue.
  const cards = [...view.getByRole('navigation', { name: 'Continue' }).querySelectorAll('button')]
  expect(cards.map(card => card.dataset.kind)).toEqual(['recent', 'recent', 'recent'])
  expect(cards.map(card => card.querySelector('[data-card-title]')?.textContent)).toEqual(['Flights to Lisbon', 'Tidy the photos', 'Kitchen lights'])
})

it('outside the blank home it is DSH\'s chat as it is', () => {
  const view = render(<HeroFrame hero={false} useHome={select => select(busy)} open={vi.fn()} openTasks={vi.fn()} watchJobs={vi.fn(() => () => {})} t={t}><p>chat</p></HeroFrame>)
  expect(view.container.querySelector('[data-vesta-hero]')).toBeNull()
  expect(view.getByText('chat')).toBeTruthy()
})
