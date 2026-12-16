/**
 * The composer's menus, drawn by the theme from DSH's own menu state: what the + button opens, and the lists that
 * follow a typed `/` or `@`. DSH keeps everything that makes them work (which rows there are, the search as you type,
 * the arrow keys in the editor, what a pick does); this file only draws them and sends presses back.
 *
 * - **The + menu** is a panel in the model picker's family (the kit's sheet: a 320px widget anchored to the + on wide
 *   screens, a bottom sheet for the thumb on the phone). Attaching files, the common case, is the first thing in it
 *   and has the focus, so it is + then Enter, or two taps. Under it a search field (past {@link SEARCH_AFTER} rows)
 *   and every command DSH and other plugins offer, each with its glyph, its one line and what to type for it.
 *   Keys: Up and Down move through the parts and the rows, Home and End go to the list's ends, Enter picks, typing
 *   searches, Escape closes (the sheet's).
 * - **The `/` and `@` lists** stay above the composer while you type (the focus never leaves the editor, so the keys
 *   are DSH's): dense rows with the same glyphs, a folder's path as breadcrumbs, a folder's arrow always in sight,
 *   placeholders while a source loads, and the keys in a foot line where there is a keyboard.
 */
import clsx from 'clsx'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { SelectorHook, Translate, TriggerCandidate, TriggerCrumb, TriggerMenuState } from '../dsh.ts'
import { Icon, Sheet, type IconName } from '../kit/index.ts'
import { attachRow, filterRows, loadingSources, menuRows, moveRow, rowTitle, rowTyped, type MenuRow } from './add-menu.ts'
import type { VestaAddKey } from './add-locales.ts'
import { SEARCH_AFTER } from './model-catalogue.ts'
import { pickerPanelClass, usePickerLayout, type PickerLayout } from './ModelPicker.tsx'
import picker from './ModelPicker.module.css'
import css from './AddMenu.module.css'

/** How long the + menu waits for its rows before it opens without them, in ms. */
const OPEN_WAIT_MS = 160

/** DSH's reference glyphs in the kit's icons. */
const REFERENCE_ICONS: Readonly<Record<string, IconName>> = { file: 'file-text', folder: 'folder', session: 'chat-circle' }

/** The + button: DSH's launcher, the one list button that stands right before the composer's hidden file input. */
export const ADD_BUTTON = 'button[aria-haspopup="listbox"]:has(+ input[type="file"])'

/**
 * Whether this is a touch screen: the + menu then opens without moving the focus to a control (no ring nobody asked
 * for) and gives it back to the + button, not the editor (no keyboard nobody asked for).
 * @returns true for a coarse pointer.
 */
