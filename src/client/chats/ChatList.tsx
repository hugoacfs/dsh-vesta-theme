/**
 * The chat list: the theme's own occupant of DSH's `sidebar` region. The first screen on the phone, the sidebar on desktop.
 *
 * Phone: a single centred title in the bar above sticky Search and New chat.
 * Settings is the bar's gear; Tasks and Plugins are quiet rows under the search field, as on desktop; the View options, Archived and DSH's other panels live in the ⋯ sheet.
 *
 * Desktop: the brand row; the large "Chats" title; New chat, a full-width amber button (the accent means "act here");
 * a search field; quiet rows for Tasks and Plugins (plain line icons, no coloured tiles); the chats; DSH's Settings
 * entry and footer actions pinned at the foot. The ⋯ button holds the View options and DSH's other panels.
 *
 * Chats are grouped Pinned / Folders / Today / Yesterday / Previous 7 days / Earlier, each row one line on the list's
 * text line (48px; every row, caption, title and button sits on the icon column at 24 and the text line at 48), the
 * title taking the whole row up to a fixed column for its time (09:12 today, Fri this week, 29 Nov before). Pinned
 * rows carry no pin mark (the section says it), but keep their time. The open chat is a raised, edged row in the
 * neutral selection; a working chat shows the pilot light, a small ember dot that breathes, in the icon column.
 *
 * One actions sheet per chat (pin, rename, archive): a press-and-hold on the phone, the ⋯ button (always drawn after
 * the time on desktop, quiet until the row is pointed at or focused: nothing shows on hover alone) or a right click on
 * desktop; the phone's swipe keeps Pin and Archive at hand.
 * The View sheet chooses what shows (active, all, or archived chats), the sort (most recent, oldest first, title A–Z)
 * and grouping by date; the ⋯ button carries a small mark while the view is changed (kept per browser). Archived chats
 * show dimmed and do not open: a tap, hold or ⋯ offers Restore or Restore and open.
 *
 * Folders: a Folders section between Pinned and
 * the dated groups, its header carrying "+" (New folder), each folder a row that opens rather than expands. Opening
 * one replaces the list with its contents: a back bar ("‹ Chats"), the folder's name, its own New chat and search, and
 * its chats; ⋯ renames or deletes it. The top level never names the workspace it shows.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import type { Observable, RenderProps, SelectorHook, Translate } from '../dsh.ts'
import { Button, Icon, IconButton, ListGroup, ListRow, Segmented, Sheet, pointAnchor, type IconName, type SheetAnchor } from '../kit/index.ts'
import { EARLIER_FIRST, EARLIER_PAGE, groupChats, isDefaultView, levelRows, parseView, rowTime, showRows, type ChatGroup, type ChatRow, type ChatView, type FolderRow } from './model.ts'
import type { VestaChatsKey } from './locales.ts'
import { EdgeSwipe } from '../frame/EdgeSwipe.tsx'
import { ModeRow, nativeBridge, nativePage, useNativeMode } from './ModeSwitch.tsx'
import css from './ChatList.module.css'

/** The list's data: visible chats and DSH's pin order. */
export interface ChatListData {
  rows: readonly ChatRow[]
  pinned: readonly string[]
  /** A new (blank) chat is on screen: it is not listed, and the New chat button shows as the place you are. */
  newChatOpen?: boolean
  /** The folders, when the list shows folders (absent: one flat list). */
  folders?: readonly FolderRow[]
  /** The top-level workspace, never named. */
  rootId?: string | undefined
  /** Offer "Add an existing folder…" (the `existingFolders` setting; with `folderActions.addExisting`). Part of the list's
   * data, not of its actions, so it follows the setting when it arrives or changes after the list has mounted. */
  existingFolders?: boolean
  /** The native app's switch: This Mac's icon (the `localIcon` setting). */
  localIcon?: 'laptop' | 'desktop'
}

/**
 * What making a folder answers when the harness cannot make a directory itself: a DSH on the person's own computer uses
 * the system's folder chooser, where the folder is picked or made by hand.
 */
export const CHOOSE_FOLDER = Symbol('choose the folder')

/** What the list can do with folders, where the harness allows it. */
export interface FolderActions {
  /** Make a folder; resolves its id, null when it could not be made, or {@link CHOOSE_FOLDER}. Absent: folders cannot be made here. */
  create?: ((title: string) => Promise<string | null | typeof CHOOSE_FOLDER>) | undefined
  rename?: ((id: string, title: string) => Promise<boolean>) | undefined
  /** Archive the folder's chats, then remove it; its files stay on the server. */
  remove?: ((id: string) => Promise<boolean>) | undefined
  newChatIn: (id: string) => void
  /** Register a folder that already exists (an absolute path from DSH's folder picker); resolves its id, or null when it
   * could not be added. Absent: only new folders can be made here. */
  addExisting?: ((path: string) => Promise<string | null>) | undefined
}

/**
 * The folder actions' "add an existing folder", when the list's data asks for it.
 * @param data - the list's data.
 * @param actions - the folder actions.
 * @returns the action, or undefined when it is not offered.
 */
export function addExistingOf(data: ChatListData, actions: FolderActions | undefined): FolderActions['addExisting'] {
  return data.existingFolders === true ? actions?.addExisting : undefined
}

/** One of DSH's main panels (from the panels' sidebar entries). */
export interface PanelEntry {
  id: string
  label: string
}

