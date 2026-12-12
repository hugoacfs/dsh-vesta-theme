// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { CapabilitiesHistory, type CapabilitiesHistoryProps } from '../src/client/conversation/CapabilitiesHistory.tsx'
import { en } from '../src/client/conversation/locales.ts'

afterEach(cleanup)

const t: CapabilitiesHistoryProps['t'] = (key, params) =>
  Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replaceAll('{' + name + '}', String(value)), en[key])

it('makes a collapsed, read-only snapshot from the saved list', () => {
  const text = [
    'Capabilities in this conversation:',
    '- Web search (web-search): on',
    '- Memory (write) (memory-write): on (off from your next message)',
    '- Home (home): off in the conversation that started this one',
    '- Read files & memory (read): always on',
  ].join('\n')
  const view = render(<CapabilitiesHistory t={t} node={{ outcome: { kind: 'success', text } }} />)
  const snapshot = view.container.querySelector('details')!
  expect(snapshot.open).toBe(false)
  expect(view.getByText('2 on · 1 off · 1 always on')).toBeTruthy()
  fireEvent.click(snapshot.querySelector('summary')!)
  expect(snapshot.open).toBe(true)
  expect(view.getByText('Memory (write)', { exact: false })).toBeTruthy()
  expect(view.getByText('Off from your next message')).toBeTruthy()
  expect(view.getByText('Off in the conversation that started this one')).toBeTruthy()
  expect(view.getByText('Always on', { exact: true })).toBeTruthy()
  const ids = within(snapshot).getByRole('checkbox', { name: 'Show command IDs' }) as HTMLInputElement
  expect(ids.checked).toBe(false)
  fireEvent.click(ids)
  expect(ids.checked).toBe(true)
})

it('keeps switch confirmations separate from the snapshot and says when a change applies', () => {
  const node = { outcome: { kind: 'success' as const, text: 'Home switched off. Applies from your next message.' } }
  const view = render(<CapabilitiesHistory t={t} node={node} />)
  const notice = view.getByRole('note')
  expect(notice.getAttribute('data-state')).toBe('off')
  expect(within(notice).getByText('Home')).toBeTruthy()
  expect(within(notice).getByText('Off')).toBeTruthy()
  expect(notice.textContent).toContain('Applies from your next message.')
  expect(view.container.querySelector('details')).toBeNull()
})

it('uses the same notice for enabling a capability', () => {
  const node = { outcome: { kind: 'success' as const, text: 'Web search switched on.' } }
  const view = render(<CapabilitiesHistory t={t} node={node} />)
  const notice = view.getByRole('note')
  expect(notice.getAttribute('data-state')).toBe('on')
  expect(within(notice).getByText('Web search')).toBeTruthy()
  expect(within(notice).getByText('On')).toBeTruthy()
})

it('keeps unknown history formats and errors readable', () => {
  const text = 'Capabilities in this conversation:\n- Older entry: off'
  const view = render(<CapabilitiesHistory t={t} node={{ outcome: { kind: 'success', text } }} />)
  expect(view.getByRole('note').textContent).toBe(text)
  expect(view.container.querySelector('details')).toBeNull()
  view.rerender(<CapabilitiesHistory t={t} node={{ outcome: { kind: 'error', text: 'Unknown capability.' } }} />)
  expect(view.getByRole('note').hasAttribute('data-failed')).toBe(true)
  expect(view.getByText('Unknown capability.')).toBeTruthy()
})
