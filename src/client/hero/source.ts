/**
 * The new-chat screen's data: where the new chat is (the top level or a folder) and the chats, jobs and tasks there.
 * DSH's sessions and workspaces are required; its jobs service and schedule catalogue are optional, and without them
 * their cards are simply left out.
 */
import type { JobsService, Observable, ScheduleEntry, SessionsService, WorkspacesService } from '../dsh.ts'
import { chatRows, fixedWorkspace, type SessionRow, type WorkspaceState } from '../chats/model.ts'
import type { HomeChat, HomeJob, HomeTask } from './home.ts'

/** Where the new chat is. */
export type HomeScope = { kind: 'top' } | { kind: 'folder'; id: string; title: string; count: number }

/** What the screen draws from (before the cards are chosen). */
export interface HomeData {
  scope: HomeScope
  chats: readonly HomeChat[]
  jobs: readonly HomeJob[]
  tasks: readonly HomeTask[]
  /** The chats whose jobs to follow while the screen shows (the latest few in scope). */
  watch: readonly string[]
  /** Whether DSH's jobs service is there to follow them. */
  jobsOn: boolean
  /** The starter suggestions from the settings, when set (else the screen's own). */
  starters?: readonly HomeStarter[] | undefined
}

/** One starter suggestion as the screen draws it. */
export interface HomeStarter {
  /** The card's title, and the text that goes into the composer. */
  text: string
  /** One line under the title. */
  description?: string | undefined
  /** The name of one of the theme's icons (checked where it is drawn). */
  icon?: string | undefined
}

/** A starter as the settings hold it: the prompt alone (every list saved before the cards), or with its description and icon. */
export type StarterSetting = string | { text?: unknown; description?: unknown; icon?: unknown }

/** The settings the scope depends on (the theme's folders). */
export interface HomeSettings { hideWorkspaces?: boolean; workspace?: string; folders?: boolean; starters?: readonly StarterSetting[] }

/** How many starter suggestions the screen shows at most. */
export const MAX_STARTERS = 4

const line = (value: unknown): string | undefined => typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

/**
 * Read the starters setting: plain prompts and described ones alike.
 * @param list - the setting's value.
 * @returns up to four starters, blanks dropped; nothing when the setting is not a list.
 */
export function homeStarters(list: unknown): HomeStarter[] | undefined {
  if (!Array.isArray(list)) return undefined
  const starters: HomeStarter[] = []
  for (const entry of list as readonly unknown[]) {
    if (typeof entry === 'string') {
      const text = line(entry)
      if (text !== undefined) starters.push({ text })
    } else if (typeof entry === 'object' && entry !== null) {
      const { text, description, icon } = entry as { text?: unknown; description?: unknown; icon?: unknown }
      const title = line(text)
      if (title !== undefined) starters.push({ text: title, description: line(description), icon: line(icon) })
    }
  }
  return starters.slice(0, MAX_STARTERS)
}

/** How many of the latest chats in scope have their jobs followed. */
export const WATCHED_CHATS = 8

/**
 * Decide the scope and gather what is in it.
 * @param input - DSH's lists and the theme's settings.
 * @param input.sessions - DSH's session list.
 * @param input.workspaces - DSH's workspace state.
 * @param input.settings - the theme's folder settings.
 * @param input.jobRows - DSH's job rows per chat (empty without the jobs service).
 * @param input.schedule - DSH's scheduled tasks (empty without the schedule plugin).
 * @param input.jobsOn - whether DSH's jobs service is there.
 * @returns the screen's data.
 */
