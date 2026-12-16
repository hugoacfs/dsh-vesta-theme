import type { CapabilityView, CommandHistoryRowProps, Translate } from '../dsh.ts'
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
const RESET = /^Capabilities reset to the defaults\.(?: (Applies from your next message\.))?$/
/** What the user's command asked for: `<group> on|off`, as the control and the typed command both send it. */
const ASKED = /^(\S+) (on|off)$/

/** One change as the conversation shows it. */
interface Change {
  /** The group's name, or nothing for a reset. */
  label: string | undefined
  state: 'on' | 'off' | 'reset'
  /** The Host's note that the change waits for the next message. */
  deferred: string | undefined
}

/**
 * Read a change from the command itself: which group and which way from what was asked, the group's name from the
 * chat's catalogue. The Host's English reply is only the fallback (a saved row without its arguments, a group the
 * catalogue no longer lists) and the source of the "next message" note.
 * @param args - the command's arguments (`home off`, `reset`), when the row carries them.
 * @param text - the Host's reply.
 * @param view - the chat's capabilities, when the row is given them.
 * @returns the change, or null when the row is not one.
 */
function readChange(args: string | undefined, text: string, view: CapabilityView | undefined): Change | null {
  const reset = RESET.exec(text)
  if (reset !== null) return { label: undefined, state: 'reset', deferred: reset[1] }
  const said = SWITCHED.exec(text)
  const asked = ASKED.exec((args ?? '').trim().toLowerCase())
  if (said === null) return null
  if (asked === null) return { label: said[1], state: said[2] as 'on' | 'off', deferred: said[3] }
  return { label: view?.groups.find(group => group.id === asked[1])?.label ?? said[1], state: asked[2] as 'on' | 'off', deferred: said[3] }
}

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
export type CapabilitiesHistoryProps = CommandHistoryRowProps & {
  /** The chat's projections (the slot is the chat's own); absent in a harness that does not pass them. */
  useProjection?: ((name: 'vestaCapabilities') => unknown) | undefined
  t: Translate<VestaConversationKey>
}

/** Show a read-only snapshot or a switch notice at the original command's place in the chat. */
export function CapabilitiesHistory({ node: { outcome, args }, useProjection, t }: CapabilitiesHistoryProps) {
  const view = useProjection?.('vestaCapabilities') as CapabilityView | undefined
  const text = outcome === null ? t('capabilities.working') : outcome.text ?? ''
  const groups = outcome?.kind === 'success' ? parseListing(text) : null
  if (groups !== null) {
    const shown = STATES.filter(state => groups[state].length !== 0)
    const totals = shown.map(state => t(`capabilities.count.${state}`, { count: groups[state].length }))
    return (
      <details className={css.card} data-vesta-capabilities-snapshot="">
        <summary className={css.summary}>
          <span className={css.tile}><Icon name="toolbox" size={16} /></span>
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

  const change = outcome?.kind === 'success' ? readChange(args, text, view) : null
  if (change !== null) {
    const { label, state, deferred } = change
    // A system line in the chat's column, like a messaging app's: "Web search turned on", quiet and centred. Lines
    // that follow one another close up into one run (conversation.css).
    return (
      <div className={css.change} data-vesta-capabilities-change="" data-state={state} role="note">
        <span className={css.changeLine}>
          {state === 'reset' ? null : <span className={css.dot} aria-hidden="true" data-state={state} />}
          <span className={css.changeLabel}>{label ?? t('capabilities.name')}</span>{' '}
          <span>{t(`capabilities.turned.${state}`)}</span>
        </span>
        {deferred === undefined ? null : <span className={css.detail}>{deferred}</span>}
      </div>
    )
  }

  return (
    <div data-vesta-capabilities-line="" data-failed={outcome?.kind === 'error' || undefined} role="note">
      <Icon name="toolbox" size={14} />
      <span className={css.plain}>{text}</span>
    </div>
  )
}
