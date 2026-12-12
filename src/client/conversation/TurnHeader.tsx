/**
 * The Vesta turn header: the top of a finished turn's step timeline.
 * A coloured state dot (green done, red failed, grey stopped), a plain-English
 * summary and the time; a tap folds or opens the turn's steps. It stands in
 * for DSH's `turn-process` row (same key, lower priority).
 */
import { memo } from 'react'
import type { Translate, TurnProcessRowProps } from '../dsh.ts'
import type { VestaConversationKey } from './locales.ts'
import { Icon, StateDot } from '../kit/index.ts'
import { turnHeaderText } from './turn-summary.ts'
import css from './TurnHeader.module.css'

/** Full props of the turn header. */
export type TurnHeaderProps = TurnProcessRowProps & { t: Translate<VestaConversationKey> }

/**
 * Render the header of a finished turn; live turns show DSH's live line instead.
 * @param props - row props.
 * @returns the header, or null while the turn runs.
 */
export const TurnHeader = memo(function TurnHeader({ node, turnProcess, t }: TurnHeaderProps) {
  if (turnProcess === undefined) throw new Error('turn-process node requires Turn process owner state')
  const turn = 'turn' in node.location ? node.location.turn : undefined
  if (turn?.status !== 'closed') return null
  const reason = turn.end?.data.reason.kind
  const text = turnHeaderText({
    reason,
    startTime: turn.start?.time,
    endTime: turn.end?.time,
    toolCalls: node.data.toolCallCount,
    subagents: node.data.subagentCount,
  })
  // Live, stopped and failed turns stay open (as DSH's own header keeps them).
  const alwaysOpen = reason === 'aborted' || reason === 'interrupted' || reason === 'error'
  const open = !turnProcess.foldable || turnProcess.open
  const canCollapse = turnProcess.foldable && turnProcess.hasContent && !alwaysOpen
  const tone = text.outcome === 'done' ? 'done' : text.outcome === 'failed' ? 'error' : 'neutral'
  const icon = text.outcome === 'done' ? 'check' : text.outcome === 'failed' ? 'x' : 'stop'
  return (
    <>
      <span className={css.hidden} role="status" aria-live="polite" aria-atomic="true">{t(`turn.${text.outcome}`)}</span>
      <button
        type="button"
        className={css.header}
        data-outcome={text.outcome}
        data-open={open || undefined}
        data-turn-process={node.data.turn}
        disabled={!canCollapse}
        aria-expanded={turnProcess.hasContent ? open : undefined}
        onClick={(event) => {
          event.currentTarget.focus()
          turnProcess.setOpen(!open)
        }}
      >
        <StateDot tone={tone} icon={icon} weight="bold" />
        <span className={css.title}>{t(text.key, text.params)}</span>
        {text.duration !== undefined ? <span className={css.duration}>{text.duration}</span> : null}
        {canCollapse ? <Icon name="caret-down" className={css.chevron} /> : null}
      </button>
    </>
  )
})
