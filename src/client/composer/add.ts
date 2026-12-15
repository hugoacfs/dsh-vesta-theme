/**
 * The composer's menus and attachments: the theme's own views in DSH's seats, in place of DSH's (the same seat or
 * entry, a lower priority), drawn from DSH's own state. Each needs a DSH service or seat; without it DSH's own part
 * stays, with the look styles/menus.css gives it, and the gap is reported.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { Compat } from '../compat.ts'
import { SUGGESTION_MENU_ENTRY, type FileDragService, type InputTriggers, type SessionsService } from '../dsh.ts'
import { ComposerMenus, type ComposerMenusInjected } from './AddMenu.tsx'
import { addMenuOpen } from './add-menu.ts'
import { en } from './add-locales.ts'
import { Attachments, type AttachmentsInjected } from './Attachments.tsx'

/** DSH's seats. */
const OVERLAY_SEAT = 'conversation.input.overlay'
const ATTACHMENTS_SEAT = 'conversation.input.attachments'
/** DSH's dictionary of the menu's source titles ("Commands", "Skills"). */
const MENU_LOCALE = 'slash.menu'

/**
 * A source's title: DSH's own word for it, else its name with a capital.
 * @param translate - DSH's translator for its menu.
 * @param source - the source's name.
 * @returns the title.
 */
export function sourceTitle(translate: (key: string) => string, source: string): string {
  const own = translate(source)
  return own !== source && own !== '' ? own : source.charAt(0).toUpperCase() + source.slice(1)
}

/**
 * Install the + menu, the typed lists and the attachment chips.
 * @param ctx - the theme's context.
 * @param compat - the compatibility module.
 */
export function applyComposerAdd(ctx: Context, compat: Compat): void {
  ctx.effect(() => ctx.locale.register('vesta-composer-add', { en, zh: en }), 'vesta-theme: composer menu copy')

  let menusReady = false
  const timer = setTimeout(() => {
    if (!menusReady) compat.report('composer', 'DSH\'s suggestion menu service did not appear; DSH\'s own + menu stays.')
  }, 8000)
  ctx.effect(() => () => { clearTimeout(timer) }, 'vesta-theme: composer menu timer')

  ctx.inject(['inputTriggers', 'sessions'], (scope) => {
    menusReady = true
    const triggers = (scope as Context & { inputTriggers: InputTriggers }).inputTriggers
    const sessions = (scope as Context & { sessions: SessionsService }).sessions
    if (typeof triggers.sessionOf !== 'function' || typeof sessions.scope !== 'function') {
      compat.report('composer', 'This DSH does not hand out a chat\'s menu controller; DSH\'s own + menu stays.')
      return
    }
    const translate = scope.locale.bind(MENU_LOCALE)
    scope.slots.inject(OVERLAY_SEAT, () => scope.slots.register({
      name: OVERLAY_SEAT,
      // DSH's own menu's id, below its priority (0): this one stands in for it.
      id: SUGGESTION_MENU_ENTRY,
      priority: -1,
      locale: 'vesta-composer-add',
      inject: (sessionId: string): ComposerMenusInjected => {
        const chat = sessions.scope?.(sessionId)
        if (chat === undefined) throw new Error(`vesta-theme: chat "${sessionId}" has no scope`)
        const controller = triggers.sessionOf(chat)
        return {
          hooks: { triggerMenu: controller.menu, triggerHeaders: controller.headers, addOpen: addMenuOpen(controller) },
          pick: (source, index, action) => { controller.pick(source, index, action) },
          pickCrumb: (source, index) => { controller.pickCrumb(source, index) },
          hover: (source, index) => { controller.hover(source, index) },
          dismiss: () => { controller.dismiss() },
          sourceTitle: source => sourceTitle(translate, source),
        }
      },
    }, ComposerMenus as never))
  })

  // Optional: without it only files from the device can be dropped (an image dragged from a message cannot).
  let drag: FileDragService | undefined
  ctx.inject(['fileDrag'], (scope) => {
    drag = (scope as Context & { fileDrag: FileDragService }).fileDrag
    scope.effect(() => () => { drag = undefined }, 'vesta-theme: in-app file drags')
  })

  compat.whenDeclared(ATTACHMENTS_SEAT, 'composer', () => ctx.slots.register({
    name: ATTACHMENTS_SEAT,
    // Below DSH's own rail (priority 0).
    priority: -1,
    locale: 'vesta-composer-add',
    inject: (): AttachmentsInjected => ({ readAppDrag: transfer => (typeof drag?.read === 'function' ? drag.read(transfer) : undefined) }),
  }, Attachments as never))
}