// The ids of the registered DSH sidebar panels promoted to their own quiet rows, on desktop and phone.
const PANEL_ACTIONS = [
  { id: 'schedules', label: 'automationTasks', icon: 'calendar-blank' },
  { id: 'plugins', label: 'pluginsExplorer', icon: 'puzzle-piece' },
] as const

/** Optional themed navigation row for Web entries in `sidebar.footer.action`. */
export interface SidebarNavigationAction {
  label: string
  icon: IconName
  /** Kept for plugins written against earlier versions; every navigation row now draws the same quiet line icon. */
  tone: 'blue' | 'purple'
  current?: boolean
  onClick: () => void
}

export function renderNavigationAction({ label, icon, tone, current, onClick }: SidebarNavigationAction) {
  return (
    <button type="button" className={css.navRow} data-vesta-sidebar-navigation="" data-tone={tone}
      aria-current={current ? 'page' : undefined} onClick={onClick}>
      <Icon name={icon} className={css.navIcon} />{label}
    </button>
  )
}

/** The contents of Harness's own Settings button. The shell owns its label, focus and behavior. */
export function SettingsTrigger({ wide, t }: { wide: boolean; t: Translate<'trigger'> }) {
  return (
    <>
      <span className={css.navIcon} data-vesta-settings-tile=""><Icon name="gear-six" /></span>
      {wide ? <span>{t('trigger')}</span> : null}
    </>
  )
}

/** The theme's brand, from its settings and customisation. */
export interface BrandData {
  name: string
  badge: string
  /** Image source of the mark. */
  mark: string
}

/** Archiving a working chat needs a second, explicit step. */
export type ArchiveResult = 'archived' | 'working' | 'failed'

/** What the chat list's registration injects. */
export interface ChatListInjected {
  hooks: { chats: Observable<ChatListData>; panels: Observable<readonly PanelEntry[]>; brand: Observable<BrandData>; level?: Observable<string | null> }
  /** Open a folder, or the top level (null). */
  setLevel?: (id: string | null) => void
  folderActions?: FolderActions | undefined
  open: (id: string) => void
  newChat: () => void
  setPinned: (id: string, pinned: boolean) => Promise<boolean>
  archive: (id: string, stopWork: boolean) => Promise<ArchiveResult>
  /** Restore an archived chat; false when DSH refused. */
  restore: (id: string) => Promise<boolean>
  rename: (id: string, title: string) => Promise<boolean>
  openPanel: (id: string) => void
  toggleSidebar: () => void
}

/** Props the list receives: the frame's owner props, the renderer's, and the injected face. */
export interface ChatListProps extends RenderProps, Omit<ChatListInjected, 'hooks'> {
  collapsed: boolean
  drawer: boolean
  width: number
  useChats: SelectorHook<ChatListData>
  usePanels: SelectorHook<readonly PanelEntry[]>
  useBrand: SelectorHook<BrandData>
  useLevel?: SelectorHook<string | null>
  t: Translate<VestaChatsKey>
}

const GROUP_LABEL: Record<ChatGroup['id'], VestaChatsKey> = {
  pinned: 'group.pinned', today: 'group.today', yesterday: 'group.yesterday', week: 'group.week', earlier: 'group.earlier', all: 'group.all', results: 'group.results',
}

/** Where the list's view is kept, per browser. */
export const VIEW_KEY = 'vesta-theme:chat-view'

/**
 * The stored view, or the default.
 * @returns the view.
 */
