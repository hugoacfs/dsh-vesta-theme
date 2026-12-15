/**
 * The customisation part (CUST): the Font row (the font packs) and the Theme row in Settings, and applying the fonts
 * page-wide in one stylesheet: first the packs' faces and the chosen pack's stacks, then every uploaded font (declared
 * with `@font-face`, so the row can preview it) with the chosen one leading the pack, so an upload wins over the pack.
 * Also the chosen mark wherever the theme shows its mark.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { Compat } from '../compat.ts'
import type { ConfigForm, Observable } from '../dsh.ts'
import { createAssetsClient, assetUrl, type AssetsState } from './assets.ts'
import { ThemeRow, fontFamilyOf, type ThemeChoice, type ThemeRowInjected } from './ThemeRow.tsx'
import { FontRow, type FontRowInjected } from './FontRow.tsx'
import { READING_ATTRIBUTE, asFontPack, asReadingFont, packSheet, packStacks, type FontPackId, type ReadingFont } from '../theme/fontpacks.ts'
import { en } from './locales.ts'

/**
 * The theme's font stylesheet: the packs, then the stored fonts and the chosen one (which leads the pack's stacks).
 * @param fonts - stored fonts.
 * @param chosen - the chosen font's id, or empty.
 * @param pack - the chosen font pack.
 * @returns CSS text.
 */
export function fontSheet(fonts: readonly { id: string; type: string }[], chosen: string, pack: FontPackId = 'system'): string {
  const stacks = packStacks(pack)
  const faces = fonts.map(font => `@font-face{font-family:'${fontFamilyOf(font.id)}';src:url('${assetUrl(font.id)}');font-display:swap}`)
  const use = fonts.some(font => font.id === chosen)
    ? `body{--dsh-font-family-text-default:'${fontFamilyOf(chosen)}', ${stacks.text} !important;--vesta-font-display:'${fontFamilyOf(chosen)}', ${stacks.display} !important}`
    : ''
  return [packSheet(pack), ...faces, use].filter(rule => rule !== '').join('\n')
}

/** The theme's chosen assets and font pack, read from its settings. */
export interface ChoiceSettings { font: unknown; mark: unknown; fontPack: unknown; readingFont?: unknown }

/**
 * Install customisation.
 * @param ctx - the theme's context.
 * @param compat - the compatibility module (its report shows in the row).
 * @param settings - the theme's settings.
 * @param defaultMark - the theme's own mark.
 * @returns the mark in use, as an observable address.
 */
