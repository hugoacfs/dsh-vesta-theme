// @vitest-environment jsdom
/** The Vesta turn header shows a finished turn's outcome and folds its steps. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FOLD_AFTER_MS, TurnHeader, failedSteps, isContextCard, resetAutoFold, type TurnHeaderProps } from '../src/client/conversation/TurnHeader.tsx'
import { en } from '../src/client/conversation/locales.ts'

afterEach(() => { cleanup(); document.body.replaceChildren(); resetAutoFold(); vi.useRealTimers() })

const t = ((key: keyof typeof en, params?: Record<string, number>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''))) as TurnHeaderProps['t']

interface Setup {
  status?: 'closed' | 'open'
  reason?: string
  toolCalls?: number
  foldable?: boolean
  open?: boolean
  hasContent?: boolean
  messages?: number
}

function element(setOpen: () => void, { status = 'closed', reason = 'completed', toolCalls = 3, foldable = true, open = false, hasContent = true, messages }: Setup) {
  const node = {
    location: {
      kind: 'turn',
      turn: { status, start: { time: 1_000 }, end: status === 'open' ? undefined : { time: 12_000, data: { reason: { kind: reason } } } },
    },
    data: { turn: 2, toolCallCount: toolCalls, subagentCount: 0, messageCount: messages },
  } as TurnHeaderProps['node']
  const turnProcess = { foldable, open, hasContent, setOpen } as TurnHeaderProps['turnProcess']
  return <TurnHeader {...({ node, turnProcess, t } as TurnHeaderProps)} />
}

function setup(options: Setup = {}) {
  const setOpen = vi.fn()
  const rendered = render(element(setOpen, options))
  const view = Object.assign(rendered, { rerenderWith: (next: Setup) => element(setOpen, { ...options, ...next }) })
  return { setOpen, view }
}

describe('turn header', () => {
  it('shows nothing while the turn runs', () => {
    const { view } = setup({ status: 'open' })
    expect(view.container.textContent).toBe('')
  })

  it('folds a finished turn to one line: how long she worked and over how many steps', () => {
    setup()
    const button = screen.getByRole('button')
    expect(button.textContent).toBe('Worked for 11 s · 3 steps')
    expect(button.getAttribute('data-outcome')).toBe('done')
    expect(screen.getByRole('status').textContent).toBe('Done')
  })

  it('counts the replies written along the way as steps', () => {
    setup({ messages: 2 })
    expect(screen.getByRole('button').textContent).toBe('Worked for 11 s · 5 steps')
  })

  it('settles a turn it saw running (the line enters, the tick cools), but draws a turn from history settled', () => {
    const { view } = setup({ status: 'open' })
    view.rerender(view.rerenderWith({ status: 'closed' }))
    expect(screen.getByRole('button').hasAttribute('data-fresh')).toBe(true)
    cleanup()
    setup()
    expect(screen.getByRole('button').hasAttribute('data-fresh')).toBe(false)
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

  it('does not draw a turn with nothing under its line as open (no card edge with nothing below)', () => {
    setup({ foldable: false, hasContent: false })
    const button = screen.getByRole('button')
    expect(button.hasAttribute('data-open')).toBe(false)
    expect(button.hasAttribute('aria-expanded')).toBe(false)
  })

  it('folds the latest finished turn from history at once (DSH leaves it open), once per page', () => {
    const { setOpen } = setup({ open: true })
    expect(setOpen).toHaveBeenCalledWith(false)
    cleanup()
    const again = setup({ open: true })
    expect(again.setOpen).not.toHaveBeenCalled()
  })

  it('folds a turn that just ended once its embers have cooled, and not after he has chosen', () => {
    vi.useFakeTimers()
    const { view, setOpen } = setup({ status: 'open', open: true })
    view.rerender(view.rerenderWith({ status: 'closed' }))
    expect(setOpen).not.toHaveBeenCalled()
    vi.advanceTimersByTime(FOLD_AFTER_MS)
    expect(setOpen).toHaveBeenCalledWith(false)
    cleanup()
    resetAutoFold()
    const second = setup({ status: 'open', open: true })
    second.view.rerender(second.view.rerenderWith({ status: 'closed' }))
    fireEvent.click(screen.getByRole('button'))
    second.setOpen.mockClear()
    vi.advanceTimersByTime(FOLD_AFTER_MS)
    expect(second.setOpen).not.toHaveBeenCalled()
  })

  it('never folds a stopped or failed turn on its own', () => {
    const { setOpen } = setup({ reason: 'error', open: true })
    expect(setOpen).not.toHaveBeenCalled()
  })

  it('folds a card of context injections that DSH leaves open, one tap to open it', () => {
    const flow = document.createElement('div')
    flow.innerHTML = `<div data-chat-flow-kind="turn-process" id="row"></div><div data-step-process="true"><div data-step-process-content><div data-chat-flow-kind="context"></div><div data-chat-flow-kind="context"></div></div></div>`
    document.body.append(flow)
    const setOpen = vi.fn()
    render(element(setOpen, { foldable: false, hasContent: true }), { container: document.getElementById('row')! })
    const button = screen.getByRole('button')
    expect([button.getAttribute('data-vesta-fold'), button.getAttribute('aria-expanded'), (button as HTMLButtonElement).disabled]).toEqual(['closed', 'false', false])
    expect(button.hasAttribute('data-open')).toBe(false)
    fireEvent.click(button)
    expect([button.getAttribute('data-vesta-fold'), button.getAttribute('aria-expanded')]).toEqual(['open', 'true'])
    expect(button.hasAttribute('data-open')).toBe(true)
    expect(setOpen).not.toHaveBeenCalled()
  })

  it('recognises only a card holding nothing but context injections', () => {
    const card = (kinds: string[]) => {
      const div = document.createElement('div')
      div.setAttribute('data-step-process', 'true')
      div.innerHTML = `<div data-step-process-content>${kinds.map(k => `<div data-chat-flow-kind="${k}"></div>`).join('')}</div>`
      return div
    }
    expect(isContextCard(card(['context', 'context']))).toBe(true)
    expect(isContextCard(card(['context', 'tool-call']))).toBe(false)
    expect(isContextCard(card([]))).toBe(false)
    expect(isContextCard(null)).toBe(false)
  })

  it('keeps a failed step visible on the folded line of a turn that finished', () => {
    const flow = document.createElement('div')
    flow.innerHTML = `<div data-chat-flow-kind="turn-process" id="row"></div><div data-step-process="true" data-chat-turn="2" hidden><div data-step-process-content>
      <div data-chat-flow-kind="tool-call" data-state="error"><div data-state="error"></div></div><div data-chat-flow-kind="tool-call" data-state="ok"></div></div></div>
      <div data-step-process="true" data-chat-turn="3"><div data-step-process-content><div data-chat-flow-kind="tool-call" data-state="error"></div></div></div>`
    document.body.append(flow)
    expect(failedSteps(document.getElementById('row'), 2)).toBe(1)
    render(element(vi.fn(), {}), { container: document.getElementById('row')! })
    expect(screen.getByRole('button').textContent).toBe('Worked for 11 s · 3 steps · 1 failed')
  })
})
