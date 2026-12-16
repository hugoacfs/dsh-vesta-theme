/**
 * The Vesta turn header: a
 * finished turn folds to one chip, "✓ Worked for 42 s · 5 steps", that opens its steps below it again on a tap. A turn that has just ended settles into it: the line grows in
 * and its tick cools from amber to ash, and once the embers have cooled the steps fold away; a turn loaded from history
 * is drawn folded. DSH keeps the latest finished turn open until the next message; the theme folds it too, once per
 * turn and page (a turn the user opens again stays open). Failed turns keep a red dot, stopped ones a grey stop.
 *
 * A turn whose only steps are DSH's context injections (the first answer of a chat: AGENTS.md, the runtime context, …)
 * is one DSH does not fold. The header folds that card itself (its own state, folded by default; the stylesheet hides
 * the card after a folded header), so every finished turn reads as one line. A turn with nothing under its line is not
 * drawn open. Folding never hides a failure: a turn that went on after a failed step says so on its line ("· 1 failed",
 * in the error colour). It stands in for DSH's `turn-process` row (same key, lower priority).
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChatTurn, Translate, TurnProcessControl, TurnProcessRowProps } from '../dsh.ts'
import type { VestaConversationKey } from './locales.ts'
import { Icon, StateDot } from '../kit/index.ts'
import { justEnded, turnHeaderText } from './turn-summary.ts'
import css from './TurnHeader.module.css'

/** Full props of the turn header. */
export type TurnHeaderProps = TurnProcessRowProps & { t: Translate<VestaConversationKey> }

/** How long a turn that just ended stays open: its steps cool to ash first (the stylesheet's --vesta-dur-linger). */
export const FOLD_AFTER_MS = 800
/** Turns the theme has folded on its own on this page, by start time and number: each is folded once. */
const autoFolded = new Set<string>()
/**
 * Whether an element is a step card holding only DSH's context injections.
 * @param element - the element after the header's row.
 * @returns true for such a card.
 */
export function isContextCard(element: Element | null | undefined): boolean {
  if (element?.matches('[data-step-process]') !== true) return false
  const rows = element.querySelectorAll('[data-step-process-content] > [data-chat-flow-kind]')
  return rows.length > 0 && [...rows].every(row => row.getAttribute('data-chat-flow-kind') === 'context')
}

/**
 * How many of a turn's steps failed, from the step cards DSH draws for it (folded cards stay in the page).
 * @param from - an element in the conversation (the header).
 * @param turn - the turn's number.
 * @returns the count of failed steps.
 */
export function failedSteps(from: Element | null, turn: number): number {
  const flow = from?.closest('[data-chat-flow-kind]')?.parentElement
  if (flow === null || flow === undefined) return 0
  const rows = new Set<Element>()
  for (const state of flow.querySelectorAll(`[data-step-process][data-chat-turn='${turn}'] [data-state='error']`)) {
    rows.add(state.closest('[data-step-process-content] > [data-chat-flow-kind]') ?? state)
  }
  return rows.size
}

/** Forget which turns were folded (tests). */
export function resetAutoFold(): void { autoFolded.clear() }

/**
 * Render the header of a finished turn; live turns show the live card instead.
 * @param props - row props.
 * @returns the header, or null while the turn runs.
 */
export const TurnHeader = memo(function TurnHeader({ node, turnProcess, t }: TurnHeaderProps) {
  if (turnProcess === undefined) throw new Error('turn-process node requires Turn process owner state')
  const turn = 'turn' in node.location ? node.location.turn : undefined
  // Settling: this row saw its turn run, or it mounted a moment after the turn ended. Decided once, at the first
  // closed render, so later renders (a fold, a new locale) do not replay it.
  const sawOpen = useRef(false)
  const fresh = useRef<boolean | undefined>(undefined)
  if (turn?.status !== 'closed') {
    sawOpen.current = true
    return null
  }
  fresh.current ??= sawOpen.current || justEnded(turn.end?.time, Date.now())
  return <ClosedHeader node={node} turnProcess={turnProcess} turn={turn} fresh={fresh.current} t={t} />
})

interface ClosedHeaderProps {
  node: TurnHeaderProps['node']
  turnProcess: TurnProcessControl
  turn: ChatTurn
  fresh: boolean
  t: TurnHeaderProps['t']
}

