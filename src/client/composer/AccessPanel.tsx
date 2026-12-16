/**
 * What the access pill opens: one panel in the model picker's family (the same kit sheet, its widget width on wide
 * screens and its bottom sheet on the phone), in two steps.
 *
 * - **The ladder.** The chat's access modes from least access to most (access-ladder.ts), each with the one line that
 *   says what it lets the agent do. A rail runs down the modes with a node on each, so the order reads as a scale:
 *   the current mode's node is filled and its row ticked; a mode that asks first has a warning node and glyph, and the
 *   rail turns to the warning colour where the ladder crosses into those modes. Picking an ordinary mode is one tap
 *   or Enter and closes the panel.
 * - **The confirm step.** Picking a mode that asks first does not switch: the same panel turns into the question, with
 *   the mode's own description and the theme's caution, "Turn on <mode>" in the warning's fill and Cancel. The focus
 *   starts on Cancel, so a stray Enter never turns it on. Cancel, Escape or a tap outside leave the mode as it was.
 *
 * Keys on the ladder: Up/Left and Down/Right move through the modes and wrap, Home and End go to the ends, Enter and
 * Space pick (one Tab stop: the current mode).
 */
import clsx from 'clsx'
import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { AccessMode, Translate } from '../dsh.ts'
import { Button, Icon } from '../kit/index.ts'
import { isElevated } from './access-ladder.ts'
import type { VestaComposerKey } from './locales.ts'
import type { PickerLayout } from './ModelPicker.tsx'
import picker from './ModelPicker.module.css'
import css from './AccessPanel.module.css'

/** DSH's built-in modes, whose catalogue names are their ids: the theme names and describes them. */
const BUILT_IN = ['read-only', 'workspace-write', 'danger-full-access', 'auto', 'custom'] as const

/**
 * Whether a mode is one of DSH's built-in modes.
 * @param value - the mode's value.
 * @returns true for a built-in mode.
 */
function builtIn(value: string): value is typeof BUILT_IN[number] {
  return (BUILT_IN as readonly string[]).includes(value)
}

/**
 * A mode's display name: the theme's for DSH's built-in modes named by their id, else the harness's name.
 * @param mode - the catalogue entry.
 * @param t - copy.
 * @returns the name to show.
 */
export function modeName(mode: AccessMode, t: Translate<VestaComposerKey>): string {
  return builtIn(mode.value) && (mode.name === mode.value || mode.name === '')
    ? t(`access.mode.${mode.value}` as VestaComposerKey)
    : mode.name
}

/**
 * A mode's short name for the pill: "Workspace" for workspace write (the panel and the pill's accessible name keep the
 * whole name), the display name for every other mode.
 * @param mode - the catalogue entry.
 * @param t - copy.
 * @returns the pill's label.
 */
export function modeShortName(mode: AccessMode, t: Translate<VestaComposerKey>): string {
  return mode.value === 'workspace-write' && (mode.name === mode.value || mode.name === '') ? t('access.short.workspace-write') : modeName(mode, t)
}

/**
 * What a mode lets the agent do, in one line: the harness's description when it gives one, else the theme's for DSH's
 * built-in modes.
 * @param mode - the catalogue entry.
 * @param t - copy.
 * @returns the line, or undefined for a mode nobody describes.
 */
export function modeAbout(mode: AccessMode, t: Translate<VestaComposerKey>): string | undefined {
  const own = mode.description?.trim()
  if (own !== undefined && own !== '') return own
  return builtIn(mode.value) ? t(`access.about.${mode.value}` as VestaComposerKey) : undefined
}

/**
 * Arrow keys in a list of choices (a `radiogroup` whose choice closes the panel, so selection must not follow focus):
 * Up/Left and Down/Right move the focus through the group's radios and wrap, Home and End go to its ends. Enter and
 * Space pick, as on any button. With `tabStop`, one radio per group is in the Tab order.
 * @param event - a key press inside the group.
 */
export function moveInChoices(event: ReactKeyboardEvent<HTMLElement>): void {
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : undefined
  if (step === undefined && event.key !== 'Home' && event.key !== 'End') return
  const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)')]
  if (radios.length === 0) return
  event.preventDefault()
  const at = radios.indexOf(document.activeElement as HTMLElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? radios.length - 1 : at < 0 ? 0 : (at + (step ?? 0) + radios.length) % radios.length
  radios[next]?.focus()
}

/**
 * The one radio of a group that Tab reaches: the chosen one, or the first when none is chosen.
 * @param index - the radio's place in its group.
 * @param chosen - the chosen radio's place, or -1.
 * @returns its `tabIndex`.
 */
export function tabStop(index: number, chosen: number): 0 | -1 {
  return index === (chosen < 0 ? 0 : chosen) ? 0 : -1
}

