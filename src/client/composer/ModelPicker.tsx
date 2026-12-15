/**
 * The model picker: what the model pill opens. One idea in two builds.
 *
 * - **The widget** (wide screens): a small instrument anchored to the pill (the kit's popover, 320 wide). On top the
 *   current model with its provider and its thinking effort; under a hairline the other models in dense rows.
 * - **The sheet** (the phone): a bottom sheet made for the thumb. The current model is on top, the other models are 44pt
 *   rows, and the thinking effort is a large control docked at the bottom, in reach.
 *
 * Each thing is shown once, in one form: the current model stands on top and is not listed again; the effort is the
 * control itself (a meter of fine ticks, lit in the one warm colour as far as the chosen level, over the kit's
 * segmented family); a provider is a heading over its models. Rows show only what DSH's catalogue states: the name,
 * the provider's badge, a glyph when the model can think, its description. A search field appears once the catalogue
 * holds more than {@link SEARCH_AFTER} models, and the recent picks then lead the list.
 *
 * Picking a model is one tap or Enter and closes the picker; the effort changes in place. Keys: Up and Down move
 * through the picker's parts (the effort, the search field, the models), Left and Right change the effort, Home and
 * End go to the list's ends, Enter picks, typing searches, Escape closes (the sheet's).
 */
import clsx from 'clsx'
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ModelBadge, ModelChoice, ModelDirectoryState, ModelEffort, Translate } from '../dsh.ts'
import { Badge, Button, Icon, Spinner, type StateTone } from '../kit/index.ts'
import { DUR_BASE_MS, PHONE_QUERY } from '../kit/sheet-physics.ts'
import type { VestaComposerKey } from './locales.ts'
import {
  SEARCH_AFTER, arrangeCatalogue, badgeText, canThink, effortMeter, entryKey, findModel, isNoThinking, readRecent, type CatalogueEntry,
} from './model-catalogue.ts'
import css from './ModelPicker.module.css'

/** DSH's badge tones in the kit's. */
const BADGE_TONES: Readonly<Record<ModelBadge['tone'], StateTone>> = { neutral: 'neutral', info: 'info', success: 'done', warning: 'warning' }

/** The picker's two builds: the widget anchored to the pill, and the phone's bottom sheet. */
export type PickerLayout = 'widget' | 'sheet'

/**
 * The build for this window: the sheet wherever the kit's Sheet is a bottom sheet, the widget where it is a popover.
 * @returns the layout now.
 */
function readLayout(): PickerLayout {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_QUERY).matches ? 'sheet' : 'widget'
}

/**
 * The picker's build, following the window's width.
 * @returns `sheet` on the phone, `widget` on wider screens.
 */
export function usePickerLayout(): PickerLayout {
  const [layout, setLayout] = useState(readLayout)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined
    const media = window.matchMedia(PHONE_QUERY)
    const follow = (): void => { setLayout(media.matches ? 'sheet' : 'widget') }
    follow()
    media.addEventListener('change', follow)
    return () => { media.removeEventListener('change', follow) }
  }, [])
  return layout
}

/**
 * The classes of the sheet that holds the picker: its width and, for a searchable catalogue, a fixed height so the
 * widget does not jump while the list filters.
 * @param searchable - whether the catalogue gets the search field.
 * @returns the class names for the kit sheet's `className`.
 */
export function pickerPanelClass(searchable: boolean): string {
  return clsx(css.panel, searchable && css.steady)
}

/**
 * Whether the catalogue gets the search field and the recent picks.
 * @param state - the directory state.
 * @returns true for more than {@link SEARCH_AFTER} models.
 */
export function isSearchable(state: Pick<ModelDirectoryState, 'groups'>): boolean {
  return state.groups.reduce((sum, group) => sum + group.models.length, 0) > SEARCH_AFTER
}

/** A part of the picker the Up and Down keys move between. */
export type PickerStop = 'effort' | 'search' | 'list'

/**
 * The picker's parts from top to bottom, as each build stacks them.
 * @param layout - the build.
 * @param has - which parts are there.
 * @returns the parts present, in visual order.
 */
export function pickerStops(layout: PickerLayout, has: Readonly<Record<PickerStop, boolean>>): PickerStop[] {
  const order: PickerStop[] = layout === 'sheet' ? ['search', 'list', 'effort'] : ['effort', 'search', 'list']
  return order.filter(stop => has[stop])
}

/** What the current model's parts need. */
interface CurrentProps {
  state: ModelDirectoryState
  /** The chosen model and effort (the pending one while a change settles). */
  choice: ModelChoice | null
  t: Translate<VestaComposerKey>
}