export function applyCustom(ctx: Context, compat: Compat, settings: ConfigForm<ChoiceSettings>, defaultMark: string): Observable<string> {
  ctx.effect(() => ctx.locale.register('vesta-custom', { en, zh: en }), 'vesta-theme: customisation copy')
  const assets = createAssetsClient()
  let choiceValue: ThemeChoice = { font: '', mark: '' }
  const readChoice = (): ThemeChoice => {
    const value = settings.getSnapshot().value
    const next = { font: typeof value?.font === 'string' ? value.font : '', mark: typeof value?.mark === 'string' ? value.mark : '' }
    if (next.font !== choiceValue.font || next.mark !== choiceValue.mark) choiceValue = next
    return choiceValue
  }
  const choice: Observable<ThemeChoice> = { getSnapshot: readChoice, subscribe: listener => settings.subscribe(listener) }
  // The pack chosen in this page; held until the save is confirmed, so the row does not flick back meanwhile.
  let pendingPack: FontPackId | undefined
  const readPack = (): FontPackId => pendingPack ?? asFontPack(settings.getSnapshot().value?.fontPack)
  const packListeners = new Set<() => void>()
  const fontPack: Observable<FontPackId> = {
    getSnapshot: readPack,
    subscribe: (listener) => {
      packListeners.add(listener)
      const off = settings.subscribe(listener)
      return () => { packListeners.delete(listener); off() }
    },
  }
  const packChanged = (): void => { renderFonts(); for (const listener of packListeners) listener() }
  // Her answers' face, the same way; put on the root as data-vesta-reading, which conversation.css keys on.
  let pendingReading: ReadingFont | undefined
  const readReading = (): ReadingFont => pendingReading ?? asReadingFont(settings.getSnapshot().value?.readingFont)
  const readingListeners = new Set<() => void>()
  const readingFont: Observable<ReadingFont> = {
    getSnapshot: readReading,
    subscribe: (listener) => {
      readingListeners.add(listener)
      const off = settings.subscribe(listener)
      return () => { readingListeners.delete(listener); off() }
    },
  }
  let markReading = (): void => {}
  const readingChanged = (): void => { markReading(); for (const listener of readingListeners) listener() }
  if (typeof document !== 'undefined') {
    ctx.effect(() => {
      const root = document.documentElement
      markReading = () => { root.setAttribute(READING_ATTRIBUTE, readReading()) }
      markReading()
      const off = settings.subscribe(markReading)
      return () => { off(); markReading = () => {}; root.removeAttribute(READING_ATTRIBUTE) }
    }, 'vesta-theme: reading face')
  }
  const markUrl = (): string => {
    const id = readChoice().mark
    return id !== '' && assets.state.getSnapshot().entries.some(entry => entry.id === id && entry.kind === 'mark') ? assetUrl(id) : defaultMark
  }
  let markValue = defaultMark
  const mark: Observable<string> = {
    getSnapshot: () => { const next = markUrl(); if (next !== markValue) markValue = next; return markValue },
    subscribe: (listener) => {
      const offs = [settings.subscribe(listener), assets.state.subscribe(listener)]
      return () => { for (const off of offs) off() }
    },
  }

  let renderFonts = (): void => {}
  if (typeof document !== 'undefined') {
    ctx.effect(() => {
      const tag = document.createElement('style')
      tag.dataset.vestaCss = 'fonts'
      document.head.appendChild(tag)
      const render = (): void => {
        tag.textContent = fontSheet(assets.state.getSnapshot().entries.filter(entry => entry.kind === 'font'), readChoice().font, readPack())
      }
      render()
      renderFonts = render
      const offs = [assets.state.subscribe(render), settings.subscribe(render)]
      void assets.refresh()
      return () => { for (const off of offs) off(); tag.remove() }
    }, 'vesta-theme: fonts')
  }

  const save = (key: 'font' | 'mark', id: string): void => {
    settings.set(key, id).then((saved) => {
      if (!saved) compat.report('settings', `The ${key} choice could not be saved; it is not in use.`)
    }, () => { compat.report('settings', `The ${key} choice could not be saved; it is not in use.`) })
  }
  const injected = (): ThemeRowInjected => ({
    hooks: { assets: assets.state as Observable<AssetsState>, choice, problems: compat.problems },
    choose: save,
    upload: (kind, file) => { void assets.upload(kind, file).then((entry) => { if (entry !== undefined) save(kind, entry.id) }) },
    remove: (id) => {
      const current = readChoice()
      if (current.font === id) save('font', '')
      if (current.mark === id) save('mark', '')
      void assets.remove(id)
    },
    defaultMark,
  })
  const choosePack = (pack: FontPackId): void => {
    pendingPack = pack
    packChanged()
    settings.set('fontPack', pack).then((saved) => {
      if (!saved) compat.report('settings', 'The font pack could not be saved; it applies on this page only.')
      else pendingPack = undefined
      packChanged()
    }, () => { compat.report('settings', 'The font pack could not be saved; it applies on this page only.') })
  }
  const chooseReading = (face: ReadingFont): void => {
    pendingReading = face
    readingChanged()
    settings.set('readingFont', face).then((saved) => {
      if (!saved) compat.report('settings', 'The answers\' font could not be saved; it applies on this page only.')
      else pendingReading = undefined
      readingChanged()
    }, () => { compat.report('settings', 'The answers\' font could not be saved; it applies on this page only.') })
  }
  compat.settingsRow(slot => ctx.slots.register({
    name: slot, id: 'vesta-theme-fonts', order: 10.6, locale: 'vesta-custom',
    inject: (): FontRowInjected => ({ hooks: { fontPack, readingFont }, choosePack, chooseReading }),
  }, FontRow))
  compat.settingsRow(slot => ctx.slots.register({ name: slot, id: 'vesta-theme-custom', order: 11, locale: 'vesta-custom', inject: injected }, ThemeRow))
  return mark
}
