import type { CommandHistoryRowProps, Translate } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import type { VestaConversationKey } from './locales.ts'
import css from './CommandHistory.module.css'

type State = 'on' | 'off' | 'locked'

interface Capability {
  id: string
  label: string
  inherited: boolean
  pending: 'on' | 'off' | undefined
}

const STATES = ['on', 'off', 'locked'] as const
const LISTING_ROW = /^- (.+) \(([^()]+)\): (on|off|always on|off in the conversation that started this one)(?: \((on|off) from your next message\))?$/
const SWITCHED = /^(.+) switched (on|off)\.(?: (Applies from your next message\.))?$/

/** Both new and saved command results use the Capabilities plugin's English text format. */
function parseListing(text: string): Record<State, Capability[]> | null {
  const [heading, ...lines] = text.trimEnd().split(/\r?\n/)
  if (heading !== 'Capabilities in this conversation:' || lines.length === 0) return null
  const groups: Record<State, Capability[]> = { on: [], off: [], locked: [] }
  for (const line of lines) {
    const match = LISTING_ROW.exec(line)
    if (match === null) return null
    const [, label, id, status, pending] = match
    const inherited = status === 'off in the conversation that started this one'
    const state = status === 'on' ? 'on' : status === 'always on' ? 'locked' : 'off'
    groups[state].push({ id: id!, label: label!, inherited, pending: pending === 'on' || pending === 'off' ? pending : undefined })
  }
  return groups
}

/** Props of Vesta's Capabilities command view. */
export type CapabilitiesHistoryProps = CommandHistoryRowProps & { t: Translate<VestaConversationKey> }

/** Show a read-only snapshot or a switch notice at the original command's place in the chat. */
export function CapabilitiesHistory({ node: { outcome }, t }: CapabilitiesHistoryProps) {
  const text = outcome === null ? t('capabilities.working') : outcome.text ?? ''
  const groups = outcome?.kind === 'success' ? parseListing(text) : null
  if (groups !== null) {
    const shown = STATES.filter(state => groups[state].length !== 0)
    const totals = shown.map(state => t(`capabilities.count.${state}`, { count: groups[state].length }))
    return (
      <details className={css.card} data-vesta-capabilities-snapshot="">
        <summary className={css.summary}>
          <span className={css.tile}><Icon name="squares-four" size={16} /></span>
          <span className={css.summaryText}>
            <strong>{t('capabilities.title')}</strong>
            <span className={css.totals}>
              <span className={css.dot} aria-hidden="true" data-state={shown[0]} />{totals.join(' · ')}
            </span>
          </span>
          <Icon name="caret-down" size={16} className={css.chevron} />
        </summary>
        <div className={css.body}>
          {shown.map(state => (
            <div key={state} className={css.group} data-state={state}>
              {state === 'locked' ? null : <strong className={css.detail}>{t(`capabilities.state.${state}`)}</strong>}
              <ul className={css.entries}>
                {groups[state].map(({ id, label, inherited, pending }) => (
                  <li key={id}>
                    {state === 'locked' ? <Icon name="shield" size={14} /> : null}
                    <span>
                      {label}
                      {inherited ? <span className={css.detail}>{t('capabilities.inherited')}</span> : null}
                      {pending === undefined ? null : <span className={css.detail}>{t(`capabilities.next.${pending}`)}</span>}
                      <code className={css.commandId}>{id}</code>
                    </span>
                    {state === 'locked' ? <span className={css.detail}>{t('capabilities.state.locked')}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <label className={css.ids}><input type="checkbox" />{t('capabilities.showIds')}</label>
        </div>
      </details>
    )
  }

  const switched = outcome?.kind === 'success' ? SWITCHED.exec(text) : null
  if (switched !== null) {
    const [, label, state, deferred] = switched
    return (
      <div className={css.change} data-vesta-capabilities-change="" data-state={state} role="note">
        <span className={css.smallTile}><Icon name="squares-four" size={14} /></span>
        <span className={css.summaryText}>
          <span className={css.changeLine}>
            <span>{label}</span>{' '}
            <span className={css.badge}>
              <span className={css.dot} aria-hidden="true" data-state={state} />
              {t(state === 'on' ? 'capabilities.state.on' : 'capabilities.state.off')}
            </span>
          </span>
          {deferred === undefined ? null : <span className={css.detail}>{deferred}</span>}
        </span>
      </div>
    )
  }

  return (
    <div data-vesta-capabilities-line="" data-failed={outcome?.kind === 'error' || undefined} role="note">
      <Icon name="squares-four" size={14} />
      <span className={css.plain}>{text}</span>
    </div>
  )
}