/**
 * What the picker says of the current model: only what the catalogue gives.
 * @param state - the directory state.
 * @param choice - the chosen model.
 * @param t - copy.
 * @returns its name, provider, badge and description, and whether it is no longer offered.
 */
function describeCurrent(state: ModelDirectoryState, choice: ModelChoice | null, t: Translate<VestaComposerKey>) {
  const found = findModel(state, choice)
  return {
    found,
    name: found?.model.name ?? choice?.model ?? t('model.choose'),
    provider: found?.group.name ?? choice?.provider,
    badge: badgeText(found?.model.badge),
    tone: BADGE_TONES[found?.model.badge?.tone ?? 'neutral'],
    description: found?.model.description,
    unavailable: choice !== null && state.routable === false,
    /** Nothing is chosen yet. */
    choosing: choice === null,
  }
}

/** Props of the picker. */
export interface ModelPickerProps extends CurrentProps {
  /** Pick a model (the picker closes). */
  pick: (choice: { provider: string; model: string }) => void
  /** Set the current model's thinking effort (the picker stays). */
  setEffort: (id: string) => void
  /** Load the catalogue again after a failure. */
  retry: () => void
  /** Put the caret in the search field (or the focus on the first model) on open: not on touch screens. */
  autoFocus: boolean
  /** The build: the widget shows the current model itself; the sheet's title bar names it. */
  layout: PickerLayout
}

/**
 * The picker's content.
 * @param props - picker props.
 * @returns the current model and its thinking control, and the other models.
 */
