// @vitest-environment jsdom
/** The composer's access control names modes readably and asks before risky ones. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccessChip, findModel, modeName, type AccessChipProps } from '../src/client/composer/Chips.tsx'
import { en } from '../src/client/composer/locales.ts'
import type { AccessMode } from '../src/client/dsh.ts'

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
    expect(screen.getByRole('button', { name: 'Turn on' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(choose).not.toHaveBeenCalled()
  })

  it('marks a risky current mode on the pill', () => {
    showAccess('server-access')
    expect(screen.getByRole('button', { name: 'Access: Server access' }).hasAttribute('data-elevated')).toBe(true)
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
