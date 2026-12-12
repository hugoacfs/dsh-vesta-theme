/** The Vesta turn header's wording follows the turn's end reason and its counts. */
import { describe, expect, it } from 'vitest'
import { formatDuration, outcomeOf, turnHeaderText } from '../src/client/conversation/turn-summary.ts'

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
  it('shows seconds, minutes with padded seconds, hours with padded minutes', () => {
    expect(formatDuration(11_400)).toBe('11s')
    expect(formatDuration(125_000)).toBe('2m 05s')
    expect(formatDuration(3_780_000)).toBe('1h 03m')
  })

  it('never shows zero', () => {
    expect(formatDuration(0)).toBe('1s')
    expect(formatDuration(-50)).toBe('1s')
  })
})

describe('header line', () => {
  it('names the work done', () => {
    expect(turnHeaderText(base).key).toBe('summary.thought')
    expect(turnHeaderText({ ...base, toolCalls: 1 }).key).toBe('summary.tool')
    expect(turnHeaderText({ ...base, toolCalls: 3 }).key).toBe('summary.tools')
    expect(turnHeaderText({ ...base, subagents: 1 }).key).toBe('summary.helper')
    expect(turnHeaderText({ ...base, subagents: 2 }).key).toBe('summary.helpers')
    expect(turnHeaderText({ ...base, toolCalls: 2, subagents: 1 }).key).toBe('summary.toolsHelpers')
  })

  it('passes the counts and the duration of a finished turn', () => {
    expect(turnHeaderText({ ...base, toolCalls: 3, subagents: 1 })).toMatchObject({
      outcome: 'done', params: { tools: 3, helpers: 1 }, duration: '11s',
    })
  })

  it('leaves the duration out when a time is missing', () => {
    expect(turnHeaderText({ ...base, endTime: undefined }).duration).toBeUndefined()
  })

  it('says stopped or failed without a duration, whatever ran before', () => {
    expect(turnHeaderText({ ...base, reason: 'error', toolCalls: 4 })).toMatchObject({ outcome: 'failed', key: 'summary.failed', duration: undefined })
    expect(turnHeaderText({ ...base, reason: 'aborted', toolCalls: 4 })).toMatchObject({ outcome: 'stopped', key: 'summary.stopped', duration: undefined })
  })
})