/** Props of the ladder. */
export interface AccessLadderProps {
  /** The modes, already in ladder order (access-ladder.ts `arrangeLadder`). */
  modes: readonly AccessMode[]
  /** The current mode's value (the pending one while a change settles). */
  current: string
  confirmModes: readonly string[]
  /** Modes drawn in the danger red (they are among `confirmModes`). */
  dangerModes?: readonly string[] | undefined
  layout: PickerLayout
  /** Put the focus on the current mode on open: not on touch screens. */
  autoFocus: boolean
  pick: (mode: AccessMode) => void
  t: Translate<VestaComposerKey>
}

/**
 * The ladder of access modes.
 * @param props - ladder props.
 * @returns the panel's first step.
 */
export function AccessLadder({ modes, current, confirmModes, dangerModes = [], layout, autoFocus, pick, t }: AccessLadderProps) {
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const chosen = modes.findIndex(mode => mode.value === current)
  useEffect(() => {
    if (!autoFocus) return undefined
    // After the sheet has taken the focus itself (kit/Sheet.tsx).
    const timer = window.setTimeout(() => { group.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus({ preventScroll: true }) }, 0)
    return () => { window.clearTimeout(timer) }
  }, [autoFocus])
  return (
    <div className={clsx(picker.picker, css.panel)} data-vesta-access-panel={layout}>
      {layout === 'widget' ? <div id={`${id}-title`} className={clsx(picker.overline, css.head)}>{t('access.title')}</div> : null}
      <div
        ref={group}
        role="radiogroup"
        aria-label={t('access.title')}
        className={css.ladder}
        onKeyDown={moveInChoices}
      >
        {modes.map((mode, index) => {
          const on = index === chosen
          const high = isElevated(mode.value, confirmModes)
          const about = modeAbout(mode, t)
          const described = [about === undefined ? '' : `${id}-${String(index)}-about`, high ? `${id}-${String(index)}-asks` : ''].filter(Boolean).join(' ')
          return (
            <button
              key={mode.value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-describedby={described === '' ? undefined : described}
              tabIndex={tabStop(index, chosen)}
              className={css.rung}
              data-access-mode={mode.value}
              data-elevated={high || undefined}
              data-danger={(high && dangerModes.includes(mode.value)) || undefined}
              data-on={on || undefined}
              onClick={() => { pick(mode) }}
            >
              <span className={css.rail} aria-hidden="true"><span className={css.node} /></span>
              <span className={css.text}>
                <span className={css.nameLine}>
                  <span className={css.name}>{modeName(mode, t)}</span>
                  {high ? <span id={`${id}-${String(index)}-asks`} className={css.asks} role="img" aria-label={t('access.asksFirst')} title={t('access.asksFirst')}><Icon name="shield-warning" /></span> : null}
                </span>
                {about === undefined ? null : <span id={`${id}-${String(index)}-about`} className={css.about}>{about}</span>}
              </span>
              {on ? <Icon name="check" className={css.check} /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Props of the confirm step. */
export interface AccessConfirmProps {
  mode: AccessMode
  /** Draw the question in the danger red rather than the warning amber. */
  danger?: boolean | undefined
  layout: PickerLayout
  turnOn: () => void
  cancel: () => void
  t: Translate<VestaComposerKey>
}

/**
 * The question before a mode that asks first.
 * @param props - confirm props.
 * @returns the panel's second step.
 */
export function AccessConfirm({ mode, danger = false, layout, turnOn, cancel, t }: AccessConfirmProps) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const name = modeName(mode, t)
  const about = modeAbout(mode, t)
  // The choice that changes nothing takes the focus (the ladder's radio that led here is gone).
  useEffect(() => { root.current?.querySelector<HTMLElement>('[data-vesta-access-stay]')?.focus({ preventScroll: true }) }, [])
  return (
    <div ref={root} className={clsx(picker.picker, css.panel)} data-vesta-access-confirm={layout} data-danger={danger || undefined} role="group" aria-labelledby={`${id}-title`} aria-describedby={`${id}-about`}>
      <div className={css.confirm}>
        <div className={css.question}>
          <span className={css.tile} aria-hidden="true"><Icon name="shield-warning" /></span>
          <h2 id={`${id}-title`} className={css.title}>{t('access.confirmTitle', { name })}</h2>
        </div>
        <div id={`${id}-about`} className={css.words}>
          {about === undefined ? null : <p className={css.consequence}>{about}</p>}
          <p className={css.caution}>{t('access.confirm')}</p>
        </div>
        <div className={css.actions}>
          <Button block className={css.turnOn} onClick={turnOn}>{t('access.turnOn', { name })}</Button>
          <Button block data-vesta-access-stay="" onClick={cancel}>{t('cancel')}</Button>
        </div>
      </div>
    </div>
  )
}
