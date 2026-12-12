/**
 * The desktop's top-left controls while the sidebar is closed (DSH's `shell.leading` seat, which the frame shows then):
 * show the sidebar, and start a new chat.
 */
import type { Translate } from '../dsh.ts'
import { IconButton } from '../kit/index.ts'
import type { VestaChatsKey } from './locales.ts'

/** What the controls' registration injects. */
export interface LeadingControlsInjected {
  toggleSidebar: () => void
  newChat: () => void
}

/**
 * Render the controls.
 * @param props - actions and copy.
 * @returns two icon buttons.
 */
export function LeadingControls({ toggleSidebar, newChat, t }: LeadingControlsInjected & { t: Translate<VestaChatsKey> }) {
  return (
    <>
      <IconButton icon="sidebar-simple" label={t('showSidebar')} onClick={toggleSidebar} />
      <IconButton icon="note-pencil" label={t('newChat')} onClick={newChat} />
    </>
  )
}