export function ModelPicker({ state, choice, pick, setEffort, retry, autoFocus, layout, t }: ModelPickerProps) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [recent] = useState(readRecent)
  const searchable = isSearchable(state)
  const loaded = state.groups.length > 0
  const current = describeCurrent(state, choice, t)
  const currentKey = current.found === undefined || choice === null ? undefined : entryKey(choice.provider, choice.model)
  const sections = useMemo(
    () => arrangeCatalogue(state.groups, searchable ? query : '', searchable ? recent : [], currentKey),
    [state.groups, searchable, query, recent, currentKey],
  )
  const visible = sections.flatMap(section => section.entries)
  const searching = query.trim() !== ''
  const efforts = choice !== null && current.found !== undefined ? current.found.model.reasoning?.efforts ?? [] : []
  const effort = choice?.reasoningEffort ?? current.found?.model.reasoning?.defaultEffort
  const hasEffort = efforts.length > 1

  const rows = (): HTMLElement[] => [...(list.current?.querySelectorAll<HTMLElement>('[data-vesta-model]') ?? [])]

  // On open, and again when the catalogue arrives: the caret in the search field, or the focus on the first model,
  // unless the focus is already inside (the sheet itself takes it first, kit/Sheet.tsx).
  useEffect(() => {
    if (!autoFocus || !loaded) return undefined
    const timer = window.setTimeout(() => {
      if (root.current === null || root.current.contains(document.activeElement)) return
      if (search.current !== null) search.current.focus({ preventScroll: true })
      else rows()[0]?.focus({ preventScroll: true })
    }, 0)
    return () => { window.clearTimeout(timer) }
  }, [autoFocus, loaded, searchable])

  const choose = (entry: CatalogueEntry): void => { pick({ provider: entry.group.id, model: entry.model.id }) }

  /** Move the focus into a part, entering from above or below. */
  const enter = (stop: PickerStop, fromAbove: boolean): void => {
    if (stop === 'search') search.current?.focus()
    else if (stop === 'effort') root.current?.querySelector<HTMLElement>('[data-vesta-effort] [role="radio"][tabindex="0"]')?.focus()
    else {
      const all = rows()
      all[fromAbove ? 0 : all.length - 1]?.focus()
    }
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement
    const inSearch = target === search.current
    const all = rows()
    const at = all.indexOf(target)
    const inEffort = target.closest('[data-vesta-effort]') !== null
    if (inSearch && event.key === 'Enter') {
      // Enter takes the best match; with nothing typed it does nothing (no model is picked by accident).
      event.preventDefault()
      const best = visible[0]
      if (searching && best !== undefined) choose(best)
      return
    }
    // Typing searches: the letter goes into the search field, or, without one, jumps to the next model it starts.
    if (!inSearch && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (search.current !== null) {
        event.preventDefault()
        setQuery(value => value + event.key)
        search.current.focus()
      } else if (all.length > 0) {
        event.preventDefault()
        const letter = event.key.toLowerCase()
        const order = [...all.slice(at + 1), ...all.slice(0, at + 1)]
        order.find(row => (row.dataset.name ?? '').toLowerCase().startsWith(letter))?.focus()
      }
      return
    }
    if (at >= 0 && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault()
      all[event.key === 'Home' ? 0 : all.length - 1]?.focus()
      return
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    const from: PickerStop | undefined = at >= 0 ? 'list' : inSearch ? 'search' : inEffort ? 'effort' : undefined
    if (from === undefined) return
    event.preventDefault()
    const down = event.key === 'ArrowDown'
    const next = at >= 0 ? all[at + (down ? 1 : -1)] : undefined
    if (next !== undefined) { next.focus(); return }
    const stops = pickerStops(layout, { effort: hasEffort, search: search.current !== null, list: all.length > 0 })
    const to = stops[stops.indexOf(from) + (down ? 1 : -1)]
    if (to !== undefined) enter(to, down)
  }

  const effortControl = hasEffort
    ? <EffortControl efforts={efforts} value={effort} onChange={setEffort} label={t('model.effort')} defaultNote={t('model.effortDefault')} />
    : null

  const failures = state.failures ?? []
  // A catalogue of one model has nothing to switch to: the picker is then the current model and its effort alone.
  const listed = !loaded || sections.length > 0 || searching || failures.length > 0
  let place = 0
  return (
    <div ref={root} className={css.picker} data-vesta-model-picker={layout} onKeyDown={onKeyDown}>
      {layout === 'widget' ? <div className={css.title} aria-hidden="true">{t('model.title')}</div> : null}
      <div className={css.head}>
        <CurrentLine {...current} t={t} />
        {layout === 'widget' ? effortControl : null}
      </div>
      {searchable ? (
        <div className={css.searchBand}>
          <label className={css.search}>
            <Icon name="magnifying-glass" className={css.searchIcon} />
            <input
              ref={search}
              type="search"
              value={query}
              placeholder={t('model.search')}
              aria-label={t('model.search')}
              aria-controls={`${id}-list`}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => { setQuery(event.target.value) }}
            />
          </label>
        </div>
      ) : null}
      {listed ? (
      <div ref={list} id={`${id}-list`} className={css.list}>
        {!loaded ? (
          state.status === 'error'
            ? (
                <div className={css.status} role="alert">
                  <span>{t('model.error')}</span>
                  <Button size="small" onClick={retry}>{t('model.retry')}</Button>
                </div>
              )
            : <p className={css.status}><Spinner size={16} /> {t('model.loading')}</p>
        ) : sections.length === 0 && searching ? (
          <p className={css.status} role="status">{t('model.noMatch', { query: query.trim() })}</p>
        ) : sections.map((section) => {
          // Each provider's models stand under its name; a catalogue of one provider needs no name over its list.
          const named = section.id === 'recent' || (section.provider !== undefined && state.groups.length > 1)
          const label = section.provider ?? t(section.id === 'recent' ? 'model.recent' : 'model.models')
          return (
            <div key={`${section.id}:${section.provider ?? ''}`} className={css.section} role="group" aria-label={label}>
              {named ? <div className={css.overline} aria-hidden="true">{label}</div> : null}
              {section.entries.map((entry) => {
                const first = place++ === 0
                return <ModelRow key={entry.key} id={`${id}-m${String(place)}`} entry={entry} tagged={section.provider === undefined} tabbable={first} onPick={() => { choose(entry) }} t={t} />
              })}
            </div>
          )
        })}
        {failures.map(failure => (
          <p key={failure.id} className={css.failure}>
            <Icon name="warning-circle" className={css.failureIcon} />
            <span>{t('model.providerFailed', { name: failure.name, message: failure.message })}</span>
          </p>
        ))}
      </div>
      ) : null}
      {layout === 'sheet' && effortControl !== null ? <div className={css.dock}>{effortControl}</div> : null}
    </div>
  )
}

/** Props of the line for the current model. */
interface CurrentLineProps extends ReturnType<typeof describeCurrent> {
  t: Translate<VestaComposerKey>
}

/**
 * The current model, as the access menu shows its current mode: the
 * name with the tick, and under it, whole, its provider and what it is for when the catalogue says.
 * @param props - what {@link describeCurrent} read.
 * @returns the picker's top lines.
 */
