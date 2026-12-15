/**
 * The open chat's own actions in the chat header's ⋯: Pin or Unpin,
 * Rename and Archive, the same actions the list's row sheet offers. They are DSH's own: its workspace plugin registers
 * them for a chat (`session` menus, with its access checks, rename dialog and archive confirmation); the theme only
 * offers them again under the header's ⋯ (`sessionHeader`), resolving DSH's chat menu when the header's opens and
 * selecting DSH's action when one is chosen. Where DSH does not offer an action (no access, an archived chat), it is
 * not shown; where the menus service is missing, nothing is added.
 *
 * Order: Pin and Rename lead the menu; Archive closes it, after a separator, as in DSH's own chat menu.
 * @module
 */
import type { ContextMenuAction as MenuAction, ContextMenuActionView as MenuActionView, ContextMenuTarget as MenuTarget, ContextMenus, Dispose, Observable } from '../dsh.ts'

/** DSH's chat actions the header offers (their resolved ids: `<contribution>/<action>`), by the group they join. */
export const HEADER_LEAD = ['session.pin/pin', 'session.rename/rename'] as const
export const HEADER_TAIL = ['session.archive/archive'] as const

/** Where the groups sit among the header's other entries (DSH's exports at 100, Feedback at 600, the theme's phone rows
 * at 1000): the chat's own actions lead, and Archive closes the menu. */
export const LEAD_ORDER = 50
export const TAIL_ORDER = 1100

/**
 * DSH's chat menu for one chat, once every contribution has answered.
 * @param menus - the menus service.
 * @param target - the chat.
 * @param signal - aborted when the header's menu closes.
 * @returns the actions shown, or [] when the menu closed first.
 */
async function chatMenu(menus: ContextMenus, target: MenuTarget, signal: AbortSignal): Promise<readonly MenuActionView[]> {
  const resolution = menus.resolve(target)
  const stop = (): void => { resolution.dispose() }
  signal.addEventListener('abort', stop, { once: true })
  try {
    await resolution.ready
    return signal.aborted ? [] : resolution.source.getSnapshot()
  } finally {
    signal.removeEventListener('abort', stop)
    resolution.dispose()
  }
}

/**
 * Run one of DSH's chat actions: a fresh resolution of the chat's menu (the header's has closed by then), then its
 * selection, which runs the action and disposes the resolution.
 * @param menus - the menus service.
 * @param target - the chat.
 * @param id - the action's resolved id.
 */
async function runChatAction(menus: ContextMenus, target: MenuTarget, id: string): Promise<void> {
  const resolution = menus.resolve(target)
  try {
    await resolution.ready
    resolution.select(id)
  } finally {
    resolution.dispose()
  }
}

/**
 * Add the open chat's actions to the chat header's ⋯.
 * @param menus - DSH's menus service.
 * @param titleOf - a chat's shown title (DSH's rename dialog starts from it).
 * @param sources - what changes the actions (pins, archive state, titles).
 * @returns the removal of both groups.
 */
export function registerHeaderActions(menus: ContextMenus, titleOf: (sessionId: string) => string, sources: readonly Observable<unknown>[]): Dispose {
  const group = (id: string, order: number, wanted: readonly string[], separated: boolean): Dispose => menus.register({
    id, target: 'sessionHeader', order,
    observe: () => sources,
    resolve: async ({ sessionId }, signal) => {
      const target: MenuTarget = { kind: 'session', value: { sessionId, displayTitle: titleOf(sessionId) } }
      const views = (await chatMenu(menus, target, signal)).filter(view => wanted.includes(view.id))
      return views.map((view, index): MenuAction => ({
        id: view.id.slice(view.id.lastIndexOf('/') + 1),
        label: view.label,
        ...view.icon === undefined ? {} : { icon: view.icon },
        ...view.disabled === true ? { disabled: true } : {},
        ...view.danger === true ? { danger: true } : {},
        separatorBefore: separated && index === 0,
        run: () => runChatAction(menus, target, view.id),
      }))
    },
  })
  const lead = group('vesta-theme.chat', LEAD_ORDER, HEADER_LEAD, false)
  const tail = group('vesta-theme.chat-archive', TAIL_ORDER, HEADER_TAIL, true)
  return () => { lead(); tail() }
}
