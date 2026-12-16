/** The Vesta turn header's wording follows the turn's end reason and its counts. */
import { describe, expect, it } from 'vitest'
import { FRESH_MS, formatDuration, justEnded, outcomeOf, stepCount, turnHeaderText } from '../src/client/conversation/turn-summary.ts'
import { en } from '../src/client/conversation/locales.ts'

const base = { reason: 'completed', startTime: 0, endTime: 11_000, toolCalls: 0, subagents: 0 }

describe('outcome', () => {
  it('reads errors as failed, aborts and interrupts as stopped, anything else as done', () => {
    expect(outcomeOf('error')).toBe('failed')
    expect(outcomeOf('aborted')).toBe('stopped')
    expect(outcomeOf('interrupted')).toBe('stopped')
    expect(outcomeOf('completed')).toBe('done')
    expect(outcomeOf(undefined)).toBe('done')
  })
})

describe('duration', () => {
  it('reads plainly: seconds, minutes and seconds, hours and minutes', () => {
    expect(formatDuration(11_400)).toBe('11 s')
    expect(formatDuration(125_000)).toBe('2 min 5 s')
    expect(formatDuration(120_000)).toBe('2 min')
    expect(formatDuration(3_780_000)).toBe('1 h 3 min')
    expect(formatDuration(3_600_000)).toBe('1 h')
  })

  it('never shows zero', () => {
    expect(formatDuration(0)).toBe('1 s')
    expect(formatDuration(-50)).toBe('1 s')
  })
})

describe('header line (the thought-for summary)', () => {
  it('counts every tool call, helper and in-between reply as a step', () => {
    expect(stepCount({ ...base, toolCalls: 3, subagents: 1, messages: 1 })).toBe(5)
    expect(stepCount({ ...base, toolCalls: 2 })).toBe(2)
  })

  it('says how long she worked and over how many steps, or that she only thought', () => {
    expect(turnHeaderText({ ...base, toolCalls: 4, messages: 1 })).toMatchObject({ outcome: 'done', key: 'summary.worked', params: { time: '11 s', steps: 5 } })
    expect(turnHeaderText({ ...base, subagents: 1 }).key).toBe('summary.workedStep')
    expect(turnHeaderText(base)).toMatchObject({ key: 'summary.thought', params: { time: '11 s' } })
    expect(en['summary.worked'].replace('{time}', '42 s').replace('{steps}', '5')).toBe('Worked for 42 s · 5 steps')
  })

  it('leaves the time out when one is missing', () => {
    expect(turnHeaderText({ ...base, endTime: undefined, toolCalls: 3 })).toMatchObject({ key: 'summary.workedUntimed', duration: undefined })
    expect(turnHeaderText({ ...base, endTime: undefined, toolCalls: 1 }).key).toBe('summary.workedStepUntimed')
    expect(turnHeaderText({ ...base, endTime: undefined }).key).toBe('summary.thoughtUntimed')
  })

  it('says stopped or failed without a duration, whatever ran before', () => {
    expect(turnHeaderText({ ...base, reason: 'error', toolCalls: 4 })).toMatchObject({ outcome: 'failed', key: 'summary.failed', duration: undefined })
    expect(turnHeaderText({ ...base, reason: 'aborted', toolCalls: 4 })).toMatchObject({ outcome: 'stopped', key: 'summary.stopped', duration: undefined })
  })

  it('has copy for every line it can choose', () => {
    for (const key of ['summary.worked', 'summary.workedStep', 'summary.workedUntimed', 'summary.workedStepUntimed', 'summary.thought', 'summary.thoughtUntimed', 'summary.failed', 'summary.stopped'] as const) {
      expect(en[key]).toBeTruthy()
    }
  })
})

describe('a turn that has just ended', () => {
  it('settles (enters and cools) only within a moment of its end, never when loaded from history', () => {
    expect(justEnded(10_000, 11_000)).toBe(true)
    expect(justEnded(10_000, 10_000 + FRESH_MS)).toBe(false)
    expect(justEnded(undefined, 11_000)).toBe(false)
  })
})
