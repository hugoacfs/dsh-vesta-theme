/**
 * The model behind the composer's menus (AddMenu.tsx): DSH's suggestion state read as rows, and the one fact DSH's
 * state does not say outright, whether the menu on screen was opened by the + button or by typing `/` or `@`.
 */
import type { Observable, TriggerCandidate, TriggerController, TriggerGroup, TriggerMenuState } from '../dsh.ts'

/** DSH's source of commands (the + menu's rows and the `/` list's first group). */
export const COMMAND_SOURCE = 'command'
/** DSH's own command that opens the device's file chooser. */
export const FILE_COMMAND = 'file'
/** The sources whose rows are typed with a slash. */
const SLASH_SOURCES: readonly string[] = [COMMAND_SOURCE, 'skill']

/** One row of a menu: a candidate and where DSH keeps it (`pick(source, index)`). */
export interface MenuRow {
  key: string
  source: string
  index: number
  item: TriggerCandidate
  /** The heading this row sits under, when its list is in parts. */
  section: string | undefined
  /** False while DSH is still loading this row's source after a new keystroke: shown, not yet pickable. */
  ready: boolean
}

/**
 * DSH's groups as one list of rows, each under its heading: the candidate's own section, else its source's title
 * (unless the source asks for none).
 * @param groups - the menu's groups.
 * @param sourceTitle - a source's title, in the reader's language.
 * @returns the rows in menu order.
 */
export function menuRows(groups: readonly TriggerGroup[], sourceTitle: (source: string) => string): MenuRow[] {
  const rows: MenuRow[] = []
  for (const group of groups) {
    const sectioned = group.items.some(item => item.section !== undefined)
    const title = sectioned || group.showGroupTitle === false ? undefined : sourceTitle(group.source)
    group.items.forEach((item, index) => {
      rows.push({ key: `${group.source}:${String(index)}`, source: group.source, index, item, section: item.section ?? title, ready: group.status === 'ready' })
    })
  }
  return rows
}

/**
 * The sources still loading with nothing to show yet.
 * @param groups - the menu's groups.
 * @returns their names.
 */
export function loadingSources(groups: readonly TriggerGroup[]): string[] {
  return groups.filter(group => group.status === 'pending' && group.items.length === 0).map(group => group.source)
}

/**
 * The row that attaches files: DSH's own File command. The + menu gives it the first place.
 * @param rows - the menu's rows.
 * @returns the row, or undefined when files cannot be added here (no upload access, a read-only chat).
 */
export function attachRow(rows: readonly MenuRow[]): MenuRow | undefined {
  return rows.find(row => row.source === COMMAND_SOURCE && row.item.name === FILE_COMMAND)
}

/**
 * A row's title: its label, or, for a command that has only its typed name (`browser-clear`), that name as words.
 * Other rows (files, folders, chats) keep their name as it is.
 * @param row - the row.
 * @returns the title.
 */
export function rowTitle(row: Pick<MenuRow, 'source' | 'item'>): string {
  const { label, name } = row.item
  if (label !== undefined && label !== '') return label
  if (!SLASH_SOURCES.includes(row.source)) return name
  const words = name.replace(/[-_]+/g, ' ').trim()
  return words === '' ? name : words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * What to type for a command, shown as a quiet tag when the title does not already say it.
 * @param row - the row.
 * @returns `/name`, or undefined for rows that are not typed commands or whose title is the name.
 */
export function rowTyped(row: Pick<MenuRow, 'source' | 'item'>): string | undefined {
  if (!SLASH_SOURCES.includes(row.source)) return undefined
  return rowTitle(row).toLowerCase() === row.item.name.toLowerCase() ? undefined : `/${row.item.name}`
}

/**
 * The rows a search leaves: every word of the query must be in the row's title, typed name or description.
 * @param rows - the rows.
 * @param query - what was typed.
 * @returns the matching rows, in order; all of them for an empty query.
 */
export function filterRows(rows: readonly MenuRow[], query: string): MenuRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(word => word !== '')
  if (words.length === 0) return [...rows]
  return rows.filter((row) => {
    const text = `${rowTitle(row)} ${row.item.name} ${row.item.description ?? ''}`.toLowerCase()
    return words.every(word => text.includes(word.replace(/^\//, '')))
  })
}

/**
 * The next row for an arrow key, wrapping at the ends.
 * @param at - the current place, or -1 for none.
 * @param count - how many rows there are.
 * @param key - the key pressed.
 * @returns the new place, or undefined when the key does not move.
 */
export function moveRow(at: number, count: number, key: string): number | undefined {
  if (count === 0) return undefined
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  if (key === 'ArrowDown') return at < 0 ? 0 : (at + 1) % count
  if (key === 'ArrowUp') return at < 0 ? count - 1 : (at - 1 + count) % count
  return undefined
}

const trackers = new WeakMap<TriggerController, Observable<boolean>>()

/**
 * Whether the menu on screen is the + menu (opened by the + button) rather than the `/` or `@` list.
 *
 * DSH names the source the + button opened in `launcher`, but only until the composer next reads its text, which is
 * at once (the button also focuses the editor); the menu stays open after. So the answer is kept here: the menu state
 * that follows a launch carries one `hit` object for as long as that menu stands, and a typed list always brings a new
 * one. The watch starts when it is first asked for and lives as long as the controller.
 * @param controller - one chat's menu controller.
 * @returns true while the + menu is open. Always false on a DSH without `launcher`.
 */
export function addMenuOpen(controller: TriggerController): Observable<boolean> {
  const known = trackers.get(controller)
  if (known !== undefined) return known
  const { menu, launcher } = controller
  let launched: TriggerMenuState['hit'] = null
  let armed = false
  let before: TriggerMenuState['hit'] = null
  if (launcher !== undefined) {
    launcher.subscribe(() => {
      if (launcher.getSnapshot() === null) return
      armed = true
      before = menu.getSnapshot().hit
    })
    menu.subscribe(() => {
      const state = menu.getSnapshot()
      if (armed && state.open && state.hit !== null && state.hit !== before) {
        launched = state.hit
        armed = false
      } else if (!state.open && !armed) {
        launched = null
      }
    })
    // Already launched when first asked (the view mounts with the menu open).
    if (launcher.getSnapshot() !== null && menu.getSnapshot().open) launched = menu.getSnapshot().hit
  }
  const tracker: Observable<boolean> = {
    getSnapshot: () => {
      const state = menu.getSnapshot()
      return launched !== null && state.open && state.hit === launched
    },
    subscribe: listener => menu.subscribe(listener),
  }
  trackers.set(controller, tracker)
  return tracker
}