export function homeData(input: {
  sessions: { ids: readonly string[]; byId: Readonly<Record<string, SessionRow>> }
  workspaces: WorkspaceState
  settings: HomeSettings
  jobRows: Readonly<Record<string, readonly { id: string; label: string; status: string; startedAt: number }[]>>
  schedule: readonly ScheduleEntry[]
  jobsOn?: boolean
}): HomeData {
  const { sessions, workspaces, settings } = input
  const foldersOn = settings.hideWorkspaces !== false && settings.folders !== false
  const root = foldersOn ? fixedWorkspace(workspaces.items, settings.workspace ?? '') : undefined
  const owner = new Map<string, string>()
  for (const item of workspaces.items) for (const id of item.sessionIds) owner.set(id, item.workspaceId)

  // The folder of the chat on screen (the new chat), when it is one and not the top level.
  const open = sessions.ids.map(id => sessions.byId[id]).find(row => row !== undefined && (row.retainedBy.mainView ?? 0) > 0)
  const openFolder = foldersOn && open !== undefined ? owner.get(open.id) : undefined
  const folder = openFolder !== undefined && openFolder !== root ? workspaces.items.find(item => item.workspaceId === openFolder) : undefined

  const rows = chatRows(sessions, workspaces, true, 'active').filter(row => folder === undefined || row.workspaceId === folder.workspaceId)
  const titles = new Map(workspaces.items.map(item => [item.workspaceId, item.title]))
  const chats: HomeChat[] = rows.map(row => ({
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt,
    running: row.running,
    folder: folder === undefined && foldersOn && row.workspaceId !== undefined && row.workspaceId !== root ? titles.get(row.workspaceId) : undefined,
  }))
  const inScope = new Set(chats.map(chat => chat.id))

  const jobs: HomeJob[] = []
  for (const [chatId, list] of Object.entries(input.jobRows)) {
    if (!inScope.has(chatId)) continue
    for (const job of list) if (job.status === 'running') jobs.push({ id: job.id, label: job.label, chatId, startedAt: job.startedAt })
  }

  const folderPath = folder?.path?.replace(/\/+$/, '')
  const tasks: HomeTask[] = []
  for (const entry of input.schedule) {
    if (entry.status !== 'active' || entry.scheduledAt === undefined) continue
    const at = Date.parse(entry.scheduledAt)
    if (Number.isNaN(at)) continue
    const chatId = entry.target.sessionId !== undefined && sessions.byId[entry.target.sessionId] !== undefined ? entry.target.sessionId : undefined
    if (folder !== undefined) {
      const here = chatId !== undefined ? inScope.has(chatId) : entry.target.create?.cwd?.replace(/\/+$/, '') === folderPath
      if (!here) continue
    }
    tasks.push({ id: entry.id, title: entry.title, at, repeat: entry.kind, chatId })
  }

  const scope: HomeScope = folder === undefined ? { kind: 'top' } : { kind: 'folder', id: folder.workspaceId, title: folder.title, count: rows.length }
  const watch = [...chats].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, WATCHED_CHATS).map(chat => chat.id)
  const starters = homeStarters(settings.starters)
  return { scope, chats, jobs, tasks, watch, jobsOn: input.jobsOn === true, starters }
}

/**
 * The live source: recomputed when DSH's lists, the settings, the jobs or the tasks change.
 * @param deps - DSH's services and the settings.
 * @param deps.sessions - DSH's sessions service.
 * @param deps.workspaces - DSH's workspaces service.
 * @param deps.settings - the theme's settings, observable.
 * @param deps.jobs - DSH's jobs, once its service appears.
 * @param deps.schedule - the scheduled tasks, observable.
 * @returns the screen's data, observable.
 */
export function homeSource(deps: {
  sessions: SessionsService
  workspaces: WorkspacesService
  settings: Observable<HomeSettings>
  jobs: Observable<JobsService | undefined>
  schedule: Observable<readonly ScheduleEntry[]>
}): Observable<HomeData> {
  let cached: HomeData | undefined
  const derive = (): HomeData => homeData({
    sessions: deps.sessions.list.getSnapshot(),
    workspaces: deps.workspaces.list.getSnapshot(),
    settings: deps.settings.getSnapshot(),
    jobRows: deps.jobs.getSnapshot()?.state.getSnapshot().rows ?? {},
    schedule: deps.schedule.getSnapshot(),
    jobsOn: deps.jobs.getSnapshot() !== undefined,
  })
  return {
    getSnapshot: () => cached ??= derive(),
    subscribe: (listener) => {
      const changed = (): void => { cached = undefined; listener() }
      let offJobs: (() => void) | undefined
      const followJobs = (): void => { offJobs?.(); offJobs = deps.jobs.getSnapshot()?.state.subscribe(changed); changed() }
      const offs = [deps.sessions.list.subscribe(changed), deps.workspaces.list.subscribe(changed), deps.settings.subscribe(changed), deps.schedule.subscribe(changed), deps.jobs.subscribe(followJobs)]
      offJobs = deps.jobs.getSnapshot()?.state.subscribe(changed)
      return () => { for (const off of offs) off(); offJobs?.() }
    },
  }
}
