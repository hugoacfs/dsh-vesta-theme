/**
 * The chat list: the theme's own occupant of DSH's `sidebar` region. The first screen on
 * the phone, the sidebar on desktop. Flat rows: no grouped cards, the
 * open chat tinted amber, a pin mark on pinned chats and an amber dot while a chat works. It shows the theme's mark, name
 * and badge; on the phone a large "Chats" title that shrinks into the bar as you scroll. New chat and Search stay above
 * the scrolling list on both layouts. The other top-level actions scroll with the chats. Every row shows its time.
 * One actions sheet per chat (pin,
 * rename, archive), opened the same way in spirit on both: a press-and-hold on the phone, the ⋯ button (in the time's
 * place while the row is hovered or focused) or a right click on desktop; the phone's swipe keeps Pin and Archive at
 * hand. Search; chats grouped Pinned / Today / Yesterday / Previous 7 days / Earlier. A View sheet (the sliders button,
 * amber while the view is changed; kept per browser) chooses what shows (active, all, or archived chats), the sort (most
 * recent, oldest first, title A–Z) and grouping by date. Archived chats show dimmed and do not open: a tap, hold or ⋯
 * offers Restore or Restore and open. Plugins and Automation tasks have their own rows, with other DSH panels in More; and DSH's Settings
 * entry and footer actions at the foot (rendered from the seats DSH's plugins fill).
 *
 * Folders: a Folders section between Pinned and
 * the dated groups, each folder a row that opens rather than expands. Opening one replaces the list with its contents:
 * a back bar ("‹ Chats"), the folder's name, its own New chat and search, and its chats; ⋯ renames or deletes it. The
 * top level has a New folder action and never names the workspace it shows.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import type { Observable, RenderProps, SelectorHook, Translate } from '../dsh.ts'
import { Button, Icon, IconButton, ListGroup, ListRow, Segmented, Sheet, useTitleCollapsed } from '../kit/index.ts'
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

/** What the list can do with folders, where the harness allows it. */
export interface FolderActions {
  /** Make a folder; resolves its id, or null when it could not be made. Absent: folders cannot be made here. */
  create?: ((title: string) => Promise<string | null>) | undefined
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

// The ids of the registered DSH sidebar panels promoted to top-level rows.
const PANEL_ACTIONS = [
  { id: 'plugins', label: 'pluginsExplorer', icon: 'puzzle-piece' },
  { id: 'schedules', label: 'automationTasks', icon: 'calendar-blank' },
] as const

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
  onMenu: (row: ChatRow) => void
  onPin: (row: ChatRow) => void
  onArchive: (row: ChatRow) => void
}

/**
 * One chat row; on touch screens it swipes left to show Pin and Archive.
 * @param props - the row, the time base, copy and actions.
 * @returns the row.
 */
