/** A stand-in for the parts of DSH's context the theme part (`applyTheme`) uses, shared by the icon-pack specs. */
import type { Context } from '@deepseek-ai/cordis'
import { applyTheme, type ThemeSettings } from '../../src/client/theme/index.ts'
import type { Compat } from '../../src/client/compat.ts'

/** A stand-in for the parts of DSH's context the theme part uses. */
export function fakeDsh(saved: Partial<ThemeSettings>) {
  const log: string[] = []
  const themes = new Map<string, { icons?: Record<string, string>; tokens?: Record<string, string> }>()
  let active = 'dark'
  const listeners: Record<string, (() => void)[]> = {}
  const settingsListeners = new Set<() => void>()
  let value: Partial<ThemeSettings> = { darkPalette: 'dark', ...saved }
  const disposers: (() => void)[] = []
  const snapshot = () => ({ preference: active, active: { id: active, icons: themes.get(active)?.icons }, themes: [] })
  const ctx = {
    effect: (run: () => (() => void) | void) => { const off = run(); if (typeof off === 'function') disposers.push(off) },
    locale: { register: () => () => undefined },
    on: (name: string, listener: () => void) => { (listeners[name] ??= []).push(listener) },
    theme: {
      register: (definition: { id: string; icons?: Record<string, string>; tokens?: Record<string, string> }) => {
        themes.set(definition.id, definition)
        log.push(`register ${definition.id}`)
        return () => {
          themes.delete(definition.id)
          log.push(`dispose ${definition.id}`)
          if (active === definition.id) { active = 'dark'; log.push('reset to default') }
        }
      },
      getTheme: snapshot,
      setTheme: (id: string) => { active = id; log.push(`set ${id}`); for (const l of listeners['theme/change'] ?? []) l() },
    },
    configForms: { get: () => ({ getSnapshot: () => ({ value: { preference: 'dark' } }), subscribe: () => () => undefined }) },
    slots: { register: () => () => undefined, inject: () => undefined },
  }
  const settings = {
    getSnapshot: () => ({ value }),
    subscribe: (listener: () => void) => { settingsListeners.add(listener); return () => { settingsListeners.delete(listener) } },
    set: async (key: keyof ThemeSettings, next: unknown) => {
      value = { ...value, [key]: next }
      for (const listener of [...settingsListeners]) listener()
      return true
    },
  }
  let row: { inject: () => { choosePack: (pack: string) => void; chooseTint: (tint: string) => void } } | undefined
  const compat = {
    hasIcon: () => true,
    report: (part: string, message: string) => { log.push(`report ${part}: ${message}`) },
    settingsRow: (register: (slot: string) => () => void) => {
      const original = ctx.slots.register
      ctx.slots.register = ((options: { id?: string; inject: () => never }) => {
        if (options.id === 'vesta-theme-icons') row = options
        return () => undefined
      }) as typeof original
      register('settings.general.item')
      ctx.slots.register = original
    },
  } as unknown as Compat
  applyTheme(ctx as unknown as Context, settings as never, compat)
  return { log, themes, active: () => active, choose: (pack: string) => row!.inject().choosePack(pack), save: (key: keyof ThemeSettings, next: unknown) => settings.set(key, next), chooseTint: (tint: string) => row!.inject().chooseTint(tint), unload: () => { for (const off of disposers.reverse()) off() } }
}


/** Let queued microtasks and timers run. */
export const settle = (): Promise<unknown> => new Promise(resolve => setTimeout(resolve, 0))