function readView(): ChatView {
  try { return parseView(JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null')) } catch { return parseView(null) }
}

/** Width of the swipe actions behind a row. */
const SWIPE_ACTIONS = 148
/** How long a press is held, without moving, before it opens the row's actions on a touch screen. */
export const LONG_PRESS_MS = 450

/** A row's actions as a sheet or behind the swipe. */
interface RowActions {
  onOpen: (row: ChatRow) => void
  /** Open the row's menu; on wide screens it is a popover at the anchor (⋯, or where a right click landed). */
  onMenu: (row: ChatRow, anchor: SheetAnchor) => void
  onPin: (row: ChatRow) => void
  onArchive: (row: ChatRow) => void
}

/**
 * The pilot light on a row: a small ember dot that breathes while a chat works.
 * @param props - the accessible name.
 * @returns the dot.
 */
function Pilot({ label }: { label: string }) {
  return <span className={css.pilot} data-vesta-pilot="working" role="img" aria-label={label} />
}

/**
 * One chat row; on touch screens it swipes left to show Pin and Archive.
 * @param props - the row, the time base, copy and actions; `inPinned` for a row in the Pinned section (no pin mark: the
 * section says it).
 * @returns the row.
 */
function ChatRowView({ row, now, t, actions, touch, unnamed = false, inPinned = false }: { row: ChatRow; now: number; t: Translate<VestaChatsKey>; actions: RowActions; touch: boolean; unnamed?: boolean; inPinned?: boolean }) {
  const [offset, setOffset] = useState(0)
  const drag = useRef<{ id: number; x0: number; y0: number; base: number; horizontal: boolean | null } | null>(null)
  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | undefined; fired: boolean }>({ timer: undefined, fired: false })
  const open = offset !== 0
  const cancelHold = (): void => { clearTimeout(hold.current.timer); hold.current.timer = undefined }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!touch || e.pointerType === 'mouse') return
    // An archived chat has no swipe actions; a hold still opens its sheet.
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, base: offset, horizontal: null }
    // Press and hold, without moving, opens the row's actions (the phone's way to the menu desktop shows as ⋯).
    hold.current.fired = false
    cancelHold()
    if (!open) {
      const held = e.currentTarget
      hold.current.timer = setTimeout(() => {
        hold.current.timer = undefined
        hold.current.fired = true
        drag.current = null
        navigator.vibrate?.(10)
        actions.onMenu(row, held)
      }, LONG_PRESS_MS)
    }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const dx = e.clientX - d.x0
    if (d.horizontal === null) {
      if (Math.abs(dx) < 8 && Math.abs(e.clientY - d.y0) < 8) return
      cancelHold()
      d.horizontal = Math.abs(dx) > Math.abs(e.clientY - d.y0)
      if (d.horizontal) e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (d.horizontal && !row.archived) setOffset(Math.min(0, Math.max(-SWIPE_ACTIONS - 24, d.base + dx)))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    cancelHold()
    const d = drag.current
    drag.current = null
    if (d?.id !== e.pointerId || !d.horizontal || row.archived) return
    setOffset(offset < -SWIPE_ACTIONS / 2 ? -SWIPE_ACTIONS : 0)
  }

  // Every row shows when it was last active, Pinned too. Only the pin mark is left out in Pinned: the section says it.
  const time = rowTime(row.updatedAt, now)
  return (
    // The swipe actions are only drawn while the row is moved aside, so nothing of them shows round a resting row.
    <div className={css.rowWrap} data-current={row.current || undefined} data-swiped={open || undefined} data-archived={row.archived || undefined} data-untitled={row.untitled || undefined}
      data-running={row.running || undefined}>
      <div className={css.swipeActions} aria-hidden={!open}>
        <button type="button" className={css.swipePin} tabIndex={open ? 0 : -1} onClick={() => { setOffset(0); actions.onPin(row) }}>
          <Icon name="push-pin" />{t(row.pinned ? 'action.unpin' : 'action.pin')}
        </button>
        <button type="button" className={css.swipeArchive} tabIndex={open ? 0 : -1} onClick={() => { setOffset(0); actions.onArchive(row) }}>
          <Icon name="archive" />{t('action.archive')}
        </button>
      </div>
      <div
        className={css.row}
        style={{ transform: `translateX(${offset}px)` }}
        data-swiping={drag.current?.horizontal === true || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { cancelHold(); drag.current = null; setOffset(open ? -SWIPE_ACTIONS : 0) }}
      >
        <button
          type="button"
          className={css.rowMain}
          aria-current={row.current ? 'page' : undefined}
          aria-description={row.archived ? t('row.archived') : undefined}
          onClick={(e) => {
            // The click that ends a press-and-hold belongs to the menu it opened, not to the chat.
            if (hold.current.fired) { hold.current.fired = false; return }
            if (open) setOffset(0)
            else if (row.archived) actions.onMenu(row, e.currentTarget)
            else actions.onOpen(row)
          }}
          onContextMenu={(e) => { e.preventDefault(); if (!hold.current.fired) actions.onMenu(row, pointAnchor(e)) }}
        >
          {/* The icon column: a chat row has no icon of its own; the pilot light shows there while it works. */}
          <span className={css.rowLead}>{row.running ? <Pilot label={t('row.working')} /> : null}</span>
          <span className={css.rowText}>
            <span className={css.rowTitle} title={row.untitled ? undefined : row.title}>{row.untitled ? t('row.untitled') : row.title}</span>
            {row.workspace === undefined || unnamed ? null : <span className={css.rowSub}>{row.workspace}</span>}
          </span>
          <span className={css.rowMeta}>
            {/* A pinned chat seen outside Pinned (a search's results) keeps a small mark beside its time. */}
            {row.pinned && !inPinned ? <Icon name="push-pin" className={css.pin} label={t('row.pinned')} /> : null}
            <span className={css.rowTime}>{time}</span>
          </span>
        </button>
        <IconButton icon="dots-three-outline" label={t('row.actions')} size="small" className={css.rowMenu} onClick={(e) => { actions.onMenu(row, e.currentTarget) }} />
      </div>
    </div>
  )
}

/**
 * Render the chat list.
 * @param props - list props.
 * @returns the list.
 */
