/**
 * The composer part: the theme's access and model controls in the composer's seats, in place of DSH's (same seats,
 * lower priority). Each needs DSH's services for its data; without them, DSH's own control stays and the gap is reported.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { Compat } from '../compat.ts'
import type { AccessMode, ConfigForm, ModelDirectories, Observable, RemoteService, SessionsService } from '../dsh.ts'
import { AccessChip, ModelChip, type AccessChipInjected, type ModelChipInjected } from './Chips.tsx'
import { en } from './locales.ts'
import { focusTappedComposerMenu } from './menu-focus.ts'

/** The Host event that says the access catalogue changed. */
const CATALOG_CHANGED = 'permission-presets/catalog-changed'

/**
 * Install the composer controls.
 * @param ctx - the theme's context.
 * @param compat - the compatibility module.
 * @param settings - the theme's settings (the extra modes that ask first).
 */
export function applyComposer(ctx: Context, compat: Compat, settings: ConfigForm<{ confirmAccessModes: unknown }>): void {
  if (typeof document !== 'undefined') {
    ctx.effect(() => {
      document.addEventListener('click', focusTappedComposerMenu)
      return () => document.removeEventListener('click', focusTappedComposerMenu)
    }, 'vesta-theme: dismiss the keyboard when tapping the composer menu')
  }
  ctx.effect(() => ctx.locale.register('vesta-composer', { en, zh: en }), 'vesta-theme: composer copy')
  const confirmModes = (): readonly string[] => {
    const value = settings.getSnapshot().value?.confirmAccessModes
    return Array.isArray(value) ? value.filter((mode): mode is string => typeof mode === 'string') : []
  }

  let accessReady = false
  let modelReady = false
  const timer = setTimeout(() => {
    if (!accessReady) compat.report('composer', 'DSH\'s remote and sessions services did not appear; DSH\'s own access control stays.')
    if (!modelReady) compat.report('composer', 'DSH\'s model directories did not appear; DSH\'s own model control stays.')
  }, 8000)
  ctx.effect(() => () => { clearTimeout(timer) }, 'vesta-theme: composer timer')

  // DSH's remote namespaces are services of their own (`remote.permissionPresets`); wait for that one too.
  ctx.inject(['remote', 'remote.permissionPresets', 'sessions'], (scope) => {
    accessReady = true
    const remote = (scope as Context & { remote: RemoteService }).remote
    const sessions = (scope as Context & { sessions: SessionsService }).sessions
    let modes: readonly AccessMode[] | null = null
    const listeners = new Set<() => void>()
    const accessModes: Observable<readonly AccessMode[] | null> = {
      getSnapshot: () => modes,
      subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    }
    let epoch = 0
    const refresh = (): void => {
      const mine = ++epoch
      remote.permissionPresets.catalog().then((result) => {
        if (mine !== epoch) return
        if (!result.ok || result.value === undefined) { compat.report('composer', `The access catalogue could not be read (${result.error?.message ?? 'no value'}).`); return }
        modes = result.value.options
        for (const listener of [...listeners]) listener()
      }, (error: unknown) => {
        compat.report('composer', `The access catalogue could not be read (${error instanceof Error ? error.message : String(error)}).`)
      })
    }
    scope.slots.inject('conversation.input.permission', () => scope.slots.register({
      name: 'conversation.input.permission',
      // Below DSH's own control (priority 0): this one stands in for it.
      priority: -1,
      locale: 'vesta-composer',
      inject: (sessionId: string): AccessChipInjected => ({
        hooks: { accessModes },
        confirmModes: confirmModes(),
        choose: async (value) => {
          const binding = sessions.binding(sessionId)
          if (binding === undefined) return false
          try {
            const result = await binding.session.command(`/permission ${value}`)
            return result.ok && result.value?.matched !== false
          } catch { return false }
        },
      }),
    }, AccessChip as never))
    scope.effect(() => remote.$on(CATALOG_CHANGED, refresh), 'vesta-theme: access catalogue changes')
    try {
      refresh()
    } catch (error) {
      compat.report('composer', `The access catalogue could not be read (${error instanceof Error ? error.message : String(error)}).`)
    }
  })

  ctx.inject(['modelDirectories'], (scope) => {
    modelReady = true
    const directories = (scope as Context & { modelDirectories: ModelDirectories }).modelDirectories
    scope.slots.inject('conversation.input.model', () => scope.slots.register({
      name: 'conversation.input.model',
      priority: -1,
      locale: 'vesta-composer',
      inject: (sessionId: string): ModelChipInjected => {
        const directory = directories.directoryFor(sessionId)
        return {
          hooks: { modelDirectory: directory.store },
          load: () => { directory.load().catch(() => { /* the directory keeps its own error state, which the sheet shows */ }) },
          select: async (choice) => {
            try { return (await directory.select(choice)).ok } catch { return false }
          },
        }
      },
    }, ModelChip as never))
  })
}
