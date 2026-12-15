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
  expect(notice.textContent).toContain('Home turned off')
  expect(notice.textContent).toContain('Applies from your next message.')
  expect(view.container.querySelector('details')).toBeNull()
})

it('uses the same notice for enabling a capability', () => {
  const node = { outcome: { kind: 'success' as const, text: 'Web search switched on.' } }
  const view = render(<CapabilitiesHistory t={t} node={node} />)
  const notice = view.getByRole('note')
  expect(notice.getAttribute('data-state')).toBe('on')
  expect(within(notice).getByText('Web search')).toBeTruthy()
  // A system line, "Web search turned on", not a tile and a green badge.
  expect(notice.textContent).toBe('Web search turned on')
  expect(notice.querySelector('svg')).toBeNull()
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

it('reads a change from the command itself and names the group from the chat\'s catalogue', () => {
  const groups = [{ id: 'home', label: 'Home and lights', description: 'x', locked: false }]
  const useProjection = () => ({ revision: 1, off: [], pending: null, groups, presets: null })
  // What was asked decides which group and which way; the reply's wording is not parsed for either.
  const node = { args: ' HOME off ', outcome: { kind: 'success' as const, text: 'Home switched off.' } }
  const view = render(<CapabilitiesHistory t={t} node={node} useProjection={useProjection} />)
  expect(view.getByRole('note').textContent).toBe('Home and lights turned off')
  expect(view.getByRole('note').getAttribute('data-state')).toBe('off')
  // A group the catalogue no longer lists keeps the name the Host replied with.
  view.rerender(<CapabilitiesHistory t={t} node={{ args: 'gone on', outcome: { kind: 'success', text: 'Gone switched on.' } }} useProjection={useProjection} />)
  expect(view.getByRole('note').textContent).toBe('Gone turned on')
  // No projection for the row (an older harness): the reply's name.
  view.rerender(<CapabilitiesHistory t={t} node={{ args: 'home off', outcome: { kind: 'success', text: 'Home switched off.' } }} useProjection={() => undefined} />)
  expect(view.getByRole('note').textContent).toBe('Home turned off')
})

it('shows a reset as the same system line, and when it waits', () => {
  const view = render(<CapabilitiesHistory t={t} node={{ args: 'reset', outcome: { kind: 'success', text: 'Capabilities reset to the defaults.' } }} />)
  const notice = view.getByRole('note')
  expect(notice.hasAttribute('data-vesta-capabilities-change')).toBe(true)
  expect(notice.getAttribute('data-state')).toBe('reset')
  expect(notice.textContent).toBe('Capabilities reset to defaults')
  // No state dot: a reset is neither on nor off.
  expect(notice.querySelector('[aria-hidden="true"]')).toBeNull()
  view.rerender(<CapabilitiesHistory t={t} node={{ args: 'reset', outcome: { kind: 'success', text: 'Capabilities reset to the defaults. Applies from your next message.' } }} />)
  expect(view.getByRole('note').textContent).toBe('Capabilities reset to defaultsApplies from your next message.')
})

it('keeps a refusal and a waiting command as the plain line', () => {
  const view = render(<CapabilitiesHistory t={t} node={{ args: 'read off', outcome: { kind: 'error', text: 'Read files & memory is always on.' } }} />)
  expect(view.getByRole('note').hasAttribute('data-vesta-capabilities-change')).toBe(false)
  expect(view.getByRole('note').hasAttribute('data-failed')).toBe(true)
  view.rerender(<CapabilitiesHistory t={t} node={{ args: 'home off', outcome: null }} />)
  expect(view.getByRole('note').textContent).toBe('Changing capabilities…')
  view.rerender(<CapabilitiesHistory t={t} node={{ outcome: { kind: 'success' } }} />)
  expect(view.getByRole('note').textContent).toBe('')
})
