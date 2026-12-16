/**
 * The chat list's model: which chats show, in which groups, from DSH's session list and workspace state. Pure, so it
 * can be checked without a harness.
 *
 * Shown: every chat that is not a subagent's own session and not an untouched blank chat (a new chat is
 * not listed until its first message; the New chat button marks it instead, see {@link newChatOpen}), and, by the list's view, not archived (Active, the default), archived or not (All), or only archived
 * (Archived). Groups, in order: Pinned (most recently pinned first; archiving clears a pin), then by last activity:
 * Today, Yesterday, Previous 7 days, Earlier; or, with grouping off, one list. The view's sort orders the chats inside
 * each group (most recent, oldest first, or title A–Z), and oldest first also turns the date groups round. A search
 * keeps the chats whose title contains it, in one "Results" group, in the view's sort.
 */

/** What the list shows, how it sorts and whether it groups by date (the list's view options, kept per browser). */
export interface ChatView {
  show: 'active' | 'all' | 'archived'
  sort: 'recent' | 'oldest' | 'title'
  group: boolean
}

/** The view the list starts with, and the one the view button marks as unchanged. */
export const DEFAULT_VIEW: ChatView = { show: 'active', sort: 'recent', group: true }

/**
 * Read a stored view, falling back field by field to the default.
 * @param value - what was stored (parsed JSON), or anything else.
 * @returns a complete view.
 */
export function parseView(value: unknown): ChatView {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof ChatView, unknown>>
  return {
    show: v.show === 'all' || v.show === 'archived' ? v.show : DEFAULT_VIEW.show,
    sort: v.sort === 'oldest' || v.sort === 'title' ? v.sort : DEFAULT_VIEW.sort,
    group: typeof v.group === 'boolean' ? v.group : DEFAULT_VIEW.group,
  }
}

/**
 * Whether a view differs from the default.
 * @param view - the view.
 * @returns true when any option is changed.
 */
export function isDefaultView(view: ChatView): boolean {
  return view.show === DEFAULT_VIEW.show && view.sort === DEFAULT_VIEW.sort && view.group === DEFAULT_VIEW.group
}

/**
 * The fixed workspace new chats start in while workspaces are hidden: the one at the configured folder path, else the
 * first one made (DSH's own default workspace). Not the one holding most chats: on a new install a folder's first chat
 * would make that folder the top level.
 * @param items - DSH's workspaces.
 * @param path - the configured folder path, or empty.
 * @returns the workspace's id, or undefined when there is none yet (DSH then makes its default one).
 */
export function fixedWorkspace(items: readonly { workspaceId: string; path?: string; createdAt?: string | number; sessionIds: readonly string[] }[], path: string): string | undefined {
  const wanted = path.trim().replace(/\/+$/, '')
  if (wanted !== '') {
    const match = items.find(item => item.path?.replace(/\/+$/, '') === wanted)
    if (match !== undefined) return match.workspaceId
  }
  const made = (item: { createdAt?: string | number }): number => item.createdAt === undefined ? Infinity : new Date(item.createdAt).getTime()
  return [...items].sort((a, b) => {
    const [first, second] = [made(a), made(b)]
    return first === second ? b.sessionIds.length - a.sessionIds.length : first - second
  })[0]?.workspaceId
}

/** One chat as DSH's session list holds it (`ctx.sessions.list`), as far as the list reads it. */
export interface SessionRow {
  id: string
  displayTitle: string
  /** The durable title; absent until the chat has been titled (DSH's displayTitle then falls back to the folder name). */
  title?: string | undefined
  running: boolean
  blank: boolean
  updatedAt: number
  origin?: 'subagent' | undefined
  retainedBy: { mainView?: number }
}

/** The workspace state the list reads (`ctx.workspaces.list`). */
export interface WorkspaceState {
  items: readonly { workspaceId: string; title: string; path?: string; sessionIds: readonly string[] }[]
  pinnedSessionIds: readonly string[]
  archivedSessionIds: readonly string[]
}

/** A chat as the list shows it. */
export interface ChatRow {
  id: string
  title: string
  updatedAt: number
  running: boolean
  pinned: boolean
  current: boolean
  /** Archived: shown dimmed, it cannot be opened until it is restored. */
  archived: boolean
  /** Never titled: shown as "Untitled chat" (its `title` is empty), not under DSH's folder-name fallback. */
  untitled: boolean
  /** The workspace's title, for a chat outside the main workspace (the one holding most chats). */
  workspace?: string | undefined
  /** The id of the workspace the chat belongs to; absent for a chat in none. */
  workspaceId?: string | undefined
}

/** Group ids, in display order. */
export type GroupId = 'pinned' | 'today' | 'yesterday' | 'week' | 'earlier' | 'all' | 'results'

/** One group of rows. */
export interface ChatGroup {
  id: GroupId
  rows: ChatRow[]
}

/** How many rows the Earlier group shows before "Show more" is tapped. */
export const EARLIER_FIRST = 5
/** How many more rows each "Show more" adds to the Earlier group. */
export const EARLIER_PAGE = 30

