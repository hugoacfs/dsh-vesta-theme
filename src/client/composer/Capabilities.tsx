/**
 * The Capabilities control: which groups of tools this chat may use. It stands in for the control the
 * vesta-capabilities plugin draws from DSH's primitives (the same list entry at a lower priority, composer/index.ts),
 * and reads only that plugin's contract: its `vestaCapabilities` projection and its `/capabilities` command.
 *
 * It is the model picker's sibling, built from the same parts (the kit's sheet, the picker's panel, head, rows and
 * dock), in the same two builds:
 *
 * - **The widget** (wide screens): a small instrument anchored to the pill. On top the state at a glance (how many
 *   are on, which are off, one mark per capability) with Reset; under a hairline every capability as a dense row
 *   that is its own switch.
 * - **The sheet** (the phone): a bottom sheet for the thumb. The state is a card in the handle strip, the rows are
 *   44pt switches, and Reset is docked at the bottom, in reach.
 *
 * The pill is the foot's pill, like the model's. At the chat's default switches it says only its name; once something
 * differs it says what is off, in the primary ink: "Web search off", "3 off". Nothing in the control is amber: on is
 * neutral ink.
 *
 * A switch answers at once: the row shows what was asked while the command is on its way, and returns to what the
 * Host says if the Host refuses, with the Host's reason. The panel stays open while switching, also over the first
 * switch in a new chat, which gives the composer a new session ({@link CARRY_MS}). Keys: Up and Down move through the rows, Home and End go to
 * the ends, Space or Enter switches, Escape closes (the sheet's).
 */
import clsx from 'clsx'
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import type { CapabilityGroup, CapabilityView, SelectorHook, Translate } from '../dsh.ts'
import { Button, Icon, Sheet } from '../kit/index.ts'
import { NAMED_OFF, pillWords, readCapabilities, settle, type CapabilityRead, type CapabilityRow, type Wanted } from './capabilities-state.ts'
import type { VestaComposerKey } from './locales.ts'
import { pickerPanelClass, usePickerLayout, type PickerLayout } from './ModelPicker.tsx'
import picker from './ModelPicker.module.css'
import chips from './Chips.module.css'
import css from './Capabilities.module.css'

/** A catalogue this long gets two resting heights on the phone, as a searchable model list does. */
export const TALL_AFTER = 6

/**
 * How long an open panel is carried over a change of session, in ms. The first switch in a new chat turns the draft
 * into a chat, and DSH then hands the composer that chat's session (or draws a new composer): without this the panel
 * would close under the user's hand after one switch, at the very moment several are being set.
 */
export const CARRY_MS = 1500

/** The panel to reopen after such a step: until when, and the row that had the focus. */
let carried: { until: number; focus: string } | null = null

/**
 * Take what was carried, once.
 * @returns the row to focus when a panel was carried and the step came in time, else null.
 */
function takeCarried(): { focus: string } | null {
  const taken = carried
  carried = null
  return taken !== null && Date.now() <= taken.until ? { focus: taken.focus } : null
}

/** Forget a carried panel: the user closed it. */
export function dropCarried(): void {
  carried = null
}

/** What the control's registration injects (per chat). */
export interface CapabilitiesChipInjected {
  /** Run `/capabilities <input>` in this chat. `ok` is false when the Host refused or did not answer; `text` is its reason. */
  run: (input: string) => Promise<{ ok: boolean; text?: string | undefined }>
}

/** Props of the Capabilities control. */
export interface CapabilitiesChipProps extends CapabilitiesChipInjected {
  sessionId?: string | undefined
  useProjection: (name: 'vestaCapabilities' | 'agentPreset' | 'permissions') => unknown
  useSession: SelectorHook<{ running: boolean }>
  t: Translate<VestaComposerKey>
}

/**
 * Whether this is a touch screen: the panel then opens without moving the focus onto a row.
 * @returns true for a coarse pointer.
 */
