/**
 * The conversation part: the conversation stylesheet (step timeline cards, the live amber
 * card, coloured step dots, the composer's states), the composer menus' sheet look (menus.css), the working profile's
 * control (profile.css), DSH's right panel with its Files, document and Browser tabs (side-panel.css) and its terminal
 * (terminal.css), DSH's Tasks page (tasks.css), DSH's Plugins page (plugins.css), DSH's interactive cards in a chat
 * (chat-cards.css, and ApprovalDetail.tsx for what an approval asks to do), and the theme's turn summary in place of
 * DSH's (same row key, lower priority), and the live card while a turn runs (live-card.ts).
 */
import type { Context } from '@deepseek-ai/cordis'
import conversation from '../../styles/conversation.css?inline'
import menus from '../../styles/menus.css?inline'
import profile from '../../styles/profile.css?inline'
import shortcuts from '../../styles/shortcuts.css?inline'
import tasks from '../../styles/tasks.css?inline'
import sidePanel from '../../styles/side-panel.css?inline'
import terminal from '../../styles/terminal.css?inline'
import plugins from '../../styles/plugins.css?inline'
import chatCards from '../../styles/chat-cards.css?inline'
import type { Compat } from '../compat.ts'
import { APPROVAL_DETAIL_SLOT, COMMAND_VIEW_SLOT } from '../dsh.ts'
import { ApprovalDetail } from './ApprovalDetail.tsx'
import { CapabilitiesHistory } from './CapabilitiesHistory.tsx'
import { GoalHistory } from './GoalHistory.tsx'
import { TurnHeader } from './TurnHeader.tsx'
import { trackComposerKeyboardFocus } from './composer-focus.ts'
import { applyHeaderMenu } from './header-menu.ts'
import { applyLiveCard } from './live-card.ts'
import { watchMessageTimes } from './message-time.ts'
import { holdChatsAtEnd } from './open-at-end.ts'
import { watchKinds } from '../tools/kinds.ts'
import { en } from './locales.ts'

/**
 * Install the conversation part.
 * @param ctx - client context.
 * @param compat - the running harness's slot availability.
 */
export function applyConversation(ctx: Context, compat: Compat): void {
  // English only: DSH's locale service requires a zh entry, which reuses the English copy.
  ctx.effect(() => ctx.locale.register('vesta-conversation', { en, zh: en }), 'vesta-theme: conversation copy')
  if (typeof document !== 'undefined') {
    for (const [name, text] of [['conversation.css', conversation], ['menus.css', menus], ['profile.css', profile], ['side-panel.css', sidePanel], ['terminal.css', terminal], ['tasks.css', tasks], ['plugins.css', plugins], ['chat-cards.css', chatCards], ['shortcuts.css', shortcuts]] as const) {
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.vestaCss = name
        tag.textContent = text
        document.head.appendChild(tag)
        return () => { tag.remove() }
      }, `vesta-theme: ${name}`)
    }
    ctx.effect(trackComposerKeyboardFocus, 'vesta-theme: the composer\'s keyboard focus ring')
    ctx.effect(() => watchKinds(document), 'vesta-theme: step kinds')
    ctx.effect(() => watchMessageTimes(document), 'vesta-theme: message times')
    ctx.effect(() => holdChatsAtEnd(document), 'vesta-theme: a chat opens at its end')
  }
  applyLiveCard(ctx)
  applyHeaderMenu(ctx)
  compat.whenDeclared(COMMAND_VIEW_SLOT, 'command history', function* () {
    yield ctx.slots.register({ name: COMMAND_VIEW_SLOT, key: 'capabilities', priority: -1, locale: 'vesta-conversation' }, CapabilitiesHistory)
    yield ctx.slots.register({ name: COMMAND_VIEW_SLOT, key: 'goal', priority: -1, locale: 'vesta-conversation' }, GoalHistory)
  })
  // Lower than DSH's own detail (priority 0), which shows a command and nothing for a file.
  compat.whenDeclared(APPROVAL_DETAIL_SLOT, 'approval detail', () => ctx.slots.register({ name: APPROVAL_DETAIL_SLOT, priority: -1 }, ApprovalDetail))
  ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
    name: 'conversation.chat.node',
    key: 'turn-process',
    // Lower than DSH's own turn header (priority 0): this one renders in its place.
    priority: -1,
    locale: 'vesta-conversation',
  }, TurnHeader))
}