function CurrentLine({ name, provider, badge, tone, description, unavailable, choosing, t }: CurrentLineProps) {
  const id = useId()
  return (
    <section className={css.current} data-vesta-model-current="" aria-labelledby={`${id}-name`} aria-describedby={`${id}-about`}>
      <div className={css.currentLine}>
        <span id={`${id}-name`} className={css.currentName}>{name}</span>
        {badge === undefined ? null : <Badge tone={tone}>{badge}</Badge>}
        {choosing ? null : <Icon name="check" className={css.currentCheck} />}
      </div>
      <div id={`${id}-about`} className={css.currentAbout}>
        {provider === undefined || provider === '' ? null : <span className={css.provider}>{provider}</span>}
        {unavailable ? <span className={css.unavailable}>{t('model.unavailable')}</span> : null}
        {description === undefined || description === '' ? null : <span className={css.note}>{description}</span>}
      </div>
    </section>
  )
}

/**
 * Whether this device's pointer can hover (a mouse or trackpad, not a finger): only then does the meter preview.
 * @returns true unless the browser says the primary pointer cannot hover.
 */
function canHover(): boolean {
  return typeof window.matchMedia !== 'function' || !window.matchMedia('(hover: none)').matches
}

/** How long the meter's sweep lasts at most, in ms: the last tick's wait (one base step) and its own change, with room. */
const SWEEP_MS = DUR_BASE_MS * 2

/** Props of the thinking control. */
interface EffortProps {
  efforts: readonly ModelEffort[]
  value: string | undefined
  onChange: (id: string) => void
  label: string
  /** What the note says while no effort is chosen. */
  defaultNote: string
}

/**
 * The thinking effort: the kit's segmented family (a radio group, one Tab stop) under a meter of fine ticks that rise
 * from the lowest thinking effort to the highest and are lit, in the picker's one warm colour, as far as the chosen
 * one. Left and Right (and Home and End) change the effort; Up and Down leave the control for the picker's next part.
 * A tap on the meter above a segment chooses that segment.
 *
 * The control is alive without getting in the way: the chosen segment's chip slides to its new place, the light runs
 * up the scale from where it stood (from the bottom when the picker opens) and back down when the effort is lowered,
 * and under a mouse the meter previews the level the pointer is on. None of it delays the change, which is sent on the
 * press. It is all transitions, no keyframes: a page that re-applies its styles mid-sweep (the theme does when a
 * setting is saved, and a model change saves one) cannot restart it.
 * @param props - control props.
 * @returns the control, with the chosen effort's description under it when the model gives one.
 */
