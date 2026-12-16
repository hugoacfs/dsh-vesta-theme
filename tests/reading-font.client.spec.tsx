// @vitest-environment jsdom
/**
 * Her answers' face: the theme setting `readingFont` (serif by default, or sans) is declared in the host
 * schema, put on the page root as `data-vesta-reading` (conversation.css keys the answers' face on it), and offered in
 * the Font row as a segmented Answers choice.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Config } from '../src/index.ts'
import { applyCustom, type ChoiceSettings } from '../src/client/custom/index.ts'
import { FontRow, type FontRowInjected, type FontRowProps } from '../src/client/custom/FontRow.tsx'
import { en as customEn } from '../src/client/custom/locales.ts'
import { READING_ATTRIBUTE, asReadingFont } from '../src/client/theme/fontpacks.ts'

afterEach(() => { cleanup(); document.documentElement.removeAttribute(READING_ATTRIBUTE); vi.unstubAllGlobals() })

describe('readingFont', () => {
  it('is declared with the sans as its default, and reads anything unknown as the sans', () => {
    const read = (input: object): unknown => (Config(input as never).readingFont as unknown as { get(): unknown }).get()
    expect(read({})).toBe('sans')
    expect(read({ readingFont: 'serif' })).toBe('serif')
    expect([asReadingFont('sans'), asReadingFont('serif'), asReadingFont(undefined), asReadingFont('comic')]).toEqual(['sans', 'serif', 'sans', 'sans'])
  })

  it('marks the page root, follows the saved value and a choice made in the row, and leaves the root clean on unload', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    let value: ChoiceSettings = { font: '', mark: '', fontPack: 'system' }
    const listeners = new Set<() => void>()
    const settings = {
      getSnapshot: () => ({ value }),
      subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
      set: vi.fn((key: string, next: unknown) => { value = { ...value, [key]: next }; for (const l of listeners) l(); return Promise.resolve(true) }),
    }
    const disposers: (() => void)[] = []
    let injected: (() => FontRowInjected) | undefined
    const ctx = {
      effect: (fn: () => (() => void) | void) => { const off = fn(); if (off) disposers.push(off) },
      locale: { register: () => () => {} },
      slots: { register: (entry: { id: string; inject: () => unknown }) => { if (entry.id === 'vesta-theme-fonts') injected = entry.inject as () => FontRowInjected; return () => {} } },
    }
    const compat = { settingsRow: (register: (slot: string) => unknown) => register('settings'), report: vi.fn(), problems: { getSnapshot: () => [], subscribe: () => () => {} } }
    applyCustom(ctx as never, compat as never, settings as never, 'mark.svg')
    const root = document.documentElement
    expect(root.getAttribute(READING_ATTRIBUTE)).toBe('sans')
    value = { ...value, readingFont: 'serif' }
    for (const l of listeners) l()
    expect(root.getAttribute(READING_ATTRIBUTE)).toBe('serif')
    injected!().chooseReading('sans')
    expect(root.getAttribute(READING_ATTRIBUTE)).toBe('sans')
    injected!().chooseReading('serif')
    expect(root.getAttribute(READING_ATTRIBUTE)).toBe('serif')
    expect(settings.set).toHaveBeenCalledWith('readingFont', 'serif')
    await Promise.resolve()
    for (const off of disposers) off()
    expect(root.hasAttribute(READING_ATTRIBUTE)).toBe(false)
  })

  it('is chosen in the Font row as a segmented Answers control', () => {
    const chosen: string[] = []
    const props = {
      useFontPack: (select: (value: 'system') => unknown) => select('system'),
      choosePack: () => undefined,
      useReadingFont: (select: (value: 'serif') => unknown) => select('serif'),
      chooseReading: (face: string) => { chosen.push(face) },
      t: (key: keyof typeof customEn) => customEn[key],
    } as unknown as FontRowProps
    render(<FontRow {...props} />)
    const group = screen.getByRole('radiogroup', { name: 'Answers' })
    expect(screen.getByRole('radio', { name: 'Serif' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Sans' }))
    expect(chosen).toEqual(['sans'])
    expect(group.closest('[data-vesta-reading-choice]')).not.toBeNull()
  })
})
