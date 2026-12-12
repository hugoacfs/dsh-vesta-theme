// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { GoalHistory } from '../src/client/conversation/GoalHistory.tsx'
import { en } from '../src/client/conversation/locales.ts'

afterEach(cleanup)

const t = (key: keyof typeof en) => en[key]

it('shows a short empty goal and keeps the saved command help in a disclosure', () => {
  const outcome = { kind: 'success' as const, text: 'No goal is currently set.\nUsage: /goal [<objective>|clear]' }
  const view = render(<GoalHistory node={{ outcome }} t={t} />)
  const disclosure = view.container.querySelector('details')!
  expect(disclosure.open).toBe(false)
  expect(disclosure.querySelector('summary')!.textContent).toBe('Goal No goal set')
  fireEvent.click(disclosure.querySelector('summary')!)
  expect(disclosure.open).toBe(true)
  expect(disclosure.querySelector('code')!.textContent).toBe('/goal [<objective>|clear]')
})

it('shows the goal status up front and preserves multiline objectives and supporting details', () => {
  const outcome = {
    kind: 'success' as const,
    text: 'Goal paused\nStatus: paused\nObjective: Check UI\nAcross browsers\nRounds: 1/5\n\nCommands: /goal resume',
  }
  const view = render(<GoalHistory node={{ outcome }} t={t} />)
  expect(view.container.querySelector('summary')!.textContent).toBe('Goal paused')
  expect(view.getByText(/Check UI/).textContent).toContain('Across browsers\nRounds: 1/5')
  expect(view.getByText('/goal resume')).toBeTruthy()
})

it('keeps an error without command help as a plain status row', () => {
  const outcome = { kind: 'error' as const, text: 'No goal is available.' }
  const view = render(<GoalHistory node={{ outcome }} t={t} />)
  expect(view.getByRole('note').hasAttribute('data-failed')).toBe(true)
  expect(view.getByText('No goal is available.')).toBeTruthy()
  expect(view.container.querySelector('details')).toBeNull()
})
