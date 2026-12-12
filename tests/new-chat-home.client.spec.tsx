// @vitest-environment jsdom
/** The new-chat screen draws the date, the greeting or the folder, and its cards; a tap opens the right thing. */
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { HeroFrame } from '../src/client/hero/Hero.tsx'
import type { HomeData } from '../src/client/hero/source.ts'
import { en } from '../src/client/hero/locales.ts'

afterEach(cleanup)

const t = (key: keyof typeof en, params?: Record<string, string | number>) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replace(`{${name}}`, String(value)), en[key])
const now = Date.now()
const busy: HomeData = {
  scope: { kind: 'top' },
  chats: [
    { id: 'run', title: 'Compare routes', updatedAt: now, running: true },
    { id: 'jobchat', title: 'Tidy the photos', updatedAt: now - 1000, running: false },
    { id: 'old', title: 'Kitchen lights', updatedAt: now - 2000, running: false, folder: 'Home' },
  ],
  jobs: [{ id: 'j', label: 'Photo backup sync', chatId: 'jobchat', startedAt: now }],
  tasks: [{ id: 'task', title: 'Evening wind-down', at: now + 3_600_000, repeat: 'daily' }],
  watch: ['run', 'jobchat', 'old'],
  jobsOn: true,
}

function draw(data: HomeData) {
  const open = vi.fn()
  const openTasks = vi.fn()
  const unwatch = vi.fn()
  const watchJobs = vi.fn(() => unwatch)
  const view = render(<HeroFrame hero useHome={select => select(data)} open={open} openTasks={openTasks} watchJobs={watchJobs} t={t}><div /></HeroFrame>)
  return { view, open, openTasks, watchJobs, unwatch }
}

it('at the top level: the date and greeting, then running, job, task and recent cards; no logo', () => {
  const { view, watchJobs } = draw(busy)
  expect(view.container.querySelector('h1')?.textContent).toMatch(/^Good (morning|afternoon|evening)|Still up\?$/)
  expect(view.container.querySelector('img')).toBeNull()
  const kinds = [...view.container.querySelectorAll('nav button')].map(card => (card as HTMLElement).dataset.kind)
  expect(kinds).toEqual(['running', 'job', 'task', 'recent'])
  expect(view.getByText('In: Tidy the photos')).toBeTruthy()
  expect(view.getByText('Every day')).toBeTruthy()
  expect(watchJobs).toHaveBeenCalledWith(['run', 'jobchat', 'old'])
})

it('opens the chat for a chat or a job, and the tasks panel for a task with no chat', () => {
  const { view, open, openTasks } = draw(busy)
  fireEvent.click(view.getByText('Compare routes'))
  fireEvent.click(view.getByText('Photo backup sync'))
  fireEvent.click(view.getByText('Evening wind-down'))
  expect(open.mock.calls).toEqual([['run'], ['jobchat']])
  expect(openTasks).toHaveBeenCalledTimes(1)
})

it('in a folder: the folder takes the greeting\'s place, with its chat count', () => {
  const { view } = draw({ ...busy, scope: { kind: 'folder', id: 'trip', title: 'Sample trip', count: 3 } })
  expect(view.container.querySelector('h1')?.textContent).toBe('Sample trip')
  expect(view.getByText('3 chats')).toBeTruthy()
})

it('outside the blank home it is DSH\'s chat as it is', () => {
  const view = render(<HeroFrame hero={false} useHome={select => select(busy)} open={vi.fn()} openTasks={vi.fn()} watchJobs={vi.fn(() => () => {})} t={t}><p>chat</p></HeroFrame>)
  expect(view.container.querySelector('[data-vesta-hero]')).toBeNull()
  expect(view.getByText('chat')).toBeTruthy()
})
