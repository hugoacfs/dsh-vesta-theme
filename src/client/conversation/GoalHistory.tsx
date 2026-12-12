import type { CommandHistoryRowProps, Translate } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import type { VestaConversationKey } from './locales.ts'
import css from './CommandHistory.module.css'

const HELP = /(?:^|\r?\n)(?:Usage|Commands): ([^\r\n]+)$/
const GOAL_HEADING = /^Goal(?: created| updated| paused| resumed)?$/
const STATUS = 'Status: '

type GoalHistoryProps = CommandHistoryRowProps & { t: Translate<VestaConversationKey> }

/** Render command help and long objectives in a disclosure beneath the goal status. */
export function GoalHistory({ node: { outcome }, t }: GoalHistoryProps) {
  const text = outcome === null ? t('goal.working') : (outcome.text ?? '').trimEnd()
  const help = HELP.exec(text)
  const body = help === null ? text : text.slice(0, help.index).trimEnd()
  const [first = '', ...remaining] = body.split(/\r?\n/)
  const status = remaining[0]
  const structured = GOAL_HEADING.test(first) && status?.startsWith(STATUS) === true
  const title = structured ? first : t('goal.title')
  const value = structured ? status.slice(STATUS.length) : first === 'No goal is currently set.' ? t('goal.empty') : first
  const showValue = value !== '' && title.toLowerCase() !== 'goal ' + value.toLowerCase()
  const details = (structured ? remaining.slice(1) : remaining).join('\n')
  const expandable = help !== null || details !== ''
  const face = (
    <>
      <span className={css.smallTile}><Icon name="target" size={14} /></span>
      <span className={css.summaryText}>
        <strong>{title}</strong>
        {showValue ? <> <span className={css.goalValue}>{value}</span></> : null}
      </span>
      {expandable ? <Icon className={css.chevron} name="caret-down" size={14} /> : null}
    </>
  )
  const failed = outcome?.kind === 'error' || undefined
  if (!expandable) {
    return <div className={css.goalRow} role="note" data-vesta-goal-history="" data-failed={failed}>{face}</div>
  }
  return (
    <details className={css.goal} data-vesta-goal-history="">
      <summary className={css.goalRow} data-failed={failed}>{face}</summary>
      <div className={css.goalBody}>
        {details === '' ? null : <p>{details}</p>}
        {help === null ? null : <code>{help[1]}</code>}
      </div>
    </details>
  )
}
