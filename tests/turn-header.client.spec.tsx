// @vitest-environment jsdom
/** The Vesta turn header shows a finished turn's outcome and folds its steps. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TurnHeader, type TurnHeaderProps } from '../src/client/conversation/TurnHeader.tsx'
import { en } from '../src/client/conversation/locales.ts'

afterEach(cleanup)

const t = ((key: keyof typeof en, params?: Record<string, number>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''))) as TurnHeaderProps['t']

interface Setup {
  status?: 'closed' | 'open'
  reason?: string
  toolCalls?: number
  foldable?: boolean
  open?: boolean
  hasContent?: boolean
}

function setup({ status = 'closed', reason = 'completed', toolCalls = 3, foldable = true, open = false, hasContent = true }: Setup = {}) {
  const setOpen = vi.fn()
  const node = {
    location: {
      kind: 'turn',
      turn: { status, start: { time: 1_000 }, end: { time: 12_000, data: { reason: { kind: reason } } } },
    },
    data: { turn: 2, toolCallCount: toolCalls, subagentCount: 0 },
  } as TurnHeaderProps['node']
  const turnProcess = { foldable, open, hasContent, setOpen } as TurnHeaderProps['turnProcess']
  const view = render(<TurnHeader {...({ node, turnProcess, t } as TurnHeaderProps)} />)
  return { setOpen, view }
}

describe('turn header', () => {
  it('shows nothing while the turn runs', () => {
    const { view } = setup({ status: 'open' })
    expect(view.container.textContent).toBe('')
  })

  it('summarises a finished turn with its time', () => {
    setup()
    const button = screen.getByRole('button')
    expect(button.textContent).toContain('Used 3 tools')
    expect(button.textContent).toContain('11s')
    expect(button.getAttribute('data-outcome')).toBe('done')
    expect(screen.getByRole('status').textContent).toBe('Done')
  })

  it('opens and folds the steps on a tap', () => {
    const { setOpen } = setup({ open: false })
    const button = screen.getByRole('button')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)
    expect(setOpen).toHaveBeenCalledWith(true)
  })

  it('keeps a failed turn open and says so', () => {
    setup({ reason: 'error', open: false })
    const button = screen.getByRole('button')
    expect(button.textContent).toContain('Stopped by an error')
    expect(button.getAttribute('data-outcome')).toBe('failed')
    expect((button as HTMLButtonElement).disabled).toBe(true)
  })

  it('keeps a stopped turn open', () => {
    setup({ reason: 'aborted' })
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('button').getAttribute('data-outcome')).toBe('stopped')
  })

  it('shows an unfoldable turn as open', () => {
    setup({ foldable: false })
    expect(screen.getByRole('button').hasAttribute('data-open')).toBe(true)
  })
})
