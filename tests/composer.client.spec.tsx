// @vitest-environment jsdom
/** The composer's access control names modes readably and asks before risky ones. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccessChip, ModelChip, findModel, modeName, type AccessChipProps, type ModelChipProps } from '../src/client/composer/Chips.tsx'
import { en } from '../src/client/composer/locales.ts'
import type { AccessMode, ModelDirectoryState } from '../src/client/dsh.ts'

afterEach(cleanup)

const t = ((key: keyof typeof en, params?: Record<string, string>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => params?.[name] ?? '')) as AccessChipProps['t']
const MODES: AccessMode[] = [
  { value: 'read-only', name: 'read-only' },
  { value: 'workspace-write', name: 'workspace-write' },
  { value: 'server-access', name: 'Server access', description: 'Administrator access outside the container.' },
]

function showAccess(current: string, choose = vi.fn(async () => true), confirmModes: string[] = ['server-access']) {
  const props = {
    useAccessModes: (select: (v: readonly AccessMode[] | null) => unknown) => select(MODES),
    useProjection: () => ({ currentValue: current }),
    choose, confirmModes, t,
  } as unknown as AccessChipProps
  render(<AccessChip {...props} />)
  return choose
}

describe('access control', () => {
  it('names DSH\'s built-in modes and keeps the harness\'s own names', () => {
    expect(modeName(MODES[0]!, t)).toBe('Read only')
    expect(modeName(MODES[2]!, t)).toBe('Server access')
  })

  it('switches a plain mode at once', () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(screen.getByRole('button', { name: 'Access: Workspace write' }))
    fireEvent.click(screen.getByRole('radio', { name: /Read only/ }))
    expect(choose).toHaveBeenCalledWith('read-only')
  })

  it('asks before a configured risky mode, and does nothing when cancelled', () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(screen.getByRole('button', { name: 'Access: Workspace write' }))
    fireEvent.click(screen.getByRole('radio', { name: /Server access/ }))
    expect(screen.getByRole('button', { name: 'Turn on Server access' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(choose).not.toHaveBeenCalled()
  })

  it('marks a risky current mode on the pill', () => {
    showAccess('server-access')
    expect(screen.getByRole('button', { name: 'Access: Server access' }).hasAttribute('data-elevated')).toBe(true)
  })

  it('marks the default mode, and no other', () => {
    showAccess('workspace-write')
    expect(screen.getByRole('button', { name: 'Access: Workspace write' }).hasAttribute('data-default')).toBe(true)
    cleanup()
    showAccess('read-only')
    expect(screen.getByRole('button', { name: 'Access: Read only' }).hasAttribute('data-default')).toBe(false)
    cleanup()
    showAccess('server-access')
    expect(screen.getByRole('button', { name: 'Access: Server access' }).hasAttribute('data-default')).toBe(false)
  })
})

describe('model lookup', () => {
  it('finds the chosen model in the catalogue', () => {
    const groups = [{ id: 'anthropic', name: 'Anthropic', models: [{ id: 'm', name: 'Model M' }] }]
    expect(findModel({ groups }, { provider: 'anthropic', model: 'm' })?.model.name).toBe('Model M')
    expect(findModel({ groups }, { provider: 'x', model: 'm' })).toBeUndefined()
    expect(findModel({ groups }, null)).toBeUndefined()
  })
})

describe('the model pill', () => {
  const STATE = {
    status: 'ready', pending: null, current: { provider: 'local', model: 'q', reasoningEffort: 'medium' },
    groups: [{ id: 'local', name: 'Local', models: [{ id: 'q', name: 'Qwen', reasoning: { defaultEffort: 'low', efforts: [{ id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }] } }, { id: 'r', name: 'Other' }] }],
  } as unknown as ModelDirectoryState

  /** The model pill in a composer card beside the band's other controls, as DSH's seats hold them. */
  function showModel(opened: string[], select = vi.fn(async () => true)) {
    const card = document.createElement('div')
    card.setAttribute('data-composer-card', '')
    card.innerHTML = `
      <div data-slot="conversation.input.permission"><button data-vesta-chip="access" aria-label="Access: Workspace write"></button></div>
      <div data-slot="conversation.input.left"><button data-composer-control data-vesta-chip="capabilities" aria-label="Capabilities"></button></div>
      <div data-slot="conversation.input.right"><button data-composer-control data-working-profile aria-label="Working profile: Learning"></button></div>
      <div data-slot="conversation.input.model" id="seat"></div>`
    for (const control of card.querySelectorAll('button')) control.addEventListener('click', () => { opened.push(control.getAttribute('aria-label')!) })
    document.body.append(card)
    const props = {
      useModelDirectory: (pick: (v: ModelDirectoryState) => unknown) => pick(STATE),
      load: vi.fn(), select, t,
    } as unknown as ModelChipProps
    render(<ModelChip {...props} />, { container: card.querySelector<HTMLElement>('#seat')! })
    return card
  }

  it('names the model and its thinking effort', () => {
    const card = showModel([])
    const pill = screen.getByRole('button', { name: 'Model: Qwen, Medium' })
    expect(pill.getAttribute('data-vesta-chip')).toBe('model')
    expect(pill.textContent).toBe('QwenMedium')
    expect(pill.getAttribute('aria-expanded')).toBe('false')
    card.remove()
  })

  it('opens its own control and nothing else: the current model with its thinking, then the models to switch to', () => {
    const card = showModel([])
    fireEvent.click(screen.getByRole('button', { name: 'Model: Qwen, Medium' }))
    expect(screen.getByRole('button', { name: 'Model: Qwen, Medium' }).getAttribute('aria-expanded')).toBe('true')
    const sheet = screen.getByRole('dialog', { name: 'Model' })
    expect(within(sheet).getByRole('region', { name: 'Qwen' }).textContent).toContain('Local')
    const thinking = within(sheet).getByRole('radiogroup', { name: 'Thinking' })
    expect(within(thinking).getByRole('radio', { name: 'Medium' }).getAttribute('aria-checked')).toBe('true')
    // The current model is on top, once; the list holds the others, after the thinking control.
    expect(within(sheet).queryByRole('button', { name: 'Qwen' })).toBeNull()
    const other = within(sheet).getByRole('button', { name: 'Other' })
    expect(thinking.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    card.remove()
  })

  it('shows each thing once: the band\'s other controls are not listed a second time in the sheet', () => {
    const opened: string[] = []
    const card = showModel(opened)
    fireEvent.click(screen.getByRole('button', { name: 'Model: Qwen, Medium' }))
    const sheet = screen.getByRole('dialog', { name: 'Model' })
    expect(sheet.textContent).not.toMatch(/Access|Capabilities|Working profile|This chat/)
    expect(sheet.querySelector('[data-vesta-setup-row]')).toBeNull()
    expect(within(sheet).queryByRole('button', { name: /Back/ })).toBeNull()
    expect(opened).toEqual([])
    card.remove()
  })

  it('picks a model from the sheet and closes it', () => {
    const select = vi.fn(async () => true)
    const card = showModel([], select)
    fireEvent.click(screen.getByRole('button', { name: 'Model: Qwen, Medium' }))
    fireEvent.click(screen.getByRole('button', { name: 'Other' }))
    expect(select).toHaveBeenCalledWith({ provider: 'local', model: 'r' })
    card.remove()
  })
})

