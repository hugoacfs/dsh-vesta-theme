// @vitest-environment jsdom
/** The compatibility module uses the slot this DSH has, and reports what is missing instead of failing. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import { createCompat } from '../src/client/compat.ts'

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

/** A context whose slot service declares the given slots at once. */
function fakeContext(declared: readonly string[]) {
  const effects: (() => void)[] = []
  const injected: string[] = []
  const ctx = {
    effect: (open: () => (() => void) | void) => { const close = open(); if (close) effects.push(close) },
    slots: {
      inject: (slot: string, factory: () => unknown) => { injected.push(slot); if (declared.includes(slot)) factory() },
    },
  } as unknown as Context
  return { ctx, injected, close: () => { for (const close of effects) close() } }
}

describe('compatibility', () => {
  it('registers the settings row in the slot this DSH declares', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx } = fakeContext(['settings.general.group.display.item'])
    const compat = createCompat(ctx, {})
    const used: string[] = []
    compat.settingsRow((slot) => { used.push(slot); return () => {} })
    expect(used).toEqual(['settings.general.group.display.item'])
  })

  it('reports a slot that never appears, after the app has settled', () => {
    vi.useFakeTimers()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ctx } = fakeContext([])
    const compat = createCompat(ctx, {})
    compat.whenDeclared('conversation.session.header', 'header', () => () => {})
    expect(compat.problems.getSnapshot()).toEqual([])
    vi.advanceTimersByTime(9000)
    expect(compat.problems.getSnapshot()).toEqual([{ part: 'header', message: expect.stringContaining('conversation.session.header') }])
    expect(warn).toHaveBeenCalledOnce()
  })

  it('reports nothing for a slot that appears', () => {
    vi.useFakeTimers()
    const { ctx } = fakeContext(['conversation.session.header'])
    const compat = createCompat(ctx, {})
    compat.whenDeclared('conversation.session.header', 'header', () => () => {})
    vi.advanceTimersByTime(9000)
    expect(compat.problems.getSnapshot()).toEqual([])
  })

  it('knows a DSH without an icon table has no icons to replace', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const compat = createCompat(fakeContext([]).ctx, null)
    expect(compat.hasIcon('dsw-icon-search-outline-regular')).toBe(false)
    expect(compat.problems.getSnapshot()[0]?.part).toBe('icons')
  })
})
