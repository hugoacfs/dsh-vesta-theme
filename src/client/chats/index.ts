/**
 * The chat list part: the theme's own list in the frame's `sidebar` region, standing in for DSH's sidebar plugin
 * (`ui-sidebar`, switched off by the bundle's patch). It re-declares the seats it renders, so what DSH's plugins put
 * there still appears, in the list's own places: the Settings entry (`sidebar.settings`), footer actions
 * (`sidebar.footer.action`) and the panels' entries (`sidebar.panellist`, shown as shortcuts or in the More sheet).
 *
 * Chats come from DSH's public client services: `sessions` (titles, activity, running state), `workspaces` (pins,
 * archive) and `uiWorkspace` (open, new, pin, archive, restore), the same services DSH's own chat plugins call. If they are not
 * there, the part stays off and is reported; the frame keeps working.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { Compat } from '../compat.ts'
import type { ConfigForm, ContextMenus, LayoutService, Observable, SessionsService, UiWorkspaceService, WorkspacesService } from '../dsh.ts'
import { CHOOSE_FOLDER, ChatList, SettingsTrigger, type ArchiveResult, type BrandData, type ChatListData, type ChatListInjected, type FolderActions, type PanelEntry } from './ChatList.tsx'
import { FolderCrumb, type FolderCrumbInjected } from './FolderCrumb.tsx'
import { LeadingControls, type LeadingControlsInjected } from './LeadingControls.tsx'
import type { FrameLink } from '../frame/link.ts'
import { chatRows, fixedWorkspace, folderDirName, folderRows, freeDirName, newChatOpen } from './model.ts'
import { en } from './locales.ts'
import { registerHeaderActions } from './header-actions.ts'

/** The seats the list declares and renders, as DSH's sidebar declares them (DSH 0.2.2-rc.5). */
export const LIST_SEATS = {
  'sidebar.settings': { kind: 'single', scope: 'root' },
  'sidebar.footer.action': { kind: 'list', scope: 'root' },
  'sidebar.panellist': { kind: 'list', scope: 'root' },
  // DSH's folder pickers fill this (the native chooser in the desktop app, the in-page browser on the web); the list
  // opens it for "Add an existing folder…".
  'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' },
} as const

/** The services the list needs. */
const SERVICES = ['sessions', 'workspaces', 'uiWorkspace', 'layout'] as const

/** Where the open folder is kept: per browser tab, so a reload returns to it. */
export const LEVEL_KEY = 'vesta-theme:chat-level'

/** The context once those services are there. */
interface ChatsContext extends Context {
  sessions: SessionsService
  workspaces: WorkspacesService
  uiWorkspace: UiWorkspaceService
  layout: LayoutService
}

/**
 * Combine observables into one derived observable that keeps its identity between changes.
 * @param sources - the observables it reads.
 * @param derive - the derivation.
 * @returns the derived observable.
 */
function derived<T>(sources: readonly Observable<unknown>[], derive: () => T): Observable<T> {
  let cached: T | undefined
  let stale = true
  return {
    getSnapshot: () => {
      if (stale) { cached = derive(); stale = false }
      return cached as T
    },
    subscribe: (listener) => {
      const offs = sources.map(source => source.subscribe(() => { stale = true; listener() }))
      return () => { for (const off of offs) off() }
    },
  }
}

/**
 * Install the chat list.
 * @param ctx - the theme's context.
 * @param compat - the compatibility module.
 * @param brand - the theme's brand (name, badge, mark).
 * @param settings - the theme's settings (hidden workspaces and the fixed one).
 * @param link - the link to the frame (the folder its phone back button names; whether the sidebar is open).
 */