describe('arrow keys in the lists of choices', () => {
  const MANY = {
    status: 'ready', pending: null, current: { provider: 'local', model: 'b' },
    groups: [
      { id: 'local', name: 'Local', models: [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }, { id: 'c', name: 'Gamma' }] },
      { id: 'cloud', name: 'Cloud', models: [{ id: 'd', name: 'Delta' }, { id: 'e', name: 'Epsilon' }] },
    ],
  } as unknown as ModelDirectoryState

  it('move the focus through the models across providers without picking; the list is one Tab stop', () => {
    const select = vi.fn(async () => true)
    const props = { useModelDirectory: (pick: (v: ModelDirectoryState) => unknown) => pick(MANY), load: vi.fn(), select, t } as unknown as ModelChipProps
    render(<ModelChip {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Model: Beta' }))
    const sheet = screen.getByRole('dialog', { name: 'Model' })
    const row = (name: string) => within(sheet).getByRole('button', { name })
    // The current model (Beta) is on top, not in the list.
    expect(within(sheet).queryByRole('button', { name: 'Beta' })).toBeNull()
    expect(['Alpha', 'Gamma', 'Delta', 'Epsilon'].map(name => row(name).tabIndex)).toEqual([0, -1, -1, -1])
    row('Alpha').focus()
    fireEvent.keyDown(row('Alpha'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row('Gamma'))
    // From one provider's models to the next.
    fireEvent.keyDown(row('Gamma'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row('Delta'))
    fireEvent.keyDown(row('Delta'), { key: 'End' })
    expect(document.activeElement).toBe(row('Epsilon'))
    // The list does not wrap; Up from its top stays too when nothing is above it (this model has no thinking effort).
    fireEvent.keyDown(row('Epsilon'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row('Epsilon'))
    fireEvent.keyDown(row('Epsilon'), { key: 'Home' })
    expect(document.activeElement).toBe(row('Alpha'))
    fireEvent.keyDown(row('Alpha'), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(row('Alpha'))
    // Typing jumps to the next model that starts with the letter.
    fireEvent.keyDown(row('Alpha'), { key: 'g' })
    expect(document.activeElement).toBe(row('Gamma'))
    // Focus does not pick: only a tap or Enter (a button's click) switches the model.
    expect(select).not.toHaveBeenCalled()
    fireEvent.click(row('Gamma'))
    expect(select).toHaveBeenCalledWith({ provider: 'local', model: 'c' })
  })

  it('move the focus through the access modes without switching', () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(screen.getByRole('button', { name: 'Access: Workspace write' }))
    const radios = screen.getAllByRole('radio')
    expect(radios.map(radio => radio.tabIndex)).toEqual([-1, 0, -1])
    radios[1]!.focus()
    fireEvent.keyDown(radios[1]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(radios[2])
    fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(radios[0])
    expect(choose).not.toHaveBeenCalled()
  })
})