/**
 * The header of a closed turn.
 * @param props - the row, its turn and whether it has just ended.
 * @returns the header.
 */
function ClosedHeader({ node, turnProcess, turn, fresh, t }: ClosedHeaderProps) {
  const button = useRef<HTMLButtonElement>(null)
  const reason = turn.end?.data.reason.kind
  const text = turnHeaderText({
    reason,
    startTime: turn.start?.time,
    endTime: turn.end?.time,
    toolCalls: node.data.toolCallCount,
    subagents: node.data.subagentCount,
    messages: node.data.messageCount,
  })
  // Stopped and failed turns stay open (as DSH's own header keeps them).
  const alwaysOpen = reason === 'aborted' || reason === 'interrupted' || reason === 'error'
  // A card of context injections that DSH does not fold follows the header: the header folds it.
  const dshFolds = turnProcess.foldable && turnProcess.hasContent
  const [looseCard, setLooseCard] = useState(false)
  const [looseOpen, setLooseOpen] = useState(false)
  useLayoutEffect(() => {
    setLooseCard(!dshFolds && isContextCard(button.current?.closest('[data-chat-flow-kind]')?.nextElementSibling))
  }, [dshFolds])
  const local = looseCard && !alwaysOpen
  const open = local ? looseOpen : !turnProcess.foldable || turnProcess.open
  const canCollapse = local || (turnProcess.foldable && turnProcess.hasContent && !alwaysOpen)
  const hasBody = local ? true : turnProcess.hasContent
  // Failed steps inside a turn that still finished: counted from the page, shown on the line.
  const [failed, setFailed] = useState(0)
  useLayoutEffect(() => {
    setFailed(text.outcome === 'done' ? failedSteps(button.current, node.data.turn) : 0)
  }, [text.outcome, node.data.turn, turnProcess])

  // DSH leaves the latest finished turn open; fold it once per page. From history at once (before it paints), and a
  // turn that just ended once its embers have cooled.
  const key = `${turn.start?.time ?? turn.end?.time ?? ''}:${node.data.turn}`
  const foldable = dshFolds && !alwaysOpen
  useLayoutEffect(() => {
    if (fresh || !foldable || autoFolded.has(key)) return
    autoFolded.add(key)
    if (turnProcess.open) turnProcess.setOpen(false)
  }, [fresh, foldable, key, turnProcess])
  useEffect(() => {
    if (!fresh || !foldable || autoFolded.has(key)) return
    const timer = setTimeout(() => {
      if (autoFolded.has(key)) return
      autoFolded.add(key)
      if (turnProcess.open) turnProcess.setOpen(false)
    }, FOLD_AFTER_MS)
    return () => { clearTimeout(timer) }
  }, [fresh, foldable, key, turnProcess])

  const tone = text.outcome === 'failed' ? 'error' : 'neutral'
  const icon = text.outcome === 'done' ? 'check' : text.outcome === 'failed' ? 'x' : 'stop'
  return (
    <div className={css.grow} data-fresh={fresh || undefined}>
      <div className={css.growInner}>
        <span className={css.hidden} role="status" aria-live="polite" aria-atomic="true">{t(`turn.${text.outcome}`)}</span>
        <button
          ref={button}
          type="button"
          className={css.header}
          data-outcome={text.outcome}
          data-open={(open && hasBody) || undefined}
          data-fresh={fresh || undefined}
          data-turn-process={node.data.turn}
          data-vesta-fold={local ? (looseOpen ? 'open' : 'closed') : undefined}
          disabled={!canCollapse}
          aria-expanded={hasBody ? open : undefined}
          onClick={(event) => {
            event.currentTarget.focus()
            // Once the user has chosen, the theme does not fold this turn on its own.
            autoFolded.add(key)
            if (local) setLooseOpen(!looseOpen)
            else turnProcess.setOpen(!open)
          }}
        >
          <StateDot tone={tone} icon={icon} weight="bold" className={css.dot} />
          <span className={css.title}>
            {t(text.key, text.params)}
            {failed > 0 ? <span className={css.failed}>{` · ${t(failed === 1 ? 'summary.failedStep' : 'summary.failedSteps', { count: failed })}`}</span> : null}
          </span>
          {canCollapse ? <Icon name="caret-down" className={css.chevron} /> : null}
        </button>
      </div>
    </div>
  )
}
