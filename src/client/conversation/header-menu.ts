/**
 * The phone's chat header has one "⋯" (Hearth: "‹ Chats · title · ⋯"). The stylesheet hides the views capsule while
 * Chat is the view in use, and the right panel's toggle, on a phone; their jobs move into the chat's own "⋯" (DSH's
 * More actions menu, the `sessionHeader` context-menu target) as two rows: "Views", which opens DSH's views menu (the
 * other views and the plugin entries), and "Side panel", which opens the right panel. Each row presses DSH's own
 * button, still mounted though hidden, so DSH keeps doing the work. Off the phone, or when DSH draws no such button,
 * the rows are not offered.
 */
import type { Context } from '@deepseek-ai/cordis'
import { createElement } from 'react'
import type { ContextMenuAction, ContextMenus } from '../dsh.ts'
import { Icon, type IconName } from '../kit/index.ts'
import { en } from './locales.ts'

/** The width up to which the chat header is the phone's one row (conversation.css). */
export const PHONE_HEADER = '(max-width: 600px)'
/** DSH's views menu button in the chat header. */
export const VIEWS_BUTTON = "header [data-slot='conversation.session.header'] button[aria-label='More conversation views']"
/** DSH's button that opens the right panel, in the chat header's corner. */
export const PANEL_BUTTON = 'header [data-conversation-header-corner] button[data-sidebar-right-expand]'
/** The rows' icon keys (`contextMenu.icon` slot). */
const ICONS: Record<string, IconName> = { 'vesta-theme.views': 'squares-four', 'vesta-theme.panel': 'sidebar-simple' }

/**
 * The phone header's rows for the chat's "⋯".
 * @param doc - the page.
 * @param phone - whether the header is the phone's one row.
 * @returns the rows: none off the phone, and only those whose DSH button is there.
 */
export function headerActions(doc: Document, phone: boolean): ContextMenuAction[] {
  if (!phone) return []
  const actions: ContextMenuAction[] = []
  const press = (selector: string) => (): void => {
    // The menu closes first; DSH's views menu opens from its button once the shared popup has let go of the focus.
    requestAnimationFrame(() => { doc.querySelector<HTMLButtonElement>(selector)?.click() })
  }
  if (doc.querySelector(VIEWS_BUTTON) !== null) {
    actions.push({ id: 'views', label: en['header.views'], icon: { key: 'vesta-theme.views' }, separatorBefore: true, run: press(VIEWS_BUTTON) })
  }
  if (doc.querySelector(PANEL_BUTTON) !== null) {
    actions.push({ id: 'panel', label: en['header.panel'], icon: { key: 'vesta-theme.panel' }, separatorBefore: actions.length === 0, run: press(PANEL_BUTTON) })
  }
  return actions
}

/**
 * Add the phone header's rows to the chat's "⋯", where DSH's context menus exist.
 * @param ctx - the theme's context.
 */
export function applyHeaderMenu(ctx: Context): void {
  if (typeof document === 'undefined') return
  ctx.inject(['contextMenus'], (scope) => {
    const menus = (scope as Context & { contextMenus: ContextMenus }).contextMenus
    scope.effect(() => menus.register({
      id: 'vesta-theme.phone-header',
      target: 'sessionHeader',
      // DSH's own rows first; these after them.
      order: 1000,
      resolve: () => headerActions(document, window.matchMedia(PHONE_HEADER).matches),
    }), 'vesta-theme: phone header menu rows')
  })
  ctx.slots.inject('contextMenu.icon', function* () {
    for (const [key, name] of Object.entries(ICONS)) {
      yield ctx.slots.register({ name: 'contextMenu.icon', key }, () => createElement(Icon, { name, size: 16 }))
    }
  })
}