/**
 * Build the visible chats.
 * @param sessions - DSH's session list (`byId` and its order).
 * @param workspaces - DSH's workspace state.
 * @param showWorkspaces - whether rows outside the main workspace name it (off while workspaces are hidden).
 * @param show - which chats by archive state: not archived, all, or only archived.
 * @returns the rows, newest activity first.
 */
export function chatRows(sessions: { ids: readonly string[]; byId: Readonly<Record<string, SessionRow>> }, workspaces: WorkspaceState, showWorkspaces = true, show: ChatView['show'] = 'active'): ChatRow[] {
  const archived = new Set(workspaces.archivedSessionIds)
  const pinned = new Set(workspaces.pinnedSessionIds)
  const owner = new Map<string, { workspaceId: string; title: string }>()
  for (const item of workspaces.items) for (const id of item.sessionIds) owner.set(id, item)
  // The workspace holding most chats is the main one; only chats elsewhere name their workspace.
  const main = [...workspaces.items].sort((a, b) => b.sessionIds.length - a.sessionIds.length)[0]?.workspaceId
  const rows: ChatRow[] = []
  for (const id of sessions.ids) {
    const row = sessions.byId[id]
    if (row === undefined || row.origin === 'subagent') continue
    const isArchived = archived.has(id)
    if (show === 'active' ? isArchived : show === 'archived' ? !isArchived : false) continue
    if (row.blank) continue
    const current = (row.retainedBy.mainView ?? 0) > 0
    const untitled = row.title === undefined || row.title.trim() === ''
    rows.push({
      id,
      title: untitled ? '' : row.displayTitle,
      updatedAt: row.updatedAt,
      running: row.running,
      pinned: !isArchived && pinned.has(id),
      current,
      archived: isArchived,
      untitled,
      workspace: !showWorkspaces || owner.get(id)?.workspaceId === main ? undefined : owner.get(id)?.title,
      workspaceId: owner.get(id)?.workspaceId,
    })
  }
  return rows.sort((a, b) => b.updatedAt - a.updatedAt)
}

/**
 * Whether the main view shows a new chat: an untouched blank chat is open, or no chat is (DSH's empty start). The list
 * does not show that chat; the New chat button shows as the place you are instead.
 * @param sessions - DSH's session list.
 * @returns true while on a new chat.
 */
export function newChatOpen(sessions: { ids: readonly string[]; byId: Readonly<Record<string, SessionRow>> }): boolean {
  const open = sessions.ids.map(id => sessions.byId[id]).find(row => row !== undefined && (row.retainedBy.mainView ?? 0) > 0)
  return open === undefined || open.blank
}

/**
 * Start of the local day containing `time`.
 * @param time - epoch milliseconds.
 * @returns epoch milliseconds of that day's midnight.
 */
function dayStart(time: number): number {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/**
 * Group the rows.
 * @param rows - rows from {@link chatRows}.
 * @param pinnedOrder - DSH's pin order (most recently pinned first).
 * @param now - the current time.
 * @param query - search text; empty for none.
 * @param view - sort and grouping (the archive filter is applied by {@link chatRows}).
 * @returns the non-empty groups, in display order.
 */
export function groupChats(rows: readonly ChatRow[], pinnedOrder: readonly string[], now: number, query = '', view: Pick<ChatView, 'sort' | 'group'> = DEFAULT_VIEW): ChatGroup[] {
  const sorted = sortRows(rows, view.sort)
  const needle = query.trim().toLocaleLowerCase()
  if (needle !== '') {
    const results = sorted.filter(row => row.title.toLocaleLowerCase().includes(needle))
    return results.length === 0 ? [] : [{ id: 'results', rows: results }]
  }
  const byId = new Map(rows.map(row => [row.id, row]))
  const pinnedRows = pinnedOrder.flatMap(id => { const row = byId.get(id); return row?.pinned === true ? [row] : [] })
  const rest = sorted.filter(row => !row.pinned)
  if (!view.group) {
    return ([['pinned', pinnedRows], ['all', rest]] as const)
      .filter(([, list]) => list.length > 0)
      .map(([id, list]) => ({ id, rows: [...list] }))
  }
  const today = dayStart(now)
  const yesterday = today - 86_400_000
  const week = today - 7 * 86_400_000
  const groups: Record<GroupId, ChatRow[]> = { pinned: [], today: [], yesterday: [], week: [], earlier: [], all: [], results: [] }
  for (const row of rest) {
    const id: GroupId = row.updatedAt >= today ? 'today' : row.updatedAt >= yesterday ? 'yesterday' : row.updatedAt >= week ? 'week' : 'earlier'
    groups[id].push(row)
  }
  groups.pinned = pinnedRows
  const dates = ['today', 'yesterday', 'week', 'earlier'] as const
  return (['pinned', ...(view.sort === 'oldest' ? [...dates].reverse() : dates)] as const)
    .filter(id => groups[id].length > 0)
    .map(id => ({ id, rows: groups[id] }))
}

/**
 * Keep the rows the view's archive filter shows.
 * @param rows - rows built with every archive state (`chatRows(…, 'all')`).
 * @param show - not archived, all, or only archived.
 * @returns the kept rows, in their order.
 */
export function showRows(rows: readonly ChatRow[], show: ChatView['show']): ChatRow[] {
  return show === 'all' ? [...rows] : rows.filter(row => row.archived === (show === 'archived'))
}

/**
 * Sort rows by the view's order; ties keep the newest first.
 * @param rows - the rows.
 * @param sort - most recent, oldest first, or title A–Z.
 * @returns a sorted copy.
 */
export function sortRows(rows: readonly ChatRow[], sort: ChatView['sort']): ChatRow[] {
  const recent = (a: ChatRow, b: ChatRow): number => b.updatedAt - a.updatedAt
  if (sort === 'oldest') return [...rows].sort((a, b) => a.updatedAt - b.updatedAt)
  if (sort === 'title') {
    // Untitled chats (empty titles) after the titled ones.
    return [...rows].sort((a, b) => Number(a.untitled) - Number(b.untitled)
      || a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }) || recent(a, b))
  }
  return [...rows].sort(recent)
}

