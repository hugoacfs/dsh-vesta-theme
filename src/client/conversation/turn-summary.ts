/**
 * The Vesta turn header's wording: outcome, plain-English work summary and
 * duration, from the turn's recorded end and the counts DSH keeps per turn.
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
}

/**
 * Classify the outcome.
 * @param reason - the turn's end reason kind.
 * @returns the outcome shown by colour and icon.
 */
export function outcomeOf(reason: string | undefined): TurnOutcome {
  if (reason === 'error') return 'failed'
  if (reason === 'aborted' || reason === 'interrupted') return 'stopped'
  return 'done'
}

/**
 * Format a duration the way the header shows it: `11s`, `2m 05s`, `1h 03m`.
 * @param ms - elapsed milliseconds.
 * @returns compact text.
 */
export function formatDuration(ms: number): string {
  const total = Math.max(1, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor(total / 60) % 60
  const s = total % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`
  return `${s}s`
}

/** Locale key of the header's main line. */
export type SummaryKey = 'summary.thought' | 'summary.tool' | 'summary.tools' | 'summary.helper' | 'summary.helpers'
  | 'summary.toolsHelpers' | 'summary.failed' | 'summary.stopped'

/** Header content: outcome, the main line as a locale key with its counts, and the duration. */
export interface TurnHeaderText {
  outcome: TurnOutcome
  key: SummaryKey
  params: { tools: number; helpers: number }
  /** Duration, when the turn ran normally. */
  duration: string | undefined
}

/**
 * Choose the header's content.
 * @param facts - facts of a finished turn.
 * @returns outcome, line key with counts, and duration.
 */
export function turnHeaderText(facts: TurnFacts): TurnHeaderText {
  const outcome = outcomeOf(facts.reason)
  const params = { tools: facts.toolCalls, helpers: facts.subagents }
  const duration = outcome === 'done' && facts.startTime !== undefined && facts.endTime !== undefined
    ? formatDuration(facts.endTime - facts.startTime)
    : undefined
  if (outcome === 'failed') return { outcome, key: 'summary.failed', params, duration }
  if (outcome === 'stopped') return { outcome, key: 'summary.stopped', params, duration }
  const key: SummaryKey = facts.toolCalls > 0 && facts.subagents > 0 ? 'summary.toolsHelpers'
    : facts.toolCalls === 1 ? 'summary.tool'
      : facts.toolCalls > 1 ? 'summary.tools'
        : facts.subagents === 1 ? 'summary.helper'
          : facts.subagents > 1 ? 'summary.helpers'
            : 'summary.thought'
  return { outcome, key, params, duration }
}
