/**
 * Hidden workspaces (the theme's `hideWorkspaces` setting): while it is on, the page carries
 * `data-vesta-hide-workspaces` on its root, and the stylesheet hides DSH's workspace choice on the empty-chat screen
 * (its folder chip, which opens DSH's workspace picker). The chat list then starts new chats in the fixed workspace
 * and names no workspaces (`chats/index.ts`).
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigForm } from './dsh.ts'

/** The root attribute the stylesheet keys on. */
export const HIDE_ATTRIBUTE = 'data-vesta-hide-workspaces'

/**
 * Keep the root attribute in step with the setting.
 * @param ctx - the theme's context.
 * @param settings - the theme's settings.
 */
export function applyHiddenWorkspaces(ctx: Context, settings: ConfigForm<{ hideWorkspaces: boolean }>): void {
  if (typeof document === 'undefined') return
  ctx.effect(() => {
    const sync = (): void => {
      document.documentElement.toggleAttribute(HIDE_ATTRIBUTE, settings.getSnapshot().value?.hideWorkspaces !== false)
    }
    sync()
    const off = settings.subscribe(sync)
    return () => { off(); document.documentElement.removeAttribute(HIDE_ATTRIBUTE) }
  }, 'vesta-theme: hidden workspaces')
}