/** The one date format of the theme's lists (DESIGN-DIRECTION §3, "Today 09:12 / Fri / 29 Nov"): day before month, 24-hour clock. */
const DATE_LOCALE = 'en-GB'

/**
 * The time shown on a row: the clock time today ("09:12"), the weekday within the last week ("Fri"), else the date
 * ("29 Nov", with the year when it is not this year's: "29 Nov 2025").
 * @param time - the chat's last activity.
 * @param now - the current time.
 * @returns short text.
 */
export function rowTime(time: number, now: number): string {
  const date = new Date(time)
  if (time >= dayStart(now)) return date.toLocaleTimeString(DATE_LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  if (time >= dayStart(now) - 6 * 86_400_000) return date.toLocaleDateString(DATE_LOCALE, { weekday: 'short' })
  const thisYear = date.getFullYear() === new Date(now).getFullYear()
  return date.toLocaleDateString(DATE_LOCALE, thisYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

// ── Folders ─────────────────────────────────────────────────────────────────────────────────────────────────────────
//
// Folders. While
// workspaces are hidden and folders are on, the fixed workspace is the list's top level and is never named; every other
// DSH workspace is a folder, one level deep. A folder is a DSH workspace: a directory on the server, its chats the
// ones that run there.

/** A folder as the list shows it. */
export interface FolderRow {
  id: string
  title: string
  /** Its chats that are not archived. */
  count: number
  /** A chat in it is working. */
  running: boolean
}

/**
 * The folders: every workspace except the top-level one, in DSH's order.
 * @param workspaces - DSH's workspace state.
 * @param rootId - the top-level (fixed) workspace.
 * @param rows - every chat row (`chatRows(…, 'all')`), for the counts and the working mark.
 * @returns the folders.
 */
export function folderRows(workspaces: Pick<WorkspaceState, 'items'>, rootId: string | undefined, rows: readonly ChatRow[]): FolderRow[] {
  return workspaces.items.filter(item => item.workspaceId !== rootId).map((item) => {
    const own = rows.filter(row => row.workspaceId === item.workspaceId && !row.archived)
    return { id: item.workspaceId, title: item.title, count: own.length, running: own.some(row => row.running) }
  })
}

/**
 * The chats one level of the list shows.
 * At the top level: the top-level workspace's chats, chats in no workspace, and pinned chats from any folder (pins stay
 * global); a search, or the archived view, covers every folder. Inside a folder: that folder's chats.
 * @param rows - every chat row.
 * @param level - the open folder, or null for the top level.
 * @param rootId - the top-level workspace.
 * @param everywhere - search or archive: the top level then lists every folder's chats.
 * @returns the level's rows, in their order.
 */
export function levelRows(rows: readonly ChatRow[], level: string | null, rootId: string | undefined, everywhere = false): ChatRow[] {
  if (level !== null) return rows.filter(row => row.workspaceId === level)
  if (everywhere) return [...rows]
  return rows.filter(row => row.workspaceId === undefined || row.workspaceId === rootId || row.pinned)
}

/**
 * The directory name for a new folder: the typed name as one safe path segment (no separators, no leading dots, no
 * control characters, at most 64 characters); "Folder" when nothing is left.
 * @param title - what was typed.
 * @returns the directory name.
 */
export function folderDirName(title: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = title.replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().replace(/^[.\s-]+/, '').slice(0, 64).trim()
  return cleaned === '' ? 'Folder' : cleaned
}

/**
 * A free directory name under the top-level folder: the name, else the name with " 2", " 3"… when taken.
 * @param name - the wanted name (from {@link folderDirName}).
 * @param taken - the paths of every workspace.
 * @param root - the top-level folder's path.
 * @returns the name to create.
 */
export function freeDirName(name: string, taken: readonly string[], root: string): string {
  const used = new Set(taken.map(path => path.replace(/\/+$/, '')))
  const base = root.replace(/\/+$/, '')
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? name : `${name} ${n}`
    if (!used.has(`${base}/${candidate}`)) return candidate
  }
}

