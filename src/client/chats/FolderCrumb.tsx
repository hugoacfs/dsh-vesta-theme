/**
 * The open chat's folder in the chat header (DSH's `conversation.header.leading` seat, before the chat's title), as a
 * crumb: "Travel /". Pressing it opens that folder in the chat list, showing the sidebar if it is closed. Nothing shows
 * for a chat at the top level, and the phone hides it (its back button names the folder instead).
 */
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import type { ChatListData } from './ChatList.tsx'
import type { VestaChatsKey } from './locales.ts'
import css from './FolderCrumb.module.css'

/** What the crumb's registration injects. */
export interface FolderCrumbInjected {
  hooks: { chats: Observable<ChatListData> }
  /** Open the folder in the chat list. */
  openFolder: (id: string) => void
}

/** Props the crumb receives. */
export interface FolderCrumbProps extends Omit<FolderCrumbInjected, 'hooks'> {
  useChats: SelectorHook<ChatListData>
  t: Translate<VestaChatsKey>
}

/**
 * The folder the open chat belongs to.
 * @param data - the list's data.
 * @returns its id and title, or undefined for a chat at the top level (or none open).
 */
export function currentFolder(data: ChatListData): { id: string; title: string } | undefined {
  const workspaceId = data.rows.find(row => row.current)?.workspaceId
  if (workspaceId === undefined || workspaceId === data.rootId) return undefined
  const folder = data.folders?.find(item => item.id === workspaceId)
  return folder === undefined ? undefined : { id: folder.id, title: folder.title }
}

/**
 * Render the crumb.
 * @param props - the list's data, the open action and copy.
 * @returns the crumb, or nothing.
 */
export function FolderCrumb({ useChats, openFolder, t }: FolderCrumbProps) {
  const id = useChats(data => currentFolder(data)?.id)
  const title = useChats(data => currentFolder(data)?.title)
  if (id === undefined || title === undefined) return null
  return (
    <span className={css.crumb} data-vesta-folder-crumb="">
      <button type="button" className={css.folder} aria-label={t('folder.open', { name: title })} onClick={() => { openFolder(id) }}>
        <Icon name="folder" className={css.icon} />
        <span className={css.name}>{title}</span>
      </button>
      <span className={css.separator} aria-hidden="true">/</span>
    </span>
  )
}
