/**
 * The Vesta turn header's wording (Hearth's thought-for summary): a finished turn folds to one line, "Worked for 42 s ·
 * 5 steps", from the turn's recorded start and end and the counts DSH keeps per turn.
 */

/** How a finished turn ended. */
export type TurnOutcome = 'done' | 'failed' | 'stopped'

/** What the header needs from a finished turn. */
export interface TurnFacts {
  /** DSH's end reason kind (`aborted`, `interrupted`, `error`, or another completion). */
  reason: string | undefined
  startTime: number | undefined
  endTime: number | undefined
  toolCalls: number
  subagents: number
  /** Replies she wrote along the way, before the final answer (DSH's `messageCount`; absent on older harnesses). */
  messages?: number | undefined
}

/**
 * Classify the outcome.
 * @param reason - the turn's end reason kind.
 * @returns the outcome shown by the dot and the line.
 */
export function outcomeOf(reason: string | undefined): TurnOutcome {
  if (reason === 'error') return 'failed'
  if (reason === 'aborted' || reason === 'interrupted') return 'stopped'
  return 'done'
}

/**
 * Format a duration the way the line reads it: `11 s`, `2 min 5 s`, `1 h 3 min` (a minute or an hour on the dot drops
 * its smaller unit).
 * @param ms - elapsed milliseconds.
 * @returns compact text, never zero.
 */
export function formatDuration(ms: number): string {
  const total = Math.max(1, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor(total / 60) % 60
  const s = total % 60
  if (h > 0) return m === 0 ? `${h} h` : `${h} h ${m} min`
  if (m > 0) return s === 0 ? `${m} min` : `${m} min ${s} s`
  return `${s} s`
}

/**
 * The turn's steps: every tool call, helper and in-between reply on its timeline.
 * @param facts - facts of a finished turn.
 * @returns the count.
 */
export function stepCount(facts: TurnFacts): number {
  return facts.toolCalls + facts.subagents + (facts.messages ?? 0)
}

/** Locale key of the header's line. */
export type SummaryKey = 'summary.worked' | 'summary.workedStep' | 'summary.workedUntimed' | 'summary.workedStepUntimed'
  | 'summary.thought' | 'summary.thoughtUntimed' | 'summary.failed' | 'summary.stopped'

/** Header content: outcome, the line as a locale key with its values. */
export interface TurnHeaderText {
  outcome: TurnOutcome
  key: SummaryKey
  params: { time: string; steps: number }
  /** Duration, when the turn ran to its end. */
  duration: string | undefined
}

/**
 * Choose the header's line.
 * @param facts - facts of a finished turn.
 * @returns outcome, line key with its values, and duration.
 */
export function turnHeaderText(facts: TurnFacts): TurnHeaderText {
  const outcome = outcomeOf(facts.reason)
  const duration = outcome === 'done' && facts.startTime !== undefined && facts.endTime !== undefined
    ? formatDuration(facts.endTime - facts.startTime)
    : undefined
  const steps = stepCount(facts)
  const params = { time: duration ?? '', steps }
  if (outcome === 'failed') return { outcome, key: 'summary.failed', params, duration }
  if (outcome === 'stopped') return { outcome, key: 'summary.stopped', params, duration }
  const key: SummaryKey = steps === 0
    ? (duration === undefined ? 'summary.thoughtUntimed' : 'summary.thought')
    : steps === 1
      ? (duration === undefined ? 'summary.workedStepUntimed' : 'summary.workedStep')
      : (duration === undefined ? 'summary.workedUntimed' : 'summary.worked')
  return { outcome, key, params, duration }
}

/** How long after its end a turn still counts as just finished: its header enters and its dot cools from amber. */
export const FRESH_MS = 4000

/**
 * Whether a turn ended a moment ago (so it is settling now), not one loaded from history.
 * @param endTime - the turn's end, in epoch milliseconds.
 * @param now - now, in epoch milliseconds.
 * @returns true within {@link FRESH_MS} of the end.
 */
export function justEnded(endTime: number | undefined, now: number): boolean {
  return endTime !== undefined && now - endTime >= -FRESH_MS && now - endTime < FRESH_MS
}