function touchScreen(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

/**
 * A row's glyph: DSH's own icon for the row (the icon pack draws it), the kit's for a file, folder or chat, and for a
 * command that brings none (another plugin's) the kit's command glyph, so every row starts on the same column.
 * @param props - the candidate, and the glyph to use when it has none.
 * @returns the glyph in its box.
 */
function RowIcon({ item, fallback }: { item: TriggerCandidate; fallback: IconName }) {
  const { icon: Glyph } = item
  return (
    <span className={css.icon} aria-hidden="true">
      {Glyph === undefined
        ? <Icon name={fallback} />
        : typeof Glyph === 'string' ? <Icon name={REFERENCE_ICONS[Glyph] ?? fallback} /> : <Glyph size={16} />}
    </span>
  )
}

/**
 * The glyph a row without an icon of its own takes.
 * @param row - the row.
 * @returns a command glyph for typed commands, a file for anything else.
 */
function fallbackIcon(row: MenuRow): IconName {
  return rowTyped(row) !== undefined || row.item.icon === undefined && row.source !== 'reference' ? 'terminal-window' : 'file-text'
}

// ── The + menu ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Props of the + menu's panel. */
export interface AddPanelProps {
  /** Every row DSH offers (`menuRows`). */
  rows: readonly MenuRow[]
  /** True while DSH is still fetching the rows. */
  loading: boolean
  layout: PickerLayout
  /** Put the focus on the first action on open: not on touch screens. */
  autoFocus: boolean
  pick: (row: MenuRow) => void
  t: Translate<VestaAddKey>
}

/**
 * The + menu's content: attach first, then the search field and the commands.
 * @param props - panel props.
 * @returns the panel.
 */
export function AddPanel({ rows, loading, layout, autoFocus, pick, t }: AddPanelProps) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const attach = attachRow(rows)
  const commands = useMemo(() => rows.filter(row => row !== attach), [rows, attach])
  const searchable = commands.length > SEARCH_AFTER
  const searching = searchable && query.trim() !== ''
  const shown = searching ? filterRows(commands, query) : commands
  // While searching, attaching stays only if it matches: Enter then takes what was typed, never a surprise.
  const attachShown = attach !== undefined && (!searching || filterRows([attach], query).length > 0 || t('add.attach').toLowerCase().includes(query.trim().toLowerCase()))

  const stops = (): HTMLElement[] => [...(root.current?.querySelectorAll<HTMLElement>('[data-vesta-add-row]') ?? [])]

  // On open, and again when the rows arrive: the focus on the first action, unless it is already inside.
  const ready = rows.length > 0
  useEffect(() => {
    if (!autoFocus || !ready) return undefined
    // After the sheet has taken the focus itself (kit/Sheet.tsx).
    const timer = window.setTimeout(() => {
      if (root.current === null || root.current.contains(document.activeElement)) return
      stops()[0]?.focus({ preventScroll: true })
    }, 0)
    return () => { window.clearTimeout(timer) }
  }, [autoFocus, ready])

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement
    const inSearch = target === search.current
    const all = stops()
    const at = all.indexOf(target)
    if (inSearch && event.key === 'Enter') {
      // Enter takes the best match; with nothing typed it does nothing.
      event.preventDefault()
      if (searching) all[0]?.click()
      return
    }
    // Typing searches: the letter goes into the search field.
    if (!inSearch && search.current !== null && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      setQuery(value => value + event.key)
      search.current.focus()
      return
    }
    if (inSearch && (event.key === 'Home' || event.key === 'End')) return
    // The parts from top to bottom: attach, the search field, the commands.
    const order: HTMLElement[] = [...all.filter(el => el.dataset.vestaAddRow === 'attach'), ...(search.current === null ? [] : [search.current]), ...all.filter(el => el.dataset.vestaAddRow !== 'attach')]
    const next = moveRow(order.indexOf(inSearch ? search.current as HTMLElement : target), order.length, event.key)
    if (next === undefined || (at < 0 && !inSearch)) return
    event.preventDefault()
    order[next]?.focus()
  }

  let section: string | undefined
  return (
    <div ref={root} className={clsx(picker.picker, css.add)} data-vesta-add-menu={layout} onKeyDown={onKeyDown}>
      {attach !== undefined && attachShown ? (
        <div className={css.attachBand}>
          <button
            type="button"
            className={css.attach}
            data-vesta-add-row="attach"
            aria-labelledby={`${id}-attach-name`}
            aria-describedby={`${id}-attach-hint`}
            onClick={() => { pick(attach) }}
          >
            <span className={css.tile} aria-hidden="true"><Icon name="paperclip" /></span>
            <span className={css.attachText}>
              <span id={`${id}-attach-name`} className={css.attachName}>{t('add.attach')}</span>
              <span id={`${id}-attach-hint`} className={css.note}>{t(layout === 'sheet' || touchScreen() ? 'add.attach.touch' : 'add.attach.pointer')}</span>
            </span>
          </button>
        </div>
      ) : null}
      {searchable ? (
        <div className={picker.searchBand}>
          <label className={picker.search}>
            <Icon name="magnifying-glass" className={picker.searchIcon} />
            <input
              ref={search}
              type="search"
              value={query}
              placeholder={t('add.search')}
              aria-label={t('add.search')}
              aria-controls={`${id}-list`}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => { setQuery(event.target.value) }}
            />
          </label>
        </div>
      ) : null}
      <div id={`${id}-list`} className={clsx(picker.list, css.commands)} role="group" aria-label={t('add.commands')}>
        {loading && rows.length === 0 ? <Skeleton label={t('add.loading')} /> : null}
        {searching && shown.length === 0 && !attachShown ? <p className={css.status} role="status">{t('add.noMatch', { query: query.trim() })}</p> : null}
        {shown.map((row, place) => {
          const heading = row.section !== section && !searching ? row.section : undefined
          section = row.section
          const typed = rowTyped(row) ?? `/${row.item.name}`
          const described = row.item.description !== undefined && row.item.description !== ''
          return (
            <div key={row.key} className={css.entry}>
              {heading === undefined ? null : <div className={clsx(picker.overline, css.heading)} aria-hidden="true">{heading}</div>}
              <button
                type="button"
                className={css.row}
                data-vesta-add-row={row.item.name}
                aria-labelledby={`${id}-${row.key}-name`}
                aria-describedby={described ? `${id}-${row.key}-note` : undefined}
                // One Tab stop for the list; the arrows move from there.
                tabIndex={place === 0 ? 0 : -1}
                onClick={() => { pick(row) }}
              >
                <RowIcon item={row.item} fallback="terminal-window" />
                <span className={css.text}>
                  <span className={css.line}>
                    <span id={`${id}-${row.key}-name`} className={css.name}>{rowTitle(row)}</span>
                    <span className={css.typed} aria-hidden="true">{typed}</span>
                  </span>
                  {described ? <span id={`${id}-${row.key}-note`} className={css.note}>{row.item.description}</span> : null}
                </span>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Placeholder rows while a source loads.
 * @param props - the accessible name of the wait.
 * @returns two quiet bars.
 */
function Skeleton({ label }: { label: string }) {
  return (
    <div className={css.skeleton} role="status" aria-label={label}>
      <span className={css.bar} style={{ '--bar': '32%' } as CSSProperties} />
      <span className={css.bar} style={{ '--bar': '48%' } as CSSProperties} />
    </div>
  )
}

// ── The / and @ lists ─────────────────────────────────────────────────────────────────────────────────────────────

/** The tallest the list gets, and the least it keeps when the window is short (three rows), in px. */
const LIST_MAX = 400
const LIST_MIN = 132
/** The gap kept above the list (under the window's top edge, or the on-screen keyboard's visible area), in px. */
const LIST_TOP_GAP = 12

/** Props of the typed lists. */
export interface SuggestionListProps {
  state: TriggerMenuState
  crumbs: ReadonlyMap<string, readonly TriggerCrumb[]>
  sourceTitle: (source: string) => string
  pick: (source: string, index: number, action?: 'pick' | 'drill') => void
  pickCrumb: (source: string, index: number) => void
  hover: (source: string, index: number) => void
  dismiss: () => void
  t: Translate<VestaAddKey>
}

/**
 * The list above the composer while `/` or `@` is being typed. The editor keeps the focus (DSH moves the highlight
 * with the arrow keys and picks on Enter), so presses here are taken on mouse-down and never move it.
 * @param props - list props.
 * @returns the list.
 */
export function SuggestionList({ state, crumbs, sourceTitle, pick, pickCrumb, hover, dismiss, t }: SuggestionListProps) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const rows = menuRows(state.groups, sourceTitle)
  const loading = loadingSources(state.groups)
  const { highlight } = state
  const activeKey = highlight === null ? undefined : `${highlight.source}:${String(highlight.index)}`
  const trails = state.groups.flatMap((group) => {
    const trail = crumbs.get(group.source)
    return trail === undefined || trail.length === 0 ? [] : [{ source: group.source, trail }]
  })
  const drills = rows.some(row => row.item.drill === true)
  const [maxHeight, setMaxHeight] = useState(LIST_MAX)

  // The list grows upwards from the composer: it keeps to the room above it (less while a phone's keyboard is up).
  useLayoutEffect(() => {
    const measure = (): void => {
      const box = root.current?.closest('[data-composer-card]')?.getBoundingClientRect()
      if (box === undefined) return
      const top = window.visualViewport?.offsetTop ?? 0
      setMaxHeight(Math.round(Math.max(LIST_MIN, Math.min(LIST_MAX, box.top - top - LIST_TOP_GAP * 2))))
    }
    measure()
    window.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('resize', measure)
    return () => { window.removeEventListener('resize', measure); window.visualViewport?.removeEventListener('resize', measure) }
  }, [rows.length])

  // The arrow keys move the highlight from the editor, so nothing scrolls the row into view but this.
  useEffect(() => {
    if (activeKey === undefined) return
    const row = root.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (typeof row?.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
  }, [activeKey])

  // A press outside the list and outside the composer closes it (a press in the composer is the editor's business).
  useEffect(() => {
    const onDown = (event: PointerEvent): void => {
      if (!(event.target instanceof Node) || root.current === null) return
      if (root.current.contains(event.target) || root.current.closest('[data-composer-card]')?.contains(event.target) === true) return
      dismiss()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => { document.removeEventListener('pointerdown', onDown, true) }
  }, [dismiss])

  let section: string | undefined
  return (
    <div ref={root} className={css.list} data-vesta-trigger-menu={state.hit?.trigger ?? ''} style={{ maxHeight }}>
      {trails.map(({ source, trail }) => (
        <nav key={source} className={css.crumbs} aria-label={t('menu.path')}>
          {trail.map((crumb, index) => (
            <span key={`${String(index)}:${crumb.value}`} className={css.crumbStep}>
              {index > 0 ? <Icon name="caret-right" className={css.crumbArrow} /> : null}
              <button
                type="button"
                className={css.crumb}
                aria-current={crumb.current === true ? 'location' : undefined}
                disabled={crumb.current === true}
                onMouseDown={(event) => { event.preventDefault(); pickCrumb(source, index) }}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </nav>
      ))}
      <div
        className={css.viewport}
        role="listbox"
        aria-label={t('menu.suggestions')}
        aria-activedescendant={activeKey === undefined ? undefined : `${id}-${activeKey}`}
      >
        {rows.map((row) => {
          const heading = row.section !== section ? row.section : undefined
          section = row.section
          const active = row.key === activeKey
          const typed = rowTyped(row)
          const described = row.item.description !== undefined && row.item.description !== ''
          return (
            <div key={row.key} className={css.entry} role="presentation">
              {heading === undefined ? null : <div className={clsx(picker.overline, css.heading)} role="presentation">{heading}</div>}
              <div
                id={`${id}-${row.key}`}
                role="option"
                aria-selected={active}
                aria-disabled={row.ready ? undefined : true}
                className={css.option}
                data-source={row.source}
                // Mouse-down, not click: the editor keeps the focus, and the pick runs before anything blurs.
                onMouseDown={(event) => { event.preventDefault(); pick(row.source, row.index) }}
                // Real pointer movement only: rows scrolling under a resting pointer must not take the highlight.
                onMouseMove={active ? undefined : () => { hover(row.source, row.index) }}
              >
                <RowIcon item={row.item} fallback={fallbackIcon(row)} />
                <span className={css.text}>
                  <span className={css.line}>
                    <span className={css.name}>{rowTitle(row)}</span>
                    {typed === undefined ? null : <span className={css.typed}>{typed}</span>}
                  </span>
                  {described ? <span className={css.note}>{row.item.description}</span> : null}
                </span>
                {row.item.drill === true ? (
                  <span
                    role="button"
                    aria-label={t('menu.openFolder', { name: rowTitle(row) })}
                    title={t('menu.openFolder', { name: rowTitle(row) })}
                    className={css.drill}
                    onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); pick(row.source, row.index, 'drill') }}
                  >
                    <Icon name="caret-right" />
                  </span>
                ) : null}
              </div>
            </div>
          )
        })}
        {loading.map(source => <Skeleton key={source} label={t('menu.loading')} />)}
      </div>
      <div className={css.keys} aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd>{t('menu.keys.move')}</span>
        <span><kbd>↵</kbd>{t('menu.keys.pick')}</span>
        {drills ? <span><kbd>Tab</kbd>{t('menu.keys.open')}</span> : null}
        <span><kbd>Esc</kbd>{t('menu.keys.close')}</span>
      </div>
    </div>
  )
}

// ── The seat ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the composer part injects into the menus (index.ts). */
export interface ComposerMenusInjected {
  hooks: {
    triggerMenu: { getSnapshot(): TriggerMenuState; subscribe(listener: () => void): () => void }
    triggerHeaders: { getSnapshot(): ReadonlyMap<string, readonly TriggerCrumb[]>; subscribe(listener: () => void): () => void }
    addOpen: { getSnapshot(): boolean; subscribe(listener: () => void): () => void }
  }
  pick: (source: string, index: number, action?: 'pick' | 'drill') => void
  pickCrumb: (source: string, index: number) => void
  hover: (source: string, index: number) => void
  dismiss: () => void
  /** A source's title in DSH's own words ("Commands", "Skills"). */
  sourceTitle: (source: string) => string
}

/** Props of the menus as DSH's renderer hands them. */
export interface ComposerMenusProps extends Omit<ComposerMenusInjected, 'hooks'> {
  useTriggerMenu: SelectorHook<TriggerMenuState>
  useTriggerHeaders: SelectorHook<ReadonlyMap<string, readonly TriggerCrumb[]>>
  useAddOpen: SelectorHook<boolean>
  t: Translate<VestaAddKey>
}

/**
 * The composer's menus in DSH's overlay seat, in place of DSH's own list: the + menu when the + button opened it, the
 * typed list otherwise.
 * @param props - the menu's state and its actions.
 * @returns the menus.
 */
export function ComposerMenus({ useTriggerMenu, useTriggerHeaders, useAddOpen, pick, pickCrumb, hover, dismiss, sourceTitle, t }: ComposerMenusProps) {
  const state = useTriggerMenu(value => value)
  const crumbs = useTriggerHeaders(value => value)
  const added = useAddOpen(value => value)
  const host = useRef<HTMLSpanElement>(null)
  const [button, setButton] = useState<HTMLElement | null>(null)
  const layout = usePickerLayout()
  // The sheet keeps its last rows while it leaves (DSH empties the menu the moment it closes).
  const last = useRef<{ rows: MenuRow[]; loading: boolean }>({ rows: [], loading: false })
  if (added) last.current = { rows: menuRows(state.groups, sourceTitle), loading: loadingSources(state.groups).length > 0 }
  const { rows, loading } = last.current

  // Before the sheet opens and notes where the focus was: on a touch screen that is the + button, not the editor DSH
  // focused to read its caret, so closing the sheet does not raise the keyboard.
  useLayoutEffect(() => {
    const found = host.current?.closest('[data-composer-card]')?.querySelector<HTMLElement>(ADD_BUTTON) ?? null
    setButton(found)
    if (added && found !== null && touchScreen()) found.focus({ preventScroll: true })
  }, [added])

  // The sheet opens with its rows: DSH loads the commands as the chat opens, so they are there within a frame, and a
  // sheet that knows its length opens at its resting height. If they are slow it opens anyway and shows the wait.
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    if (!added) { setWaited(false); return undefined }
    const timer = window.setTimeout(() => { setWaited(true) }, OPEN_WAIT_MS)
    return () => { window.clearTimeout(timer) }
  }, [added])
  const open = added && (rows.length > 0 || !loading || waited)

  const searchable = rows.filter(row => row !== attachRow(rows)).length > SEARCH_AFTER
  return (
    <>
      <span ref={host} hidden data-vesta-add-open={added ? '' : undefined} />
      <Sheet
        open={open}
        onClose={dismiss}
        title={t('add.title')}
        anchor={button}
        detents={layout === 'sheet' && searchable ? ['medium', 'large'] : undefined}
        className={clsx(pickerPanelClass(searchable), css.panel)}
      >
        <AddPanel
          rows={rows}
          loading={loading}
          layout={layout}
          autoFocus={!touchScreen()}
          pick={(row) => { pick(row.source, row.index) }}
          t={t}
        />
      </Sheet>
      {state.open && !added
        ? <SuggestionList state={state} crumbs={crumbs} sourceTitle={sourceTitle} pick={pick} pickCrumb={pickCrumb} hover={hover} dismiss={dismiss} t={t} />
        : null}
    </>
  )
}