export function ChatList(props: ChatListProps) {
  const { drawer: phone, t, renderSlot, useChats, usePanels, useBrand } = props
  const data = useChats(value => value)
  const panels = usePanels(value => value)
  const shortcutPanels = PANEL_ACTIONS.filter(action => panels.some(panel => panel.id === action.id))
  const morePanels = panels.filter(panel => !PANEL_ACTIONS.some(action => action.id === panel.id))
  const brand = useBrand(value => value)
  const [query, setQuery] = useState('')
  const [earlierShown, setEarlierShown] = useState(EARLIER_FIRST)
  const [menuFor, setMenuFor] = useState<ChatRow | null>(null)
  // Every menu of the list opens where it was asked for on wide screens;
  // on the phone each is the bottom sheet.
  const [menuAnchor, setMenuAnchor] = useState<SheetAnchor | null>(null)
  const [renaming, setRenaming] = useState<ChatRow | null>(null)
  const [confirmArchive, setConfirmArchive] = useState<ChatRow | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [view, setView] = useState<ChatView>(readView)
  const [viewOpen, setViewOpen] = useState(false)
  // In a native app's server view the server's settings are not offered (see the foot below).
  const page = useMemo(() => nativePage(), [])
  const bridge = useMemo(() => nativeBridge(), [])
  const serverPage = page === 'server'
  const webNavigation = page === undefined && bridge === undefined && !globalThis.document?.documentElement.hasAttribute('data-platform')
  // The native app's view in use (null in a browser): the brand's look and the badge follow it.
  const [nativeMode] = useNativeMode(bridge)
  // The open folder: the harness's store when it passes one (so New chat elsewhere follows it), else the list's own.
  const [localLevel, setLocalLevel] = useState<string | null>(null)
  const storedLevel = props.useLevel === undefined ? undefined : props.useLevel(value => value)
  const level = storedLevel === undefined ? localLevel : storedLevel
  const setLevel = props.setLevel ?? setLocalLevel
  const [newFolder, setNewFolder] = useState(false)
  // DSH's folder picker, open for "Add an existing folder…", and busy while the picked folder is registered.
  const [picking, setPicking] = useState(false)
  const [adopting, setAdopting] = useState(false)
  // The name typed for a new folder whose place is still to be chosen (CHOOSE_FOLDER).
  const [choosingFor, setChoosingFor] = useState<string | null>(null)
  const [folderMenu, setFolderMenu] = useState(false)
  const [renamingFolder, setRenamingFolder] = useState(false)
  const [deletingFolder, setDeletingFolder] = useState(false)
  // The compact bar offers Settings when DSH's own Settings button is there to press (see the foot).
  const settingsSeat = useRef<HTMLDivElement | null>(null)
  const compactDesktop = webNavigation && !phone
  const [settingsOffered, setSettingsOffered] = useState(false)
  const folders = data.folders
  const folder = folders === undefined || level === null ? undefined : folders.find(f => f.id === level)
  const fa = props.folderActions
  const addExisting = addExistingOf(data, fa)
  const adopt = addExisting ?? (choosingFor === null ? undefined : fa?.addExisting)
  const endPicking = (): void => { setPicking(false); setChoosingFor(null); setNotice(null) }
  // Which way the list moved last: into a folder, or back out (for the slide).
  const lastLevel = useRef<string | undefined>(folder?.id)
  const direction = folder?.id === lastLevel.current ? undefined : folder === undefined ? 'back' : 'in'
  useEffect(() => { lastLevel.current = folder?.id }, [folder?.id])
  const enter = (id: string | null): void => { setQuery(''); setEarlierShown(EARLIER_FIRST); setLevel(id) }
  useEffect(() => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)) } catch { /* private mode: the view lasts this visit */ } }, [view])
  const change = (next: Partial<ChatView>): void => { setView(current => ({ ...current, ...next })) }
  const viewChanged = !isDefaultView(view)
  const title = folder !== undefined ? folder.title : t(view.show === 'archived' ? 'archivedTitle' : 'title')
  const levelRef = useRef<HTMLDivElement | null>(null)
  const now = Date.now()
  const everywhere = query.trim() !== '' || view.show === 'archived'
  const rows = folders === undefined ? data.rows : levelRows(data.rows, folder?.id ?? null, data.rootId, everywhere)
  const groups = useMemo(() => groupChats(showRows(rows, view.show), data.pinned, now, query, view), [rows, data.pinned, query, now, view])
  const canOpenNewFolder = folders !== undefined && (fa?.create !== undefined || addExisting !== undefined)
  // At the top level the Folders section sits between Pinned and the dated groups (not in a search or the archived
  // view); it shows while there are folders, or while one can be made (its header's + is the way to make one).
  const showFolders = folders !== undefined && folder === undefined && !everywhere && (folders.length > 0 || canOpenNewFolder)
  const newChatHere = (): void => { if (folder !== undefined && fa !== undefined) fa.newChatIn(folder.id); else props.newChat() }
  const newChatLabel = folder === undefined ? t('newChat') : t('folder.newChat', { name: folder.title })
  const searchLabel = folder === undefined ? t('search') : t('folder.search', { name: folder.title })
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

  const archive = (row: ChatRow, stopWork: boolean): void => {
    void props.archive(row.id, stopWork).then((result) => {
      if (result === 'working') setConfirmArchive(row)
      else if (result === 'failed') setNotice(t('notice.archiveFailed'))
    })
  }
  const actions: RowActions = {
    onOpen: (row) => { props.open(row.id) },
    onMenu: (row, anchor) => { setMenuAnchor(anchor); setMenuFor(row) },
    onPin: (row) => { void props.setPinned(row.id, !row.pinned).then(ok => { if (!ok) setNotice(t('notice.pinFailed')) }) },
    onArchive: (row) => { archive(row, false) },
  }
  const restore = (row: ChatRow, open: boolean): void => {
    void props.restore(row.id).then((ok) => {
      if (!ok) setNotice(t('notice.restoreFailed'))
      else if (open) props.open(row.id)
    })
  }
  /** DSH's own Settings button in the foot (the theme's gear marks it), if it is drawn. */
  const settingsButton = (): HTMLButtonElement | null =>
    settingsSeat.current?.querySelector('[data-vesta-settings-tile]')?.closest('button') ?? null
  // On desktop ⋯ holds only the View options unless DSH adds panels: then the button opens them at once (no menu of one
  // row) and says so.
  const viewOnly = !phone && morePanels.length === 0
  // With more than one row, wide screens show the menu as a popover under ⋯ (kit Sheet `anchor`), not a centred panel.
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null)
  const openMore = (event: { currentTarget: HTMLElement }): void => {
    setMoreAnchor(event.currentTarget)
    if (viewOnly) { setViewOpen(true); return }
    setMoreOpen(true)
  }
  // The compact bar offers Settings while DSH's own
  // Settings button is drawn in the foot to press.
  useEffect(() => {
    const offered = (phone || compactDesktop) && settingsButton() !== null
    if (offered !== settingsOffered) setSettingsOffered(offered)
  })
  const openSettings = (): void => { settingsButton()?.click() }

  const searchField = (
    <label className={css.search}>
      <Icon name="magnifying-glass" className={css.searchIcon} />
      <input type="search" value={query} placeholder={searchLabel} aria-label={searchLabel} enterKeyHint="search"
        onChange={(event) => { setQuery(event.target.value) }}
        onKeyDown={(event) => { if (event.key === 'Escape' && query !== '') { event.preventDefault(); setQuery('') } }} />
    </label>
  )
  const largeTitle = folder === undefined
    ? <h1 className={css.largeTitle}>{title}</h1>
    : <h1 className={css.folderTitle}>{title}</h1>
  // Keep every plugin mounted once, including Home's deep-link listener.
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const shortcuts = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!phone) setShortcutsOpen(false)
    else if (shortcutsOpen) shortcuts.current?.parentElement?.scrollIntoView?.({ block: 'nearest' })
  }, [phone, shortcutsOpen])
  const composeBand = (
    <div className={css.searchBand}>
      {searchField}
      <IconButton icon="note-pencil" label={newChatLabel} tone="accent" className={css.compose}
        data-vesta-new-chat={compactDesktop ? '' : undefined} onClick={newChatHere} />
    </div>
  )
  const panelLinks = shortcutPanels.map(({ id, label, icon }) => (
    <button key={id} type="button" className={css.navRow} data-vesta-panel-shortcut={id} onClick={() => { props.openPanel(id) }}>
      <Icon name={icon} className={css.navIcon} />{t(label)}
    </button>
  ))
  const foot = (
    <div className={css.foot} data-vesta-chat-foot="" data-shortcuts-open={phone && shortcutsOpen || undefined}
      onClick={event => {
        if (shortcutsOpen && (event.target as Element).closest('[data-slot-item] button')) setShortcutsOpen(false)
      }}
      onKeyDown={event => {
        if (shortcutsOpen && event.key === 'Escape') {
          event.stopPropagation()
          setShortcutsOpen(false)
          shortcuts.current?.focus()
        }
      }}>
      {/* The server's settings change only from the web: in a native app's server view DSH's
          Settings seat is not drawn, and with it go its entry, its window and what ⌘, or a link would open. */}
      {serverPage ? null : <div ref={settingsSeat} className={css.settingsSeat}>{renderSlot('sidebar.settings', { wide: true })}</div>}
      {phone ? (
        <button ref={shortcuts} type="button" className={css.navRow} data-footer-more=""
          aria-expanded={shortcutsOpen} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setShortcutsOpen(open => !open) }}>
          <Icon name="dots-three-outline" className={css.navIcon} />{t('more')}
          <Icon name="caret-down" />
        </button>
      ) : null}
      {compactDesktop ? panelLinks : null}
      {renderSlot('sidebar.footer.action', {
        wide: true,
        ...(webNavigation ? { renderNavigationAction } : {}),
      })}
    </div>
  )

  return (
    <nav className={css.list} data-vesta-chats="" data-compact-desktop={compactDesktop || undefined} data-phone={phone || undefined} aria-label={title}>
      {folder !== undefined ? (
        <header className={css.bar} data-window-drag="" data-folder="">
          <button type="button" className={css.levelBack} aria-label={t('folder.backLabel')} onClick={() => { enter(null) }}>
            <Icon name="caret-left" weight="bold" />{t('folder.back')}
          </button>
          {phone || compactDesktop ? <h1 className={css.barTitle}>{title}</h1> : null}
          <span className={css.barActions} data-vesta-bar-actions="">
            {compactDesktop && settingsOffered ? <IconButton icon="gear-six" aria-haspopup="dialog" label={t('settings')} onClick={openSettings} /> : null}
            {fa?.rename !== undefined || fa?.remove !== undefined
              ? <IconButton icon="dots-three-outline" label={t('folder.actions')} onClick={(e) => { setMenuAnchor(e.currentTarget); setFolderMenu(true) }} />
              : null}
            {phone ? null : <IconButton icon="sidebar-simple" label={t('hideSidebar')} onClick={props.toggleSidebar} />}
          </span>
        </header>
      ) : (
        <header className={css.bar} data-window-drag="">
          {/* In a native app the switch row below says which view is in use; the server's badge (Stage) shows on its view. */}
          <span className={css.brand}>
            <img className={css.mark} src={brand.mark} alt="" />
            <span className={css.brandName}>{brand.name}</span>
            {brand.badge === '' || nativeMode === 'local' ? null : <span className={css.badge}>{brand.badge}</span>}
          </span>
          {phone || compactDesktop ? <h1 className={css.barTitle}>{title}</h1> : null}
          <span className={css.barActions} data-vesta-bar-actions="">
            {settingsOffered ? <IconButton icon="gear-six" aria-haspopup="dialog" label={t('settings')} onClick={openSettings} /> : null}
            <IconButton icon={viewOnly ? 'sliders-horizontal' : 'dots-three-outline'}
              label={t(viewOnly ? viewChanged ? 'view.changed' : 'view.options' : viewChanged ? 'more.viewChanged' : 'more')}
              className={css.moreButton} data-view-changed={viewChanged || undefined} onClick={openMore} />
            {phone ? null : <IconButton icon="sidebar-simple" label={t('hideSidebar')} onClick={props.toggleSidebar} />}
          </span>
        </header>
      )}
      {/* Phone: a swipe from the left edge leaves the folder, as the chat's swipe returns to the list. */}
      {phone && folder !== undefined ? <EdgeSwipe target={levelRef} onBack={() => { enter(null) }} className={css.levelSwipe} /> : null}
      <div ref={levelRef} className={css.level} key={folder?.id ?? 'top'} data-level-move={direction}>
        {compactDesktop ? composeBand : phone ? null : (
          <div className={css.controls}>
            {/* The large title leads the sidebar too, under the brand row. */}
            {largeTitle}
            {folder !== undefined ? null : <ModeRow t={t} localIcon={data.localIcon} />}
            {/* New chat: the sidebar's one prominent action, a full-width amber button. */}
            <button type="button" className={css.newChat} data-vesta-new-chat="" aria-current={data.newChatOpen === true && folder === undefined ? 'page' : undefined}
              onClick={(e) => { if (e.detail > 0) e.currentTarget.blur(); newChatHere() }}>
              <Icon name="note-pencil" weight="bold" className={css.newChatIcon} /><span className={css.newChatLabel}>{newChatLabel}</span>
            </button>
            {searchField}
          </div>
        )}
        <div className={css.scroll} data-vesta-chat-scroll="">
          {phone ? composeBand : null}
          {!compactDesktop && folder === undefined && shortcutPanels.length > 0 ? (
            <div className={css.quietRows}>
              {panelLinks}
            </div>
          ) : null}
          {groups.length === 0 && !showFolders
            ? <p className={css.empty}>{query !== '' ? t('noResults') : view.show === 'archived' ? t('emptyArchived') : folder !== undefined ? t('folder.empty', { name: folder.title }) : t('empty')}</p>
            : groups.flatMap(group => {
              const shown = group.id === 'earlier' ? group.rows.slice(0, earlierShown) : group.rows
              const section = (
                <section key={group.id} className={css.group} aria-labelledby={`vesta-chats-${group.id}`}>
                  <h2 id={`vesta-chats-${group.id}`} className={css.groupLabel}>{t(group.id === 'all' && view.show === 'archived' ? 'archivedTitle' : GROUP_LABEL[group.id])}</h2>
                  {shown.map(row => <ChatRowView key={row.id} row={row} now={now} t={t} actions={actions} touch={touch} unnamed={folder !== undefined} inPinned={group.id === 'pinned'} />)}
                  {group.id === 'earlier' && group.rows.length > earlierShown
                    ? <button type="button" className={css.showMore} onClick={() => { setEarlierShown(n => n + EARLIER_PAGE) }}>{t('showMore')}</button>
                    : null}
                </section>
              )
              // The folders follow Pinned, or lead when nothing is pinned.
              const foldersHere = showFolders && (group.id === 'pinned' || (group === groups[0]))
              if (!foldersHere) return [section]
              const list = <FolderList key="folders" folders={folders ?? []} t={t} onOpen={enter} onNew={canOpenNewFolder ? () => { setNewFolder(true) } : undefined} />
              return group.id === 'pinned' ? [section, list] : [list, section]
            })}
          {showFolders && groups.length === 0
            ? <FolderList folders={folders ?? []} t={t} onOpen={enter} onNew={canOpenNewFolder ? () => { setNewFolder(true) } : undefined} />
            : null}
          {phone ? foot : null}
        </div>
      </div>
      {phone ? null : foot}
      {notice === null ? null : <div className={css.notice} role="status" onClick={() => { setNotice(null) }}>{notice}</div>}

      <Sheet open={menuFor !== null} onClose={() => { setMenuFor(null) }} title={menuFor === null ? undefined : menuFor.untitled ? t('row.untitled') : menuFor.title} label={t('row.actions')} anchor={menuAnchor}>
        {menuFor === null ? null : menuFor.archived ? (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>{t('archived.note')}</p>
            <ListGroup>
              <ListRow icon="chat-circle" title={t('action.restoreOpen')} onClick={() => { restore(menuFor, true); setMenuFor(null) }} />
              <ListRow icon="arrow-counter-clockwise" title={t('action.restore')} onClick={() => { restore(menuFor, false); setMenuFor(null) }} />
            </ListGroup>
          </div>
        ) : (
          // Rows, as every ⋯ menu. Archive is an ordinary row: an archived chat can be restored, so nothing warns.
          <ListGroup>
            <ListRow icon="push-pin" title={t(menuFor.pinned ? 'action.unpin' : 'action.pin')} onClick={() => { actions.onPin(menuFor); setMenuFor(null) }} />
            <ListRow icon="pencil-simple" title={t('action.rename')} onClick={() => { setRenaming(menuFor); setMenuFor(null) }} />
            <ListRow icon="archive" title={t('action.archive')} onClick={() => { archive(menuFor, false); setMenuFor(null) }} />
          </ListGroup>
        )}
      </Sheet>

      <Sheet open={renaming !== null} onClose={() => { setRenaming(null) }} title={t('rename.title')}>
        {renaming === null ? null : (
          <RenameForm
            initial={renaming.title}
            t={t}
            onCancel={() => { setRenaming(null) }}
            onSave={(title) => {
              const row = renaming
              setRenaming(null)
              void props.rename(row.id, title).then(ok => { if (!ok) setNotice(t('notice.renameFailed')) })
            }}
          />
        )}
      </Sheet>

      <Sheet open={confirmArchive !== null} onClose={() => { setConfirmArchive(null) }} title={t('archive.workingTitle')}>
        {confirmArchive === null ? null : (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>{t('archive.working')}</p>
            <Button block tone="destructive" onClick={() => { archive(confirmArchive, true); setConfirmArchive(null) }}>{t('archive.stopAndArchive')}</Button>
            <Button block onClick={() => { setConfirmArchive(null) }}>{t('cancel')}</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={viewOpen} onClose={() => { setViewOpen(false) }} title={t('view')} anchor={moreAnchor}>
        <div className={css.viewOptions}>
          <span className={css.viewLabel}>{t('view.show')}</span>
          <Segmented label={t('view.show')} value={view.show} onChange={(show) => { change({ show }) }}
            segments={[{ id: 'active', label: t('view.active') }, { id: 'all', label: t('view.all') }, { id: 'archived', label: t('view.archived') }]} />
          <span className={css.viewLabel}>{t('view.sort')}</span>
          <Segmented label={t('view.sort')} value={view.sort} onChange={(sort) => { change({ sort }) }}
            segments={[{ id: 'recent', label: t('view.recent') }, { id: 'oldest', label: t('view.oldest') }, { id: 'title', label: t('view.title') }]} />
          <span className={css.viewLabel}>{t('view.group')}</span>
          <Segmented label={t('view.group')} value={view.group ? 'on' : 'off'} onChange={(value) => { change({ group: value === 'on' }) }}
            segments={[{ id: 'on', label: t('view.on') }, { id: 'off', label: t('view.off') }]} />
        </div>
      </Sheet>

      <Sheet open={newFolder} onClose={() => { setNewFolder(false) }} title={t('folder.new')}>
        {!newFolder || fa?.create === undefined ? null : (
          <NameForm initial="" hint={t('folder.newHint')} label={t('folder.name')} submit={t('folder.create')} t={t}
            onCancel={() => { setNewFolder(false) }}
            onSave={(name) => {
              setNewFolder(false)
              void fa?.create?.(name).then((id) => {
                if (id === CHOOSE_FOLDER && fa.addExisting !== undefined) { setChoosingFor(name); setPicking(true); setNotice(t('notice.folderChoose')) }
                else if (typeof id === 'string') enter(id)
                else setNotice(t('notice.folderCreateFailed'))
              })
            }} />
        )}
        {!newFolder || addExisting === undefined ? null : (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>{t('folder.addExistingHint')}</p>
            <Button block icon="folder-open" onClick={() => { setNewFolder(false); setPicking(true) }}>{t('folder.addExisting')}</Button>
          </div>
        )}
      </Sheet>

      {/* DSH's folder picker (its directory flow: the native chooser in the desktop app, its own browser on the web). With
          none installed, the request ends at once as a failure. */}
      {adopt === undefined ? null : props.renderSlot('sidebar.workspaces.directoryFlow', {
        open: picking,
        busy: adopting,
        onPicked: (path: string) => {
          setAdopting(true)
          void adopt(path).then(async (id) => {
            // The typed name goes to a folder that is new here; one already in the list keeps its own.
            if (choosingFor !== null && id !== null && id !== data.rootId && folders?.some(f => f.id === id) !== true) await fa?.rename?.(id, choosingFor)
            setAdopting(false)
            endPicking()
            if (id === null) setNotice(t('notice.folderAddFailed')); else enter(id === data.rootId ? null : id)
          })
        },
        onCancel: endPicking,
        onError: () => { endPicking(); setNotice(t('notice.folderAddFailed')) },
      }, { fallback: picking ? <NoPicker onMissing={() => { endPicking(); setNotice(t('notice.folderAddFailed')) }} /> : null })}

      <Sheet open={folderMenu && folder !== undefined} onClose={() => { setFolderMenu(false) }} title={folder?.title} label={t('folder.actions')} anchor={menuAnchor}>
        {folder === undefined ? null : (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>{t('folder.count', { count: folder.count })}</p>
            <ListGroup>
              <ListRow icon="note-pencil" title={t('folder.newChat', { name: folder.title })} onClick={() => { setFolderMenu(false); newChatHere() }} />
              {fa?.rename === undefined ? null : <ListRow icon="pencil-simple" title={t('folder.rename')} onClick={() => { setFolderMenu(false); setRenamingFolder(true) }} />}
              {fa?.remove === undefined ? null : <ListRow icon="trash" destructive title={t('folder.delete')} onClick={() => { setFolderMenu(false); setDeletingFolder(true) }} />}
            </ListGroup>
          </div>
        )}
      </Sheet>

      <Sheet open={renamingFolder && folder !== undefined} onClose={() => { setRenamingFolder(false) }} title={t('folder.rename')}>
        {!renamingFolder || folder === undefined ? null : (
          <NameForm initial={folder.title} hint={t('folder.renameHint')} label={t('folder.name')} submit={t('save')} t={t}
            onCancel={() => { setRenamingFolder(false) }}
            onSave={(name) => {
              setRenamingFolder(false)
              void fa?.rename?.(folder.id, name).then((ok) => { if (!ok) setNotice(t('notice.folderRenameFailed')) })
            }} />
        )}
      </Sheet>

      <Sheet open={deletingFolder && folder !== undefined} onClose={() => { setDeletingFolder(false) }} title={folder === undefined ? undefined : t('folder.deleteTitle', { name: folder.title })}>
        {folder === undefined ? null : (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>
              {folder.count > 0 ? `${t('folder.deleteChats')} ` : ''}{t('folder.deleteFiles')}
              {folder.running ? <><br /><strong>{t('folder.deleteWorking')}</strong></> : null}
            </p>
            <Button block tone="destructive" onClick={() => {
              const id = folder.id
              setDeletingFolder(false)
              void fa?.remove?.(id).then((ok) => { if (ok) enter(null); else setNotice(t('notice.folderDeleteFailed')) })
            }}>{t('folder.delete')}</Button>
            <Button block onClick={() => { setDeletingFolder(false) }}>{t('cancel')}</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={moreOpen} onClose={() => { setMoreOpen(false) }} title={t('more')} anchor={moreAnchor}>
        {/* One grouped list, as the pickers draw theirs. */}
        <ListGroup>
          <ListRow icon="sliders-horizontal" title={t('view.options')} trailing={viewChanged ? t('view.changedShort') : undefined} chevron
            onClick={() => { setMoreOpen(false); setViewOpen(true) }} />
          {/* The phone's way to the archive in one step (not three: More ▸ View options ▸ Show ▸ Archived), and back. */}
          {phone ? view.show === 'archived'
            ? <ListRow icon="chat-circle" title={t('view.showActive')} onClick={() => { setMoreOpen(false); change({ show: 'active' }) }} />
            : <ListRow icon="archive" title={t('archivedTitle')} onClick={() => { setMoreOpen(false); change({ show: 'archived' }) }} />
            : null}
          {morePanels.map(panel => (
            <ListRow key={panel.id} title={panel.label} chevron onClick={() => { setMoreOpen(false); props.openPanel(panel.id) }} />
          ))}
        </ListGroup>
      </Sheet>
    </nav>
  )
}

/**
 * The rename form.
 * @param props - starting title, copy and callbacks.
 * @returns the form.
 */
function RenameForm({ initial, t, onSave, onCancel }: { initial: string; t: Translate<VestaChatsKey>; onSave: (title: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(initial)
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    const next = title.trim()
    if (next !== '' && next !== initial) onSave(next)
    else onCancel()
  }
  return (
    <form className={css.sheetActions} onSubmit={submit}>
      <input className={css.renameInput} value={title} aria-label={t('rename.title')} onChange={(e) => { setTitle(e.target.value) }} autoFocus />
      <Button block tone="primary" type="submit">{t('save')}</Button>
      <Button block type="button" onClick={onCancel}>{t('cancel')}</Button>
    </form>
  )
}

/**
 * The Folders section: a heading with + (New folder, where folders can be made) and one row per folder, each opening it.
 * @param props - the folders, copy and actions.
 * @returns the section.
 */
function FolderList({ folders, t, onOpen, onNew }: { folders: readonly FolderRow[]; t: Translate<VestaChatsKey>; onOpen: (id: string) => void; onNew?: (() => void) | undefined }) {
  return (
    <section className={css.group} aria-labelledby="vesta-chats-folders" data-vesta-folders="">
      <div className={css.groupHead}>
        <h2 id="vesta-chats-folders" className={css.groupLabel}>{t('folders')}</h2>
        {onNew === undefined ? null : <IconButton icon="plus" label={t('folder.new')} size="small" className={css.groupAdd} onClick={onNew} />}
      </div>
      {folders.map(f => (
        <button key={f.id} type="button" className={css.folderRow} aria-label={t('folder.open', { name: f.title })} onClick={() => { onOpen(f.id) }}>
          <Icon name="folder" className={css.folderIcon} />
          <span className={css.folderName}>{f.title}</span>
          {f.running ? <Pilot label={t('row.working')} /> : null}
          <span className={css.folderCount}>{f.count}</span>
          <Icon name="caret-right" className={css.folderChevron} />
        </button>
      ))}
    </section>
  )
}

/**
 * A name form (a new folder, or a folder's new name): one field, its action and Cancel.
 * @param props - starting name, copy and callbacks.
 * @returns the form.
 */
/**
 * Stands in for a missing folder picker: ends the request once mounted.
 * @param props - what to do then.
 * @returns nothing.
 */
function NoPicker({ onMissing }: { onMissing: () => void }): null {
  useEffect(() => { onMissing() }, [])
  return null
}

function NameForm({ initial, hint, label, submit, t, onSave, onCancel }: { initial: string; hint: string; label: string; submit: string; t: Translate<VestaChatsKey>; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial)
  const done = (e: FormEvent): void => {
    e.preventDefault()
    const next = name.trim()
    if (next !== '' && next !== initial) onSave(next)
    else onCancel()
  }
  return (
    <form className={css.sheetActions} onSubmit={done}>
      <p className={css.sheetText}>{hint}</p>
      <input className={css.renameInput} value={name} placeholder={label} aria-label={label} onChange={(e) => { setName(e.target.value) }} autoFocus />
      <Button block tone="primary" type="submit" disabled={name.trim() === ''}>{submit}</Button>
      <Button block type="button" onClick={onCancel}>{t('cancel')}</Button>
    </form>
  )
}