function ChatRowView({ row, now, t, actions, touch, unnamed = false }: { row: ChatRow; now: number; t: Translate<VestaChatsKey>; actions: RowActions; touch: boolean; unnamed?: boolean }) {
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
      hold.current.timer = setTimeout(() => {
        hold.current.timer = undefined
        hold.current.fired = true
        drag.current = null
        navigator.vibrate?.(10)
        actions.onMenu(row)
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

  const time = rowTime(row.updatedAt, now)
  return (
    // The swipe actions are only drawn while the row is moved aside, so nothing of them shows round a resting row.
    <div className={css.rowWrap} data-current={row.current || undefined} data-swiped={open || undefined} data-archived={row.archived || undefined} data-untitled={row.untitled || undefined}>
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
          onClick={() => {
            // The click that ends a press-and-hold belongs to the menu it opened, not to the chat.
            if (hold.current.fired) { hold.current.fired = false; return }
            if (open) setOffset(0)
            else if (row.archived) actions.onMenu(row)
            else actions.onOpen(row)
          }}
          onContextMenu={(e) => { e.preventDefault(); if (!hold.current.fired) actions.onMenu(row) }}
        >
          {row.pinned ? <Icon name="push-pin" className={css.pin} /> : null}
          <span className={css.rowText}>
            <span className={css.rowTitle}>{row.untitled ? t('row.untitled') : row.title}</span>
            {row.workspace === undefined || unnamed ? null : <span className={css.rowSub}>{row.workspace}</span>}
          </span>
          <span className={css.rowMeta}>
            {row.running ? <span className={css.running} role="img" aria-label={t('row.working')} /> : null}
            <span className={css.rowTime}>{time}</span>
          </span>
        </button>
        <IconButton icon="dots-three-outline" label={t('row.actions')} size="small" className={css.rowMenu} onClick={() => { actions.onMenu(row) }} />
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
  const morePanels = panels.filter(panel => !PANEL_ACTIONS.some(action => action.id === panel.id))
  const brand = useBrand(value => value)
  const [query, setQuery] = useState('')
  const [earlierShown, setEarlierShown] = useState(EARLIER_FIRST)
  const [menuFor, setMenuFor] = useState<ChatRow | null>(null)
  const [renaming, setRenaming] = useState<ChatRow | null>(null)
  const [confirmArchive, setConfirmArchive] = useState<ChatRow | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [view, setView] = useState<ChatView>(readView)
  const [viewOpen, setViewOpen] = useState(false)
  // In a native app's server view the server's settings are not offered (see the foot below).
  const serverPage = useMemo(() => nativePage() === 'server', [])
  // The native app's view in use (null in a browser): the brand's look and the badge follow it.
  const [nativeMode] = useNativeMode(useMemo(() => nativeBridge(), []))
  // The open folder: the harness's store when it passes one (so New chat elsewhere follows it), else the list's own.
  const [localLevel, setLocalLevel] = useState<string | null>(null)
  const storedLevel = props.useLevel === undefined ? undefined : props.useLevel(value => value)
  const level = storedLevel === undefined ? localLevel : storedLevel
  const setLevel = props.setLevel ?? setLocalLevel
  const [newFolder, setNewFolder] = useState(false)
  // DSH's folder picker, open for "Add an existing folder…", and busy while the picked folder is registered.
  const [picking, setPicking] = useState(false)
  const [adopting, setAdopting] = useState(false)
  const [folderMenu, setFolderMenu] = useState(false)
  const [renamingFolder, setRenamingFolder] = useState(false)
  const [deletingFolder, setDeletingFolder] = useState(false)
  const folders = data.folders
  const folder = folders === undefined || level === null ? undefined : folders.find(f => f.id === level)
  const fa = props.folderActions
  const addExisting = addExistingOf(data, fa)
  // Which way the list moved last: into a folder, or back out (for the slide).
  const lastLevel = useRef<string | undefined>(folder?.id)
  const direction = folder?.id === lastLevel.current ? undefined : folder === undefined ? 'back' : 'in'
  useEffect(() => { lastLevel.current = folder?.id }, [folder?.id])
  const enter = (id: string | null): void => { setQuery(''); setEarlierShown(EARLIER_FIRST); setLevel(id) }
  useEffect(() => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)) } catch { /* private mode: the view lasts this visit */ } }, [view])
  const change = (next: Partial<ChatView>): void => { setView(current => ({ ...current, ...next })) }
  const title = folder !== undefined ? folder.title : t(view.show === 'archived' ? 'archivedTitle' : 'title')
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const levelRef = useRef<HTMLDivElement | null>(null)
  const titleCollapsed = useTitleCollapsed(titleRef, folder?.id ?? 'top')
  const now = Date.now()
  const everywhere = query.trim() !== '' || view.show === 'archived'
  const rows = folders === undefined ? data.rows : levelRows(data.rows, folder?.id ?? null, data.rootId, everywhere)
  const groups = useMemo(() => groupChats(showRows(rows, view.show), data.pinned, now, query, view), [rows, data.pinned, query, now, view])
  // At the top level the folders sit between Pinned and the dated groups (not in a search or the archived view).
  const showFolders = folders !== undefined && folders.length > 0 && folder === undefined && !everywhere
  const canOpenNewFolder = folders !== undefined && (fa?.create !== undefined || addExisting !== undefined)
  const newChatHere = (): void => { if (folder !== undefined && fa !== undefined) fa.newChatIn(folder.id); else props.newChat() }
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

  const archive = (row: ChatRow, stopWork: boolean): void => {
    void props.archive(row.id, stopWork).then((result) => {
      if (result === 'working') setConfirmArchive(row)
      else if (result === 'failed') setNotice(t('notice.archiveFailed'))
    })
  }
  const actions: RowActions = {
    onOpen: (row) => { props.open(row.id) },
    onMenu: (row) => { setMenuFor(row) },
    onPin: (row) => { void props.setPinned(row.id, !row.pinned).then(ok => { if (!ok) setNotice(t('notice.pinFailed')) }) },
    onArchive: (row) => { archive(row, false) },
  }
  const restore = (row: ChatRow, open: boolean): void => {
    void props.restore(row.id).then((ok) => {
      if (!ok) setNotice(t('notice.restoreFailed'))
      else if (open) props.open(row.id)
    })
  }

  return (
    <nav className={css.list} data-vesta-chats="" data-phone={phone || undefined} aria-label={title}>
      {folder !== undefined ? (
        <header className={css.bar} data-window-drag="" data-title-collapsed={titleCollapsed || undefined} data-folder="">
          <button type="button" className={css.levelBack} aria-label={t('folder.backLabel')} onClick={() => { enter(null) }}>
            <Icon name="caret-left" weight="bold" />{t('folder.back')}
          </button>
          <span className={css.barTitle} aria-hidden="true">{title}</span>
          <span className={css.barActions}>
            {fa?.rename !== undefined || fa?.remove !== undefined
              ? <IconButton icon="dots-three-outline" label={t('folder.actions')} onClick={() => { setFolderMenu(true) }} />
              : null}
            {phone ? null : <IconButton icon="sidebar-simple" label={t('hideSidebar')} onClick={props.toggleSidebar} />}
          </span>
        </header>
      ) : (
      <header className={css.bar} data-window-drag="" data-title-collapsed={titleCollapsed || undefined}>
        {/* In a native app the switch row below says which view is in use; the server's badge (Stage) shows on its view. */}
        <span className={css.brand}>
          <img className={css.mark} src={brand.mark} alt="" />
          <span className={css.brandName}>{brand.name}</span>
          {brand.badge === '' || nativeMode === 'local' ? null : <span className={css.badge}>{brand.badge}</span>}
        </span>
        <span className={css.barTitle} aria-hidden="true">{title}</span>
        <span className={css.barActions}>
          <IconButton icon="sliders-horizontal" label={t(isDefaultView(view) ? 'view' : 'view.changed')}
            className={isDefaultView(view) ? undefined : css.viewChanged} onClick={() => { setViewOpen(true) }} />
          <IconButton icon="dots-three-outline" label={t('more')} onClick={() => { setMoreOpen(true) }} />
          {phone ? null : <IconButton icon="sidebar-simple" label={t('hideSidebar')} onClick={props.toggleSidebar} />}
        </span>
      </header>
      )}
      {/* Phone: a swipe from the left edge leaves the folder, as the chat's swipe returns to the list. */}
      {phone && folder !== undefined ? <EdgeSwipe target={levelRef} onBack={() => { enter(null) }} className={css.levelSwipe} /> : null}
      <div ref={levelRef} className={css.level} key={folder?.id ?? 'top'} data-level-move={direction}>
        <div className={css.controls}>
          {!phone && folder !== undefined ? (
            <h1 className={css.folderTitle}><Icon name="folder" className={css.folderTitleIcon} />{folder.title}</h1>
          ) : null}
          {phone || folder !== undefined ? null : <ModeRow t={t} localIcon={data.localIcon} />}
          <button type="button" className={css.action} aria-current={data.newChatOpen === true && folder === undefined ? 'page' : undefined}
            onClick={(e) => { if (e.detail > 0) e.currentTarget.blur(); newChatHere() }}>
            <span className={css.rowTile}><Icon name="note-pencil" /></span>{folder === undefined ? t('newChat') : t('folder.newChat', { name: folder.title })}
          </button>
          <label className={css.search}>
            <span className={css.rowTile}><Icon name="magnifying-glass" /></span>
            <input type="search" value={query} placeholder={folder === undefined ? t('search') : t('folder.search', { name: folder.title })}
              aria-label={folder === undefined ? t('search') : t('folder.search', { name: folder.title })} onChange={(event) => { setQuery(event.target.value) }} />
          </label>
        </div>
        <div className={css.scroll} data-vesta-chat-scroll="">
          {folder === undefined ? (
            <div className={css.secondaryActions}>
              {PANEL_ACTIONS.map(({ id, label, icon }) => panels.some(panel => panel.id === id) && (
                <button key={id} type="button" className={css.action} data-tone="blue" onClick={() => { props.openPanel(id) }}>
                  <span className={css.rowTile}><Icon name={icon} /></span>{t(label)}
                </button>
              ))}
              {canOpenNewFolder ? (
                <button type="button" className={css.action} onClick={() => { setNewFolder(true) }}>
                  <span className={css.rowTile}><Icon name="folder-plus" /></span>{t('folder.new')}
                </button>
              ) : null}
            </div>
          ) : null}
          {folder === undefined ? <h1 ref={titleRef} className={css.largeTitle}>{title}</h1> : phone ? (
            <h1 ref={titleRef} className={css.folderTitle}><Icon name="folder" className={css.folderTitleIcon} />{folder.title}</h1>
          ) : null}
          {groups.length === 0 && !showFolders
            ? <p className={css.empty}>{query !== '' ? t('noResults') : view.show === 'archived' ? t('emptyArchived') : folder !== undefined ? t('folder.empty', { name: folder.title }) : t('empty')}</p>
            : groups.flatMap(group => {
              const shown = group.id === 'earlier' ? group.rows.slice(0, earlierShown) : group.rows
              const section = (
                <section key={group.id} className={css.group} aria-labelledby={`vesta-chats-${group.id}`}>
                  <h2 id={`vesta-chats-${group.id}`} className={css.groupLabel}>{t(group.id === 'all' && view.show === 'archived' ? 'archivedTitle' : GROUP_LABEL[group.id])}</h2>
                  {shown.map(row => <ChatRowView key={row.id} row={row} now={now} t={t} actions={actions} touch={touch} unnamed={folder !== undefined} />)}
                  {group.id === 'earlier' && group.rows.length > earlierShown
                    ? <button type="button" className={css.showMore} onClick={() => { setEarlierShown(n => n + EARLIER_PAGE) }}>{t('showMore')}</button>
                    : null}
                </section>
              )
              // The folders follow Pinned, or lead when nothing is pinned.
              const foldersHere = showFolders && (group.id === 'pinned' || (group === groups[0]))
              if (!foldersHere) return [section]
              const list = <FolderList key="folders" folders={folders ?? []} t={t} onOpen={enter} />
              return group.id === 'pinned' ? [section, list] : [list, section]
            })}
          {showFolders && groups.length === 0
            ? <FolderList folders={folders ?? []} t={t} onOpen={enter} />
            : null}
          <div className={css.foot}>
            {/* The server's settings change only from the web: in a native app's server view DSH's
                Settings seat is not drawn, and with it go its entry, its window and what ⌘, or a link would open. */}
            {serverPage ? null : renderSlot('sidebar.settings', { wide: true })}
            {renderSlot('sidebar.footer.action', { wide: true })}
          </div>
        </div>
      </div>
      {notice === null ? null : <div className={css.notice} role="status" onClick={() => { setNotice(null) }}>{notice}</div>}

      <Sheet open={menuFor !== null} onClose={() => { setMenuFor(null) }} title={menuFor === null ? undefined : menuFor.untitled ? t('row.untitled') : menuFor.title} label={t('row.actions')}>
        {menuFor === null ? null : menuFor.archived ? (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>{t('archived.note')}</p>
            <Button block tone="primary" icon="arrow-counter-clockwise" onClick={() => { restore(menuFor, true); setMenuFor(null) }}>{t('action.restoreOpen')}</Button>
            <Button block icon="arrow-counter-clockwise" onClick={() => { restore(menuFor, false); setMenuFor(null) }}>{t('action.restore')}</Button>
          </div>
        ) : (
          <div className={css.sheetActions}>
            <Button block icon="push-pin" onClick={() => { actions.onPin(menuFor); setMenuFor(null) }}>{t(menuFor.pinned ? 'action.unpin' : 'action.pin')}</Button>
            <Button block icon="pencil-simple" onClick={() => { setRenaming(menuFor); setMenuFor(null) }}>{t('action.rename')}</Button>
            <Button block tone="destructive" icon="archive" onClick={() => { archive(menuFor, false); setMenuFor(null) }}>{t('action.archive')}</Button>
          </div>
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

      <Sheet open={viewOpen} onClose={() => { setViewOpen(false) }} title={t('view')}>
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
              void fa?.create?.(name).then((id) => { if (id === null) setNotice(t('notice.folderCreateFailed')); else enter(id) })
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
      {addExisting === undefined ? null : props.renderSlot('sidebar.workspaces.directoryFlow', {
        open: picking,
        busy: adopting,
        onPicked: (path: string) => {
          setAdopting(true)
          void addExisting(path).then((id) => {
            setAdopting(false)
            setPicking(false)
            if (id === null) setNotice(t('notice.folderAddFailed')); else enter(id === data.rootId ? null : id)
          })
        },
        onCancel: () => { setPicking(false) },
        onError: () => { setPicking(false); setNotice(t('notice.folderAddFailed')) },
      }, { fallback: picking ? <NoPicker onMissing={() => { setPicking(false); setNotice(t('notice.folderAddFailed')) }} /> : null })}

      <Sheet open={folderMenu && folder !== undefined} onClose={() => { setFolderMenu(false) }} title={folder?.title} label={t('folder.actions')}>
        {folder === undefined ? null : (
          <div className={css.sheetActions}>
            <p className={css.sheetText}>{t('folder.count', { count: folder.count })}</p>
            <Button block icon="note-pencil" onClick={() => { setFolderMenu(false); newChatHere() }}>{t('folder.newChat', { name: folder.title })}</Button>
            {fa?.rename === undefined ? null : <Button block icon="pencil-simple" onClick={() => { setFolderMenu(false); setRenamingFolder(true) }}>{t('folder.rename')}</Button>}
            {fa?.remove === undefined ? null : <Button block tone="destructive" icon="trash" onClick={() => { setFolderMenu(false); setDeletingFolder(true) }}>{t('folder.delete')}</Button>}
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

      <Sheet open={moreOpen} onClose={() => { setMoreOpen(false) }} title={t('more')}>
        {/* One grouped list, as the pickers draw theirs. */}
        {morePanels.length === 0 ? <p className={css.sheetText}>{t('noPanels')}</p> : (
          <ListGroup>
            {morePanels.map(panel => (
              <ListRow key={panel.id} title={panel.label} chevron onClick={() => { setMoreOpen(false); props.openPanel(panel.id) }} />
            ))}
          </ListGroup>
        )}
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
 * The Folders section: a heading and one row per folder, each opening it.
 * @param props - the folders, copy and actions.
 * @returns the section.
 */
function FolderList({ folders, t, onOpen }: { folders: readonly FolderRow[]; t: Translate<VestaChatsKey>; onOpen: (id: string) => void }) {
  return (
    <section className={css.group} aria-labelledby="vesta-chats-folders" data-vesta-folders="">
      <h2 id="vesta-chats-folders" className={css.groupLabel}>{t('folders')}</h2>
      {folders.map(f => (
        <button key={f.id} type="button" className={css.folderRow} aria-label={t('folder.open', { name: f.title })} onClick={() => { onOpen(f.id) }}>
          <span className={css.folderTile}><Icon name="folder" /></span>
          <span className={css.folderName}>{f.title}</span>
          {f.running ? <span className={css.running} role="img" aria-label={t('row.working')} /> : null}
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