function EffortControl({ efforts, value, onChange, label, defaultNote }: EffortProps) {
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const { index, ticks } = effortMeter(efforts, value)
  const chosen = index < 0 ? 0 : index
  const each = ticks.length / Math.max(1, efforts.length)
  const meter = useRef<HTMLDivElement>(null)
  // The effort under the mouse, previewed on the meter (a mouse only: a touch chooses at once).
  const [hover, setHover] = useState<number | null>(null)
  // The sweep: how long each tick waits before it changes, as a share of one sweep. The light runs up from the first
  // tick that was dark, and back down from the highest that was lit. Keyed on the lights alone (`ticks` is a new array
  // each render), so a re-render mid-sweep keeps the same waits.
  const litKey = ticks.map(tick => tick.lit ? '1' : '0').join('')
  const was = useRef('')
  const waits = useMemo(() => {
    const before = was.current
    const firstOn = ticks.findIndex((tick, i) => tick.lit && before[i] !== '1')
    let lastOff = -1
    ticks.forEach((tick, i) => { if (!tick.lit && before[i] === '1') lastOff = i })
    return ticks.map((tick, i) => {
      const steps = tick.lit ? (firstOn >= 0 && i >= firstOn ? i - firstOn : 0) : (before[i] === '1' ? lastOff - i : 0)
      return Math.round(steps / ticks.length * 1000) / 1000
    })
  }, [litKey])
  // The waits last one sweep; after it every tick answers at once again (the mouse's preview, the next change). A
  // change of lights starts a sweep during the render that brings it, also when it returns to lights seen before.
  const [sweep, setSweep] = useState({ key: litKey, on: true })
  if (sweep.key !== litKey) setSweep({ key: litKey, on: true })
  const sweeping = sweep.on || sweep.key !== litKey
  useEffect(() => {
    was.current = litKey
    const timer = window.setTimeout(() => { setSweep({ key: litKey, on: false }) }, SWEEP_MS)
    return () => { window.clearTimeout(timer) }
  }, [litKey])
  // The meter is drawn dark first and lit once that has been styled, so opening the picker runs the light up the scale
  // (a transition needs a style to start from; the attribute is this effect's alone, React never writes it).
  useEffect(() => {
    const node = meter.current
    if (node === null) return
    void node.offsetWidth
    node.setAttribute('data-live', '')
  }, [])
  const lead = litKey.lastIndexOf('1')
  const previewed = hover !== null && hover !== index && !sweeping
  // With no effort saved, DSH sends none and the provider uses its own default: say so, as no segment is chosen.
  const note = index < 0 ? defaultNote : efforts[index]?.description
  const onKeyDown = (event: ReactKeyboardEvent): void => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : event.key === 'Home' || event.key === 'End' ? 0 : undefined
    if (step === undefined) return
    event.preventDefault()
    event.stopPropagation()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? efforts.length - 1 : Math.min(efforts.length - 1, Math.max(0, chosen + step))
    const target = efforts[next]
    if (target === undefined) return
    // The keys take over from a mouse left resting on the control: its preview would contradict them.
    setHover(null)
    if (next !== index) onChange(target.id)
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
  }
  return (
    <div className={css.effort} data-vesta-effort={index < 0 ? '' : String(index)}>
      <div id={`${id}-label`} className={css.overline}>{label}</div>
      <div ref={meter} className={css.meter} aria-hidden="true">
        {ticks.map((tick, i) => {
          const place = Math.floor(i / each)
          return (
            <span
              key={i}
              className={css.tick}
              data-lit={tick.lit ? '' : undefined}
              data-lead={i === lead ? '' : undefined}
              data-ghost={previewed && !tick.lit && place <= hover && !isNoThinking(efforts[place]?.id ?? '') ? '' : undefined}
              data-dim={previewed && tick.lit && place > hover ? '' : undefined}
              style={{ '--at': String(tick.at), '--wait': String(sweeping ? waits[i] ?? 0 : 0) } as CSSProperties}
            />
          )
        })}
      </div>
      <div
        ref={group}
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className={css.track}
        onKeyDown={onKeyDown}
        onPointerLeave={() => { setHover(null) }}
      >
        <span
          className={css.thumb}
          aria-hidden="true"
          data-on={index < 0 ? undefined : ''}
          style={{ '--place': String(chosen), '--count': String(Math.max(1, efforts.length)) } as CSSProperties}
        />
        {efforts.map((effort, i) => (
          <button
            key={effort.id}
            type="button"
            role="radio"
            aria-checked={i === index}
            tabIndex={i === chosen ? 0 : -1}
            className={clsx(css.segment, i === index && css.segmentOn)}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse' && canHover()) setHover(i) }}
            onClick={() => { if (i !== index) onChange(effort.id) }}
          >
            <span className={css.segmentLabel}>{effort.name}</span>
          </button>
        ))}
      </div>
      {note === undefined || note === '' ? null : <p className={css.effortNote}>{note}</p>}
    </div>
  )
}

/** Props of one model's row. */
interface RowProps {
  id: string
  entry: CatalogueEntry
  /** Name the provider on the row: in a search and among the recent picks, where no heading does. */
  tagged: boolean
  /** The one row Tab reaches (the arrows move from there). */
  tabbable: boolean
  onPick: () => void
  t: Translate<VestaComposerKey>
}

/**
 * One model to switch to: its name and badge, a glyph when the catalogue says it can think, its provider as a quiet
 * tag, and its description on a second line when it has one. The name is the button's accessible name, the rest its
 * description.
 * @param props - row props.
 * @returns the row's button.
 */
function ModelRow({ id, entry, tagged, tabbable, onPick, t }: RowProps) {
  const { model, group } = entry
  const badge = badgeText(model.badge)
  const thinks = canThink(model)
  const described = model.description !== undefined && model.description !== ''
  return (
    <button
      type="button"
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-provider${thinks ? ` ${id}-can` : ''}${described ? ` ${id}-note` : ''}`}
      tabIndex={tabbable ? 0 : -1}
      className={css.row}
      data-vesta-model=""
      data-name={model.name}
      onClick={onPick}
    >
      <span className={css.rowText}>
        <span className={css.rowLine}>
          <span id={`${id}-name`} className={css.rowName}>{model.name}</span>
          {badge === undefined ? null : <Badge tone={BADGE_TONES[model.badge?.tone ?? 'neutral']}>{badge}</Badge>}
          {thinks ? <span id={`${id}-can`} className={css.glyph} role="img" aria-label={t('model.thinks')} title={t('model.thinks')}><Icon name="lightbulb" /></span> : null}
        </span>
        {described ? <span id={`${id}-note`} className={css.rowNote}>{model.description}</span> : null}
      </span>
      {/* Under its provider's heading the row need not repeat it; its description still says it to a screen reader. */}
      <span id={`${id}-provider`} className={clsx(css.provider, css.tag)} hidden={!tagged}>{group.name}</span>
    </button>
  )
}
