/**
 * The conversation part: the conversation stylesheet (step timeline cards, the live amber
 * card, coloured step dots, the composer's states), the composer menus' sheet look (menus.css), and the theme's turn
 * summary in place of DSH's (same row key, lower priority), and the live card while a turn runs (live-card.ts).
 */
import type { Context } from '@deepseek-ai/cordis'
import conversation from '../../styles/conversation.css?inline'
import menus from '../../styles/menus.css?inline'
import type { Compat } from '../compat.ts'
import { COMMAND_VIEW_SLOT } from '../dsh.ts'
import { CapabilitiesHistory } from './CapabilitiesHistory.tsx'
import { GoalHistory } from './GoalHistory.tsx'
import { TurnHeader } from './TurnHeader.tsx'
import { trackComposerCorners } from './composer-corners.ts'
import { applyLiveCard } from './live-card.ts'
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
    for (const [name, text] of [['conversation.css', conversation], ['menus.css', menus]] as const) {
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.vestaCss = name
        tag.textContent = text
        document.head.appendChild(tag)
        return () => { tag.remove() }
      }, `vesta-theme: ${name}`)
    }
    ctx.effect(trackComposerCorners, 'vesta-theme: composer corner marks')
  }
  applyLiveCard(ctx)
  compat.whenDeclared(COMMAND_VIEW_SLOT, 'command history', function* () {
    yield ctx.slots.register({ name: COMMAND_VIEW_SLOT, key: 'capabilities', priority: -1, locale: 'vesta-conversation' }, CapabilitiesHistory)
    yield ctx.slots.register({ name: COMMAND_VIEW_SLOT, key: 'goal', priority: -1, locale: 'vesta-conversation' }, GoalHistory)
  })
  ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
    name: 'conversation.chat.node',
    key: 'turn-process',
    // Lower than DSH's own turn header (priority 0): this one renders in its place.
    priority: -1,
    locale: 'vesta-conversation',
  }, TurnHeader))
}
