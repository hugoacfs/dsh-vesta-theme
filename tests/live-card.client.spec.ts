// @vitest-environment jsdom
/**
 * The live card: while a turn runs, the working step card is marked (for its light) and carries a live row with what
 * she is doing, the time in plain words and the speed while text streams; both go when the turn ends.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LIVE_ATTRIBUTE, ROW_ATTRIBUTE, SETTLE_MS, SETTLING_ATTRIBUTE, SpeedMeter, TICK_MS, applyLiveCard, paintRow, plainTime, readLive, runSeconds, stepWords, toolWords } from '../src/client/conversation/live-card.ts'

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers() })

describe('the live row\'s words', () => {
  it('read DSH\'s elapsed time and say it plainly', () => {
    expect(runSeconds('Deep diving for 1m 5s ···')).toBe(65)
    expect(runSeconds('Deep diving for 12s')).toBe(12)
    expect(runSeconds('Deep diving')).toBeUndefined()
    expect([4, 24, 60, 80, 299, 360, 3900].map(plainTime)).toEqual(['a few seconds', '24 seconds', '1 min', '1 min 20 s', '4 min 59 s', 'about 6 min', 'about 1 h 5 min'])
  })

  it('name the live step without DSH\'s labels: her thinking, or a tool and its target', () => {
    const think = document.createElement('div')
    think.setAttribute('data-chat-flow-kind', 'assistant-step')
    think.textContent = 'RunningThinkI am reading the chart values'
    expect(stepWords(think)).toBe('I am reading the chart values')
    const tool = document.createElement('div')
    tool.setAttribute('data-chat-flow-kind', 'tool-call')
    tool.textContent = 'Tool callmcp__wikipedia__wikipedia-read · 50e94998-c1ec-b5e7-ec34-499f1d907c30/Climate_of_Lisbon'
    expect(stepWords(tool)).toBe('wikipedia read · Climate of Lisbon')
    expect(toolWords('load_tools')).toBe('load tools')
  })

  it('estimate the speed only while the text grows', () => {
    const meter = new SpeedMeter()
    meter.push(0, 0)
    meter.push(400, 1000)
    expect(meter.rate(1000)).toBe(100)
    // Quiet for a while: a tool is working.
    expect(meter.rate(3000)).toBeNull()
  })
})

/** A running turn as DSH draws it: the step card, maybe a streaming reply, then the running line. */
function turn(reply?: string): { card: HTMLElement; running: HTMLElement } {
  document.body.innerHTML = `
    <div data-chat-flow-kind="user"></div>
    <div data-step-process="true" id="card"><div data-step-process-body><div data-step-process-content>
      <div data-chat-flow-kind="tool-call">Tool callmcp__wikipedia__wikipedia-search · Climate of Lisbon</div>
    </div></div></div>
    ${reply === undefined ? '' : `<div data-chat-flow-kind="assistant-step" id="reply">${reply}</div>`}
    <div data-chat-running="" id="running">Deep divingDeep diving for 1m 20s ···</div>`
  return { card: document.getElementById('card')!, running: document.getElementById('running')! }
}

describe('the live card', () => {
  it('says the live step, or that she is writing the reply and how far', () => {
    const tool = turn()
    expect(readLive(tool.card, tool.running, new SpeedMeter(), 0)).toMatchObject({ words: 'wikipedia search · Climate of Lisbon', time: 'for 1 min 20 s', speed: null })
    const writing = turn('Here is a relaxed four day plan')
    expect(readLive(writing.card, writing.running, new SpeedMeter(), 0).words).toBe('Writing the reply · 7 words')
  })

  it('draws its row once, at the end of the card, and updates it in place', () => {
    const { card } = turn()
    const row = paintRow(card, { words: 'one', time: 'for 1 min', speed: '~40 tok/s' })
    paintRow(card, { words: 'two', time: 'for 2 min', speed: null })
    expect(card.querySelectorAll(`[${ROW_ATTRIBUTE}]`)).toHaveLength(1)
    expect(card.lastElementChild).toBe(row)
    expect(row.textContent).toContain('two')
    expect(row.querySelector('[data-live-speed]')!.hasAttribute('data-on')).toBe(false)
  })

  it('marks the working card while the turn runs, and settles it (light out, row folded) before clearing it when the turn ends', () => {
    vi.useFakeTimers()
    const { card, running } = turn()
    const effects: (() => void)[] = []
    applyLiveCard({ effect: (start: () => () => void) => { effects.push(start()) } } as never)
    vi.advanceTimersByTime(TICK_MS)
    expect(card.hasAttribute(LIVE_ATTRIBUTE)).toBe(true)
    expect(card.querySelector(`[${ROW_ATTRIBUTE}]`)).not.toBeNull()
    running.remove()
    vi.advanceTimersByTime(TICK_MS)
    // Settling: the marks and the row stay while the stylesheet fades the light and folds the row.
    expect(card.hasAttribute(SETTLING_ATTRIBUTE)).toBe(true)
    expect(card.querySelector(`[${ROW_ATTRIBUTE}]`)).not.toBeNull()
    vi.advanceTimersByTime(SETTLE_MS)
    expect(card.hasAttribute(LIVE_ATTRIBUTE)).toBe(false)
    expect(card.hasAttribute(SETTLING_ATTRIBUTE)).toBe(false)
    expect(card.querySelector(`[${ROW_ATTRIBUTE}]`)).toBeNull()
    for (const stop of effects) stop()
  })

  it('sees the end of a turn at once (a watch on the page), not at the next refresh', async () => {
    const { card, running } = turn()
    const effects: (() => void)[] = []
    applyLiveCard({ effect: (start: () => () => void) => { effects.push(start()) } } as never)
    // The start is seen without waiting for the timer too.
    card.append(document.createElement('span'))
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(card.hasAttribute(LIVE_ATTRIBUTE)).toBe(true)
    running.remove()
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(card.hasAttribute(SETTLING_ATTRIBUTE)).toBe(true)
    for (const stop of effects) stop()
  })
})