function touchScreen(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

/**
 * A DSH product glyph by name, drawn from the page's icon sprite (so the theme's icon pack applies to it); a name the
 * sprite lacks, or none, draws a small dot.
 * @param props.name - the glyph name a group is configured with, such as `globe-outline`.
 * @returns a decorative icon.
 */
export function CapabilityGlyph({ name }: { name: string | undefined }) {
  const id = `dsw-icon-${name ?? ''}-regular`
  if (name === undefined || document.getElementById(id) === null) {
    return <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" data-vesta-capability-dot=""><circle cx="8" cy="8" r="2" fill="currentColor" /></svg>
  }
  return <svg aria-hidden="true" focusable="false" data-icon={id}><use href={`#${id}`} /></svg>
}

/**
 * The state in words: how many capabilities are on, and which are off while they are few.
 * @param read - the chat's capabilities.
 * @param t - copy.
 * @returns the count and, for up to {@link NAMED_OFF} switched-off groups, their names.
 */
export function summaryWords(read: CapabilityRead, t: Translate<VestaComposerKey>): { count: string; off: string | undefined } {
  const total = read.rows.length
  const on = total - read.off.length
  return {
    count: on === total ? t('capabilities.summary.all', { count: total }) : t('capabilities.summary.some', { on, count: total }),
    off: read.off.length === 0 || read.off.length > NAMED_OFF ? undefined : t('capabilities.summary.off', { names: read.off.map(group => group.label).join(', ') }),
  }
}

/** What the state's parts need. */
interface StateProps {
  read: CapabilityRead
  t: Translate<VestaComposerKey>
}

/**
 * One mark per capability, in the list's order: lit while it is on. The whole chat at a glance, before any scrolling.
 * A drawing: the summary beside it says the same in words.
 * @param props - the chat's capabilities.
 * @returns the marks.
 */
function Marks({ read }: Pick<StateProps, 'read'>) {
  return (
    <div className={css.marks} aria-hidden="true" data-vesta-capability-marks="">
      {read.rows.map(row => <span key={row.group.id} className={css.mark} data-on={row.on ? '' : undefined} />)}
    </div>
  )
}

/** Props of the panel. */
export interface CapabilitiesPanelProps extends StateProps {
  /** Switch one group. */
  toggle: (group: CapabilityGroup, on: boolean) => void
  /** Return to a new chat's switches. */
  reset: () => void
  /** A reply is running: changes wait for the next message. */
  running: boolean
  /** Why the last change did not go through. */
  notice: string | null
  /** Move the focus onto a row on open: not on touch screens. */
  autoFocus: boolean
  /** The row to focus on open (the one last switched, when the panel was carried into a new session); else the first. */
  focusOn?: string | undefined
  /** The build: the widget shows the state itself; the sheet's title bar names it. */
  layout: PickerLayout
}

/**
 * The panel's content.
 * @param props - panel props.
 * @returns the state with Reset, and every capability as a row.
 */
export function CapabilitiesPanel({ read, toggle, reset, running, notice, autoFocus, focusOn, layout, t }: CapabilitiesPanelProps) {
  const id = useId()
  const list = useRef<HTMLDivElement>(null)
  const words = summaryWords(read, t)
  const rows = (): HTMLElement[] => [...(list.current?.querySelectorAll<HTMLElement>('[role="switch"]') ?? [])]

  // On open: the focus on a row, unless it is already inside (the sheet itself takes it first, kit/Sheet.tsx).
  useEffect(() => {
    if (!autoFocus) return undefined
    const timer = window.setTimeout(() => {
      if (list.current === null || list.current.contains(document.activeElement)) return
      const all = rows()
      const target = all.find(item => item.dataset.vestaCapability === focusOn) ?? all[0]
      // A carried panel returns to the row in hand, which may be far down the list: it is brought into view.
      target?.focus({ preventScroll: focusOn === undefined })
    }, 0)
    return () => { window.clearTimeout(timer) }
  }, [autoFocus, focusOn])

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    const all = rows()
    const at = all.indexOf(event.target as HTMLElement)
    const to = event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1 : undefined
    if (at < 0 || to === undefined) return
    event.preventDefault()
    all[to]?.focus()
  }

  // Reset disables itself once nothing differs; the focus it held goes to the first row, not out of the panel.
  const resetHere = (): void => {
    reset()
    rows()[0]?.focus({ preventScroll: true })
  }

  // The live region is always there, so a notice that arrives is announced.
  const notices = (
    <div className={css.notices} aria-live="polite">
      {running ? <p className={css.notice}><Icon name="clock" className={css.noticeIcon} /><span>{t('capabilities.busy')}</span></p> : null}
      {notice === null ? null : <p className={css.notice} role="alert" data-failed=""><Icon name="warning-circle" className={css.noticeIcon} /><span>{notice}</span></p>}
    </div>
  )

  return (
    <div className={clsx(picker.picker, css.panel)} data-vesta-capabilities-panel={layout}>
      {layout === 'widget' ? (
        <div className={clsx(picker.title, css.titleLine)}>
          <span aria-hidden="true">{t('capabilities.title')}</span>
          {/* Only while there is something to reset (the line keeps its height): the state below says so already. */}
          {read.changed ? <Button size="small" tone="ghost" className={css.reset} onClick={resetHere}>{t('capabilities.reset')}</Button> : null}
        </div>
      ) : null}
      <div className={picker.head}>
        <section className={picker.current} data-vesta-capabilities-state="" aria-label={t('capabilities.title')}>
          <div className={css.stateLine}>
            <span className={css.count}>{words.count}</span>
            <Marks read={read} />
          </div>
          {words.off === undefined ? null : <span className={css.offNames}>{words.off}</span>}
        </section>
        {layout === 'widget' ? notices : null}
      </div>
      <div ref={list} className={picker.list} onKeyDown={onKeyDown}>
        <div className={picker.section} role="group" aria-label={t('capabilities.list')}>
          {read.rows.map((row, index) => <SwitchRow key={row.group.id} id={`${id}-c${String(index)}`} row={row} tabbable={index === 0} toggle={toggle} t={t} />)}
        </div>
        {read.locked.length === 0 ? null : (
          <div className={picker.section} role="group" aria-labelledby={`${id}-locked`}>
            <div id={`${id}-locked`} className={picker.overline}>{t('capabilities.alwaysOn')}</div>
            {read.locked.map(group => (
              <div key={group.id} className={clsx(picker.row, css.row, css.locked)} data-vesta-capability={group.id} data-state="locked">
                <span className={css.glyph}><CapabilityGlyph name={group.icon} /></span>
                <span className={picker.rowText}>
                  <span className={picker.rowLine}><span className={picker.rowName}>{group.label}</span></span>
                  {/* A description that only repeats the section's name says nothing twice. */}
                  {group.description.trim().toLowerCase() === t('capabilities.alwaysOn').toLowerCase() ? null : <span className={css.note}>{group.description}</span>}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {layout === 'sheet' ? (
        <div className={clsx(picker.dock, css.dock)}>
          {notices}
          <Button block disabled={!read.changed} onClick={resetHere}>{t('capabilities.resetLong')}</Button>
        </div>
      ) : null}
    </div>
  )
}

/** Props of one capability's row. */
interface RowProps {
  id: string
  row: CapabilityRow
  /** The one row Tab reaches (the arrows move from there). */
  tabbable: boolean
  toggle: (group: CapabilityGroup, on: boolean) => void
  t: Translate<VestaComposerKey>
}

/**
 * One capability: the whole row is its switch (a larger target than a switch alone). Its glyph, its name, what it
 * lets Vesta do (or, for a change made during a reply, when it applies) and the switch's drawing at the right edge,
 * under the thumb on a phone. Off, the row steps back: state reads down the list without colour.
 * @param props - row props.
 * @returns the row's button.
 */
function SwitchRow({ id, row: { group, on, waiting }, tabbable, toggle, t }: RowProps) {
  const note = useRef<HTMLSpanElement>(null)
  const text = waiting ? t(on ? 'capabilities.next.on' : 'capabilities.next.off') : group.description
  const tip = useRestingTip(note, text)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-note`}
      tabIndex={tabbable ? 0 : -1}
      className={clsx(picker.row, css.row)}
      data-vesta-capability={group.id}
      data-state={on ? 'on' : 'off'}
      data-waiting={waiting ? '' : undefined}
      onClick={() => { tip.hide(); toggle(group, !on) }}
      onPointerEnter={tip.enter}
      onPointerLeave={tip.hide}
    >
      <span className={css.glyph}><CapabilityGlyph name={group.icon} /></span>
      <span className={picker.rowText}>
        <span className={picker.rowLine}><span id={`${id}-name`} className={picker.rowName}>{group.label}</span></span>
        <span ref={note} id={`${id}-note`} className={css.note}>{text}</span>
      </span>
      <span className={css.toggle} aria-hidden="true"><span className={css.knob} /></span>
      {tip.at === null ? null : createPortal(
        <span className={css.tip} role="tooltip" style={{ left: tip.at.left, top: tip.at.top, maxWidth: tip.at.width }}>{text}</span>,
        tip.at.host,
      )}
    </button>
  )
}

/** How long a pointer rests on a row before its whole description shows. */
export const TIP_DELAY_MS = 1000

/** The tip's padding (the theme's 8 and 4) and its widest measure. */
const PAD_X = 8
const PAD_Y = 4
const TIP_MAX = 360

/** Where the resting tip stands: over the description it completes, inside the panel that holds it. */
interface TipPlace { host: HTMLElement, left: number, top: number, width: number }

/**
 * The whole description of a row, shown after the pointer has rested on it, opened in place over the cut-off line: on a
 * fine pointer only (a phone shows the
 * description whole already), and only when the one-line note is cut off. The screen reader already hears it whole
 * (the row's `aria-describedby`), so the tip itself is for the eye.
 * @param note - the row's one-line note.
 * @param text - its whole text.
 * @returns the tip's place (null while hidden) and the row's pointer handlers.
 */
function useRestingTip(note: React.RefObject<HTMLSpanElement | null>, text: string): { at: TipPlace | null, enter: (event: React.PointerEvent) => void, hide: () => void } {
  const [at, setAt] = useState<TipPlace | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const hide = (): void => { window.clearTimeout(timer.current); setAt(null) }
  useEffect(() => () => { window.clearTimeout(timer.current) }, [])
  useEffect(() => { setAt(null) }, [text])
  const enter = (event: React.PointerEvent): void => {
    if (event.pointerType !== 'mouse') return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const el = note.current
      if (el === null || el.scrollWidth <= el.clientWidth) return
      // Drawn inside the panel (a sheet on the browser's top layer would cover anything outside it), placed against
      // the panel's box: over the line it completes, its text exactly where the line's was (the tip's padding taken
      // back), so the line reads as opening to its full length, as wide as the panel's room allows.
      const host = el.closest<HTMLElement>('[role="dialog"]') ?? document.body
      const box = el.getBoundingClientRect()
      const frame = host === document.body ? new DOMRect(0, 0, window.innerWidth, window.innerHeight) : host.getBoundingClientRect()
      const left = Math.round(box.left - frame.left - PAD_X)
      setAt({ host, left, top: Math.round(box.top - frame.top - PAD_Y), width: Math.round(Math.min(TIP_MAX, frame.width - left - PAD_X)) })
    }, TIP_DELAY_MS)
  }
  return { at, enter, hide }
}

/**
 * The Capabilities control: the pill and its panel.
 * @param props - control props.
 * @returns the pill and its panel, or nothing where the switches do not apply.
 */
export function CapabilitiesChip({ sessionId, useProjection, useSession, run, t }: CapabilitiesChipProps) {
  const view = useProjection('vestaCapabilities') as CapabilityView | undefined
  const preset = useProjection('agentPreset')
  const mode = (useProjection('permissions') as { currentValue?: string } | undefined)?.currentValue
  const running = useSession(session => session.running)
  // A composer drawn anew right after a switch (a new chat became a chat) takes the open panel over.
  const [resumed, setResumed] = useState(takeCarried)
  const [open, setOpen] = useState(resumed !== null)
  const [pill, setPill] = useState<HTMLButtonElement | null>(null)
  const [wanted, setWanted] = useState<Wanted>({})
  const [notice, setNotice] = useState<string | null>(null)
  const layout = usePickerLayout()
  // Results that arrive after the composer moved to another chat are not this chat's.
  const generation = useRef(0)
  const shown = useRef(sessionId)
  useEffect(() => {
    generation.current++
    if (shown.current !== sessionId) {
      shown.current = sessionId
      // Another chat's switches are its own: nothing asked for in the last one is shown here. The panel closes,
      // unless this is the step a switch just made (the same composer, given the new chat's session).
      const taken = takeCarried()
      setResumed(taken)
      setOpen(taken !== null)
      setWanted({})
      setNotice(null)
    }
    return () => { generation.current++ }
  }, [sessionId])
  // A switch set here is shown until the projection says the same.
  useEffect(() => {
    if (view !== undefined) setWanted(current => settle(current, view))
  }, [view])

  if (view === undefined) return null
  if (view.presets !== null && (typeof preset !== 'string' || !view.presets.includes(preset))) return null

  const groups = mode === undefined ? view.groups : view.groups.map(group => {
    const description = group.modeLines?.[mode]
    return description === undefined ? group : { ...group, description }
  })
  const read = readCapabilities({ ...view, groups }, wanted)
  const words = pillWords(read)
  const count = t('capabilities.pill.count', { count: read.off.length })
  const says = words.kind === 'default' ? t('capabilities.title')
    : words.kind === 'all-on' ? t('capabilities.pill.allOn')
      : words.kind === 'one' ? t('capabilities.pill.one', { name: words.name }) : count

  const send = (input: string, undo: () => void): void => {
    const mine = generation.current
    setNotice(null)
    const settled = (result: { ok: boolean; text?: string | undefined }): void => {
      if (generation.current !== mine || result.ok) return
      undo()
      setNotice(result.text === undefined || result.text === '' ? t('capabilities.failed') : result.text)
    }
    run(input).then(settled, () => { settled({ ok: false }) })
  }
  const toggle = (group: CapabilityGroup, on: boolean): void => {
    carried = { until: Date.now() + CARRY_MS, focus: group.id }
    setWanted(current => ({ ...current, [group.id]: on }))
    send(`${group.id} ${on ? 'on' : 'off'}`, () => { setWanted(({ [group.id]: _dropped, ...rest }) => rest) })
  }

  return (
    <>
      <button
        ref={setPill}
        type="button"
        className={clsx(chips.chip, css.chip)}
        data-vesta-chip="capabilities"
        data-default={words.kind === 'default' ? '' : undefined}
        data-changed={words.kind === 'default' ? undefined : ''}
        aria-label={words.kind === 'default' ? says : t('capabilities.label', { state: says })}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => { setNotice(null); setResumed(null); setOpen(true) }}
      >
        <Icon name="toolbox" />
        <span className={css.chipLabel}>{says}</span>
        {/* On a narrow card one group's name gives way to the count; on a phone's, the words to a badge on the glyph. */}
        {words.kind === 'one' ? <span className={css.chipShort} aria-hidden="true">{count}</span> : null}
        {read.changed && read.off.length > 0 ? <span className={css.chipBadge} aria-hidden="true" data-vesta-capabilities-badge="">{read.off.length}</span> : null}
      </button>
      <Sheet
        open={open}
        onClose={() => { dropCarried(); setOpen(false) }}
        title={t('capabilities.title')}
        label={t('capabilities.title')}
        anchor={pill}
        detents={read.rows.length + read.locked.length > TALL_AFTER ? ['medium', 'large'] : undefined}
        className={pickerPanelClass(false)}
      >
        <CapabilitiesPanel
          read={read}
          layout={layout}
          running={running}
          notice={notice}
          autoFocus={!touchScreen()}
          focusOn={resumed?.focus}
          t={t}
          toggle={toggle}
          reset={() => { setWanted({}); send('reset', () => {}) }}
        />
      </Sheet>
    </>
  )
}