export function applyChats(ctx: Context, compat: Compat, brand: Observable<BrandData>, settings: ConfigForm<{ hideWorkspaces: boolean; workspace: string; folders: boolean; existingFolders: boolean; localIcon: string }>, link?: FrameLink): void {
  const hidden = (): boolean => settings.getSnapshot().value?.hideWorkspaces !== false
  // Folders: while workspaces are hidden, the fixed workspace is the top level and every other one is a folder.
  const foldersOn = (): boolean => hidden() && settings.getSnapshot().value?.folders !== false
  ctx.effect(() => ctx.locale.register('vesta-chats', { en, zh: en }), 'vesta-theme: chat list copy')
  let ready = false
  const timer = setTimeout(() => {
    if (!ready) compat.report('chat list', `DSH's ${SERVICES.join(', ')} services did not all appear; DSH's own sidebar stays.`)
  }, 8000)
  ctx.effect(() => () => { clearTimeout(timer) }, 'vesta-theme: chat list timer')

  // The open chat's Pin, Rename and Archive under the chat header's ⋯ (DSH's own chat actions; see header-actions.ts).
  // Optional: without DSH's menus service the header's menu stays DSH's.
  ctx.inject(['contextMenus', 'sessions', 'workspaces'], (scope) => {
    const dsh = scope as Context & { contextMenus?: ContextMenus; sessions: SessionsService; workspaces: WorkspacesService }
    const menus = dsh.contextMenus
    if (menus === undefined) return
    const titleOf = (id: string): string => dsh.sessions.list.getSnapshot().byId[id]?.displayTitle ?? ''
    dsh.effect(() => registerHeaderActions(menus, titleOf, [dsh.workspaces.list, dsh.sessions.list]), 'vesta-theme: chat actions in the header')
  })

  ctx.inject([...SERVICES], (scope) => {
    ready = true
    const dsh = scope as ChatsContext
    const settingsSource: Observable<null> = { getSnapshot: () => null, subscribe: listener => settings.subscribe(listener) }
    const rootId = (): string | undefined => fixedWorkspace(dsh.workspaces.list.getSnapshot().items, settings.getSnapshot().value?.workspace ?? '')

    // The open folder (null: the top level), kept per browser tab.
    let level: string | null = null
    try { level = sessionStorage.getItem(LEVEL_KEY) } catch { /* storage refused: the list starts at the top level */ }
    const levelListeners = new Set<() => void>()
    const levelSource: Observable<string | null> = {
      getSnapshot: () => level,
      subscribe: (listener) => { levelListeners.add(listener); return () => { levelListeners.delete(listener) } },
    }
    const setLevel = (next: string | null): void => {
      if (next === level) return
      level = next
      try { if (next === null) sessionStorage.removeItem(LEVEL_KEY); else sessionStorage.setItem(LEVEL_KEY, next) } catch { /* storage refused: the level lasts this page */ }
      for (const listener of [...levelListeners]) listener()
    }

    const chats = derived<ChatListData>([dsh.sessions.list, dsh.workspaces.list, settingsSource], () => {
      const workspaces = dsh.workspaces.list.getSnapshot()
      // Every archive state: the list's own view (kept per browser) picks which it shows.
      const sessions = dsh.sessions.list.getSnapshot()
      const rows = chatRows(sessions, workspaces, !hidden() || foldersOn(), 'all')
      // The native app's switch: This Mac's icon (the `localIcon` setting).
      const localIcon = settings.getSnapshot().value?.localIcon === 'desktop' ? 'desktop' as const : 'laptop' as const
      if (!foldersOn()) return { rows, pinned: workspaces.pinnedSessionIds, newChatOpen: newChatOpen(sessions), localIcon }
      const root = rootId()
      // Inside the top level chats name no workspace; a folder's chats name their folder (seen in search and Pinned).
      const named = rows.map(row => row.workspaceId === root ? { ...row, workspace: undefined } : row)
      return {
        rows: named, pinned: workspaces.pinnedSessionIds, newChatOpen: newChatOpen(sessions), folders: folderRows(workspaces, root, rows), rootId: root,
        existingFolders: settings.getSnapshot().value?.existingFolders === true, localIcon,
      }
    })
    // While workspaces are hidden every new chat starts in the open folder, else the fixed workspace; otherwise DSH picks
    // (the current chat's workspace, else the most recent one).
    const newChat = (): void => {
      if (!hidden()) { dsh.uiWorkspace.startSession(); return }
      const folder = foldersOn() && level !== null && dsh.workspaces.list.getSnapshot().items.some(item => item.workspaceId === level) ? level : undefined
      dsh.uiWorkspace.startSession(folder ?? rootId())
    }
    // The frame's keyboard command (⌘⇧O) starts a chat the same way.
    if (link !== undefined) link.newChat = newChat

    // Folder management, where the harness offers it: DSH's workspace registry and, to make a folder's directory,
    // its folder picker. Without them the folders still show and open, but cannot be changed here.
    const workspacesApi = dsh.workspaces
    const folderActions = (): FolderActions => {
      const { create, rename, delete: remove } = workspacesApi
      const makeDirectory = dsh.uiWorkspace.createDirectory?.bind(dsh.uiWorkspace)
      return {
        create: create === undefined || rename === undefined || makeDirectory === undefined ? undefined : async (title: string) => {
          try {
            const items = workspacesApi.list.getSnapshot().items
            const root = items.find(item => item.workspaceId === rootId())
            if (root === undefined) return null
            const name = freeDirName(folderDirName(title), items.map(item => item.path), root.path)
            let path: string
            try { path = await makeDirectory(root.path, name) } catch (error) {
              // The harness has the system's folder chooser instead, which makes no directories for a page.
              if ((error as { rpcError?: { code?: unknown } } | null)?.rpcError?.code === 'directory-picker/unavailable') return CHOOSE_FOLDER
              throw error
            }
            const made = await create.call(workspacesApi, { path })
            const wanted = title.trim()
            if (wanted !== '' && made.title !== wanted) await rename.call(workspacesApi, made.workspaceId, wanted)
            return made.workspaceId
          } catch { return null }
        },
        rename: rename === undefined ? undefined : async (id: string, title: string) => {
          try { await rename.call(workspacesApi, id, title); return true } catch { return false }
        },
        // Its chats are archived first (stopping any that work), then the folder's registration is removed: DSH never
        // deletes its directory, files or chats.
        remove: remove === undefined ? undefined : async (id: string) => {
          try {
            const state = workspacesApi.list.getSnapshot()
            const archived = new Set(state.archivedSessionIds)
            const own = state.items.find(item => item.workspaceId === id)?.sessionIds ?? []
            for (const sessionId of own) if (!archived.has(sessionId)) await dsh.uiWorkspace.archiveSession(sessionId, { stopActivity: true })
            await remove.call(workspacesApi, id)
            if (level === id) setLevel(null)
            return true
          } catch { return false }
        },
        newChatIn: (id: string) => { dsh.uiWorkspace.startSession(id) },
        // A folder already on the computer (`existingFolders`, for a harness whose files are the user's own, such as the
        // desktop app's local mode): registered as it is. One already registered just opens.
        // Offered only while the list's data says `existingFolders` (read there, live, not here: these actions are built
        // once, possibly before the settings have arrived).
        addExisting: create === undefined ? undefined : async (path: string) => {
          try {
            const known = workspacesApi.list.getSnapshot().items.find(item => item.path === path)
            if (known !== undefined) return known.workspaceId
            return (await create.call(workspacesApi, { path })).workspaceId
          } catch { return null }
        },
      }
    }
    // The phone's back button, on a chat, names the folder the list is in (the screen it returns to).
    if (link !== undefined) {
      const pushBackTitle = (): void => {
        link.setBackTitle(level === null ? null : chats.getSnapshot().folders?.find(item => item.id === level)?.title ?? null)
      }
      dsh.effect(() => {
        const off = chats.subscribe(pushBackTitle)
        levelListeners.add(pushBackTitle)
        pushBackTitle()
        return () => { off(); levelListeners.delete(pushBackTitle); link.setBackTitle(null) }
      }, 'vesta-theme: the back button names the folder')
    }
    // The chat header's folder crumb opens the folder in the list, showing the sidebar if it is closed.
    const openFolder = (id: string): void => {
      setLevel(id)
      if (link !== undefined && !link.sidebarOpen()) dsh.layout.toggleSidebar()
    }

    const panelSource: Observable<null> = { getSnapshot: () => null, subscribe: listener => dsh.slots.subscribe('sidebar.panellist', listener) }
    const panels = derived<readonly PanelEntry[]>([panelSource], () => dsh.slots.entriesOfSlot('sidebar.panellist')
      .map(({ options }) => ({
        id: options.id ?? '',
        order: options.order ?? 0,
        label: typeof options.label === 'function' ? options.label() : options.label ?? options.id ?? '',
      }))
      .filter(entry => entry.id !== '')
      .sort((a, b) => a.order - b.order)
      .map(({ id, label }) => ({ id, label })))

    const archive = async (id: string, stopWork: boolean): Promise<ArchiveResult> => {
      try {
        await dsh.uiWorkspace.archiveSession(id, stopWork ? { stopActivity: true } : undefined)
        return 'archived'
      } catch (error) {
        const code = (error as { rpcError?: { code?: string } } | null)?.rpcError?.code
        return code === 'workspace/session-active' ? 'working' : 'failed'
      }
    }
    const injected = (): ChatListInjected => ({
      hooks: { chats, panels, brand, level: levelSource },
      setLevel,
      folderActions: folderActions(),
      open: (id) => { dsh.uiWorkspace.openSession(id) },
      newChat,
      setPinned: async (id, pinned) => {
        try {
          await (pinned ? dsh.uiWorkspace.pinSession(id) : dsh.uiWorkspace.unpinSession(id))
          return true
        } catch { return false }
      },
      archive,
      restore: async (id) => {
        try {
          await dsh.uiWorkspace.unarchiveSession(id)
          return true
        } catch { return false }
      },
      rename: async (id, title) => {
        try {
          const result = await dsh.sessions.using(id, { source: 'workspaceOperation' }, reference => reference.binding.session.rename(title))
          return result.ok
        } catch { return false }
      },
      openPanel: (id) => { dsh.layout.selectPanel(id) },
      toggleSidebar: () => { dsh.layout.toggleSidebar() },
    })
    dsh.slots.inject('sidebar', () => dsh.slots.register({
      name: 'sidebar',
      // Below DSH's own sidebar (priority 0), should both be loaded.
      priority: -1,
      locale: 'vesta-chats',
      children: LIST_SEATS,
      inject: injected,
    }, ChatList))
    // Replace the default trigger content inside the Settings shell. A separate launcher can still occupy its seat.
    dsh.slots.inject('settings.trigger', () => dsh.slots.register({
      name: 'settings.trigger',
      priority: -10,
      locale: 'settings',
    }, SettingsTrigger))
    dsh.slots.inject('conversation.header.leading', () => dsh.slots.register({
      name: 'conversation.header.leading',
      // Below anything DSH or another plugin puts there: the seat holds one occupant.
      priority: -1,
      locale: 'vesta-chats',
      inject: (): FolderCrumbInjected => ({ hooks: { chats }, openFolder }),
    }, FolderCrumb))
    dsh.slots.inject('shell.leading', () => dsh.slots.register({
      name: 'shell.leading',
      priority: -1,
      locale: 'vesta-chats',
      inject: (): LeadingControlsInjected => ({ toggleSidebar: () => { dsh.layout.toggleSidebar() }, newChat }),
    }, LeadingControls))
  })
}
