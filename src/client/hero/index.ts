/**
 * Registers the new-chat screen: the hero frame (mark, date, greeting or folder, the Now strip or starter suggestions)
 * and the theme's mark in DSH's headline. The cards need DSH's sessions and workspaces; its jobs service and schedule
 * catalogue add their cards when present (see source.ts).
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigForm, JobsService, LayoutService, Observable, RemoteService, ScheduleEntry, SessionsService, UiWorkspaceService, WorkspacesService } from '../dsh.ts'
import type { BrandData } from '../chats/ChatList.tsx'
import { HeroFrame, HeroMark, type HeroInjected } from './Hero.tsx'
import { homeSource, type HomeData, type HomeSettings } from './source.ts'
import { en } from './locales.ts'
import { HOME_CARDS_SLOT } from './extra.tsx'

/** DSH's main-panel id of its Automation tasks (ui-schedule). */
export const TASKS_PANEL = 'schedules'

/** A value others can watch, set from here. */
function box<T>(initial: T): Observable<T> & { set: (next: T) => void } {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    set: (next) => { if (next === value) return; value = next; for (const listener of [...listeners]) listener() },
  }
}

/**
 * A stand-in observable that follows whichever source is current (none until DSH's services appear).
 * @returns the observable and its setter.
 */
function relay<T>(): Observable<T | null> & { attach: (source: Observable<T> | undefined) => void } {
  let source: Observable<T> | undefined
  const entries = new Set<{ listener: () => void; off: (() => void) | undefined }>()
  return {
    getSnapshot: () => source?.getSnapshot() ?? null,
    subscribe: (listener) => {
      const entry = { listener, off: source?.subscribe(listener) }
      entries.add(entry)
      return () => { entry.off?.(); entries.delete(entry) }
    },
    attach: (next) => {
      source = next
      for (const entry of entries) { entry.off?.(); entry.off = next?.subscribe(entry.listener); entry.listener() }
    },
  }
}

interface HomeContext extends Context {
  sessions: SessionsService
  workspaces: WorkspacesService
  uiWorkspace: UiWorkspaceService
  layout: LayoutService
}

/**
 * Install the new-chat screen.
 * @param ctx - the client context.
 * @param brand - the brand (its mark stands in for DSH's).
 * @param settings - the theme's settings (folders decide the screen's scope).
 */
export function applyHero(ctx: Context, brand: Observable<BrandData>, settings: ConfigForm<HomeSettings>): void {
  ctx.effect(() => ctx.locale.register('vesta-hero', { en, zh: en }), 'vesta-theme: empty-chat copy')

  const EMPTY: HomeSettings = {}
  const settingsSource: Observable<HomeSettings> = { getSnapshot: () => settings.getSnapshot().value ?? EMPTY, subscribe: listener => settings.subscribe(listener) }
  const jobs = box<JobsService | undefined>(undefined)
  const schedule = box<readonly ScheduleEntry[]>([])
  const home = relay<HomeData>()
  let actions: Pick<HeroInjected, 'open' | 'openTasks'> = { open: () => {}, openTasks: () => {} }

  // Optional: background jobs (job-controller). Gone again when the service goes.
  ctx.inject(['jobs'], (scope) => {
    jobs.set((scope as Context & { jobs: JobsService }).jobs)
    scope.effect(() => () => { jobs.set(undefined) }, 'vesta-theme: new-chat jobs')
  })
  // Optional: scheduled tasks (ui-schedule's catalogue), re-read when the Host says they changed. A refused read (no
  // access, an older harness) leaves the task cards out.
  ctx.inject(['remote'], (scope) => {
    const remote = (scope as Context & { remote: RemoteService }).remote
    const catalog = remote.schedule?.catalog.bind(remote.schedule)
    if (catalog === undefined) return
    let live = true
    const read = async (): Promise<void> => {
      try {
        const result = await catalog()
        if (live && result.ok && Array.isArray(result.value)) schedule.set(result.value)
      } catch { /* the cards go without tasks */ }
    }
    void read()
    const off = remote.$on('schedule/changed', () => { void read() })
    scope.effect(() => () => { live = false; off(); schedule.set([]) }, 'vesta-theme: new-chat tasks')
  })
  ctx.inject(['sessions', 'workspaces', 'uiWorkspace', 'layout'], (scope) => {
    const dsh = scope as HomeContext
    home.attach(homeSource({ sessions: dsh.sessions, workspaces: dsh.workspaces, settings: settingsSource, jobs, schedule }))
    actions = { open: (id) => { dsh.uiWorkspace.openSession(id) }, openTasks: () => { dsh.layout.selectPanel(TASKS_PANEL) } }
    scope.effect(() => () => { home.attach(undefined); actions = { open: () => {}, openTasks: () => {} } }, 'vesta-theme: new-chat data')
  })

  const watchJobs = (chatIds: readonly string[]): (() => void) => {
    const service = jobs.getSnapshot()
    if (service === undefined) return () => {}
    const offs = chatIds.map(id => service.watchRows(id))
    return () => { for (const off of offs) off() }
  }
  const injected = (): HeroInjected => ({
    hooks: { brand, home },
    open: (id) => { actions.open(id) },
    openTasks: () => { actions.openTasks() },
    watchJobs,
  })
  ctx.slots.inject('conversation.hero.frame', () => ctx.slots.register({
    name: 'conversation.hero.frame', id: 'vesta-hero', locale: 'vesta-hero', inject: injected,
    // Other plugins' cards on the screen (see extra.tsx and the README's "New-chat cards").
    children: { [HOME_CARDS_SLOT]: { kind: 'list', scope: 'root' } },
  }, HeroFrame))
  // Below another plugin's mark for the same slot (priority 0): the theme's stands in for it.
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({ name: 'conversation.hero.brand.mark', priority: -1, inject: injected }, HeroMark))
}
