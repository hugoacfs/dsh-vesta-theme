/**
 * The compatibility module (DIST-3, DIST-6): where the theme decides, on the running DSH, what it can use. Each part
 * asks it for the DSH names it needs; a name this DSH lacks leaves that part to DSH's own UI and lands in the report
 * (`problems`), shown in the theme's settings and the browser console. The DSH names themselves are in `dsh.ts`.
 */
import type { Context } from '@deepseek-ai/cordis'
import { ICON_SYMBOLS } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Dispose, Observable } from './dsh.ts'

/** One thing the theme could not use on this DSH. */
export interface CompatProblem {
  part: string
  message: string
}

/** The compatibility module's face. */
export interface Compat {
  /** Whether this DSH build has a product icon symbol id. */
  hasIcon(id: string): boolean
  /** Record a part that is off or partly off. */
  report(part: string, message: string): void
  /** Register into the slot that lists Settings' general rows on this DSH; reported if none appears. */
  settingsRow(register: (slot: string) => Dispose): void
  /** Register once `slot` is declared; reported if it never is. */
  whenDeclared(slot: string, part: string, register: () => Dispose | Generator<Dispose, void, unknown>): void
  /** Everything reported so far. */
  readonly problems: Observable<readonly CompatProblem[]>
}

/** Slot names that hold Settings' general rows, newest DSH last (0.2.2-rc.5 has the first). */
export const SETTINGS_ROW_SLOTS = ['settings.general.item', 'settings.general.group.display.item'] as const

/** How long after start a slot that never appeared is reported. */
const SETTLE_MS = 8000

/**
 * Create the compatibility module for one theme lifetime.
 * @param ctx - the theme's context.
 * @param symbols - DSH's icon symbol table (the web app's shared module; null when this DSH has none; injectable for tests).
 * @returns the module.
 */
export function createCompat(ctx: Context, symbols: Readonly<Record<string, unknown>> | null = ICON_SYMBOLS ?? null): Compat {
  let problems: readonly CompatProblem[] = []
  const listeners = new Set<() => void>()
  const report = (part: string, message: string): void => {
    if (problems.some(p => p.part === part && p.message === message)) return
    problems = [...problems, { part, message }]
    console.warn(`[vesta-theme] ${part}: ${message}`)
    for (const listener of [...listeners]) listener()
  }
  const pending = new Map<string, string>()
  const timers: ReturnType<typeof setTimeout>[] = []
  ctx.effect(() => () => { for (const timer of timers) clearTimeout(timer) }, 'vesta-theme: compatibility timers')
  const watch = (key: string, part: string, message: string): void => {
    pending.set(key, part)
    timers.push(setTimeout(() => { if (pending.has(key)) report(part, message) }, SETTLE_MS))
  }

  if (symbols === null) report('icons', 'This DSH has no icon symbol table; DSH\'s own icons stay.')

  return {
    hasIcon: id => symbols !== null && Object.hasOwn(symbols, id),
    report,
    whenDeclared(slot, part, register) {
      watch(slot, part, `DSH slot "${slot}" never appeared; this part stays DSH's own.`)
      ctx.slots.inject(slot, () => { pending.delete(slot); return register() })
    },
    settingsRow(register) {
      const key = 'settings rows'
      watch(key, 'settings', `None of DSH's settings row slots (${SETTINGS_ROW_SLOTS.join(', ')}) appeared; the theme's rows are not in Settings.`)
      let used: string | undefined
      for (const slot of SETTINGS_ROW_SLOTS) {
        ctx.slots.inject(slot, () => {
          pending.delete(key)
          if (used !== undefined && used !== slot) return undefined
          used = slot
          const dispose = register(slot)
          return () => { dispose(); if (used === slot) used = undefined }
        })
      }
    },
    problems: {
      getSnapshot: () => problems,
      subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    },
  }
}
