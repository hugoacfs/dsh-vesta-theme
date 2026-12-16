/**
 * The composer part: the theme's access and model controls in the composer's seats, in place of DSH's (same seats,
 * lower priority). Each needs DSH's services for its data; without them, DSH's own control stays and the gap is reported.
 * The Capabilities control stands in the same way for the vesta-capabilities plugin's own, where that plugin runs.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { Compat } from '../compat.ts'
import { CAPABILITIES_ENTRY, type AccessMode, type ConfigForm, type ModelDirectories, type Observable, type RemoteService, type SessionsService } from '../dsh.ts'
import { applyComposerAdd } from './add.ts'
import { CapabilitiesChip, type CapabilitiesChipInjected } from './Capabilities.tsx'
import { AccessChip, ModelChip, type AccessChipInjected, type ModelChipInjected } from './Chips.tsx'
import { nameComposerFields } from './field-name.ts'
import { tendComposerHearth } from './hearth.ts'
import { en } from './locales.ts'
import { focusTappedComposerMenu } from './menu-focus.ts'
import { keepTouchFocusDeliberate } from './touch-focus.ts'

/** The Host event that says the access catalogue changed. */
const CATALOG_CHANGED = 'permission-presets/catalog-changed'

/** The custom property the stylesheet reads the empty composer's words from. */
export const PLACEHOLDER_PROPERTY = '--vesta-composer-placeholder'

/**
 * The empty composer's words: "Ask" and the product's name.
 * @param brandName - the theme's `brandName` setting.
 * @returns the placeholder.
 */
export function composerPlaceholder(brandName: unknown): string {
  const name = typeof brandName === 'string' ? brandName.trim() : ''
  return `Ask ${name === '' ? 'Vesta' : name}`
}

/**
 * A text as a CSS string, for a `content` value.
 * @param text - any text.
 * @returns the quoted string, with quotes, backslashes and line breaks escaped.
 */
export function cssString(text: string): string {
  return `"${text.replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ')}"`
}

/**
 * Install the composer controls.
 * @param ctx - the theme's context.
 * @param compat - the compatibility module.
 * @param settings - the theme's settings (the extra modes that ask first).
 */
export function applyComposer(ctx: Context, compat: Compat, settings: ConfigForm<{ confirmAccessModes: unknown; dangerAccessModes?: unknown; brandName?: unknown }>): void {
  if (typeof document !== 'undefined') {
    // The empty composer's words follow the theme's `brandName` (the stylesheet draws them, conversation.css).
    ctx.effect(() => {
      const root = document.documentElement
      const words = (): string => composerPlaceholder(settings.getSnapshot().value?.brandName)
      // The field's accessible name says the same words (field-name.ts).
      const names = nameComposerFields(words)
      const write = (): void => { root.style.setProperty(PLACEHOLDER_PROPERTY, cssString(words())); names.refresh() }
      write()
      const stop = settings.subscribe(write)
      return () => { stop(); names.stop(); root.style.removeProperty(PLACEHOLDER_PROPERTY) }
    }, 'vesta-theme: the composer\'s placeholder')
    ctx.effect(tendComposerHearth, 'vesta-theme: the composer\'s pilot light')
    ctx.effect(keepTouchFocusDeliberate, 'vesta-theme: no composer focus the user did not ask for on touch screens')
    ctx.effect(() => {
      document.addEventListener('click', focusTappedComposerMenu)
      return () => document.removeEventListener('click', focusTappedComposerMenu)
    }, 'vesta-theme: dismiss the keyboard when tapping the composer menu')
  }
  ctx.effect(() => ctx.locale.register('vesta-composer', { en, zh: en }), 'vesta-theme: composer copy')
  const strings = (value: unknown): readonly string[] => Array.isArray(value) ? value.filter((mode): mode is string => typeof mode === 'string') : []
  // A danger mode asks first too: it is one of the confirm modes, drawn in red rather than amber.
  const dangerModes = (): readonly string[] => strings(settings.getSnapshot().value?.dangerAccessModes)
  const confirmModes = (): readonly string[] => [...strings(settings.getSnapshot().value?.confirmAccessModes), ...dangerModes()]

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
        dangerModes: dangerModes(),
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

  applyCapabilities(ctx)

  applyComposerAdd(ctx, compat)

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

/**
 * Install the Capabilities control: the vesta-capabilities plugin's list entry, at a lower priority, so the theme's
 * control stands in for the plugin's own. It needs the same services the plugin's does (DSH's command remote), so it
 * is there whenever the plugin's is; without the plugin the entry has no projection to read and draws nothing.
 * @param ctx - the theme's context.
 */
export function applyCapabilities(ctx: Context): void {
  ctx.inject(['remote', 'remote.commands'], (scope) => {
    const remote = (scope as Context & { remote: RemoteService }).remote
    scope.slots.inject(CAPABILITIES_ENTRY.slot, () => scope.slots.register({
      name: CAPABILITIES_ENTRY.slot,
      id: CAPABILITIES_ENTRY.id,
      order: CAPABILITIES_ENTRY.order,
      // Below the plugin's own control (priority 0): this one stands in for it.
      priority: -1,
      locale: 'vesta-composer',
      inject: (sessionId: string | undefined): CapabilitiesChipInjected => ({
        run: async (input) => {
          if (sessionId === undefined || remote.commands === undefined) return { ok: false }
          try {
            const answer = await remote.commands.execute(sessionId, `/capabilities ${input}`, [])
            const result = answer.ok ? answer.value?.result : undefined
            return { ok: result?.kind === 'success', text: result?.text }
          } catch { return { ok: false } }
        },
      }),
    }, CapabilitiesChip as never))
  })
}
