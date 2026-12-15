/**
 * The theme part: registers the three Vesta palettes (OLED, Dark, Light: tokens plus the chosen icon pack) with DSH's
 * theme service, keeps the one matching the Appearance choice active, puts the theme's Appearance row in Settings in
 * place of DSH's, adds the Icons row, and mounts the global sheet (phone shell) and the viewport tracker.
 *
 * A theme's icons are part of its registration, so changing the icon pack registers the three palettes again under ids
 * that name the pack, switches to the matching one, then removes the previous three. DSH redraws its icon sprite on
 * that switch; the theme's own icons follow the kit's pack store. A pack fetched when chosen (Liquid glass) is shown once
 * it has arrived; until then the icons in use stay.
 *
 * The Appearance choice is two saved values: DSH's own theme preference (System, Dark or Light, in DSH's `ui-theme`
 * settings) and the theme's dark palette (Dark or OLED, in the theme's own settings row). A choice applies on the page
 * at once; the saved value follows, and a failed save is reported rather than silently undone.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigForm, Observable, ThemeSnapshot } from '../dsh.ts'
import type { Compat } from '../compat.ts'
import {
  asBasePreference, asDarkPalette, choiceOf, readPreview, resolvePalette, settingsOf, themeIdOf,
  PREVIEW_STORAGE_KEY, type AppearanceChoice, type BasePreference, type DarkPalette,
} from './appearance.ts'
import { AppearanceRow, type AppearanceRowInjected } from './AppearanceRow.tsx'
import { GalleryOverlay, type GalleryOverlayInjected } from './GalleryOverlay.tsx'
import { IconRow, type IconRowInjected } from './IconRow.tsx'
import { installInlineIcons } from './inline-icons.ts'
import { installVestaThemeApi } from './public-api.ts'
import {
  DEFAULT_ICON_PACK, asIconPack, asIconTint, iconPackStore, loadIconPack, packReady, packReplacements, restoreIconPack, type IconPackId, type IconTint,
} from '../kit/index.ts'
import { en } from './locales.ts'
import { PALETTES, asAccent, paletteTokens, withAccent, type AccentId, type PaletteId } from './palettes.ts'
import { installThemeStyles } from './styles.ts'
import { trackBrowserViewport } from './viewport.ts'

/** DSH's own theme settings row. */
const DSH_THEME_ROW = 'ui-theme'

/** The theme's saved settings it reads here (the full schema is the Host half's `Config`). */
export interface ThemeSettings {
  darkPalette: DarkPalette
  gallery: boolean
  /** Product name shown in the app (default Vesta). */
  brandName: string
  /** Environment badge beside the name, such as Stage; empty for none. */
  environmentBadge: string
  /** Plain-English rows for tools DSH has no view for (see `tools/rows.ts`). */
  toolRows: unknown
  /** Access modes that ask before they turn on, beyond DSH's full access and automatic review. */
  confirmAccessModes: unknown
  dangerAccessModes?: unknown
  /** The font pack: IBM Plex (default), Fira, Geist or System. */
  fontPack: string
  /** The answers' face: sans (default) or serif. */
  readingFont: string
  /** The icon pack: Phosphor (default), Solar, Liquid glass or DSH. */
  iconPack: string
  /** Liquid glass's tint: original, amber or sunset (default). */
  iconTint: string
  /** The uploaded font in use (asset id), empty for the pack's font. */
  font: string
  /** The uploaded mark in use (asset id), empty for the theme's own. */
  mark: string
  /** Hide workspaces and start every new chat in the fixed workspace. */
  hideWorkspaces: boolean
  /** The fixed workspace's folder path; empty for the first one made. */
  workspace: string
  /** The accent: amber (default) or blue (a native app's Local mode). */
  accent: string
}

/**
 * Install the theme part.
 * @param ctx - client context.
 * @param settings - the theme's own settings row.
 * @param compat - the compatibility module (slot names for this DSH version, and the report).
 */
export function applyTheme(ctx: Context, settings: ConfigForm<ThemeSettings>, compat: Compat): void {
  installThemeStyles(ctx)
  ctx.effect(trackBrowserViewport, 'vesta-theme: visual viewport')
  // English only: DSH's locale service requires a zh entry, which reuses the English copy.
  ctx.effect(() => ctx.locale.register('vesta-theme', { en, zh: en }), 'vesta-theme: theme copy')

  // The icon pack chosen on this page, held until its save is confirmed, so the row does not flick back meanwhile.
  let pendingPack: IconPackId | undefined
  const iconPack = (): IconPackId => pendingPack ?? asIconPack(settings.getSnapshot().value?.iconPack)
  // Liquid glass's tint, the same way.
  let pendingTint: IconTint | undefined
  const iconTint = (): IconTint => pendingTint ?? asIconTint(settings.getSnapshot().value?.iconTint)
  /**
   * What a set is registered under: the pack, and for Liquid glass its tint (each palette carries its own tinted icons).
   * @param pack - the pack.
   * @param tint - the tint.
   * @returns the id part naming them.
   */
  const packKey = (pack: IconPackId, tint: IconTint): string => pack === 'liquid' && tint !== 'original' ? `liquid-${tint}` : pack
  // A palette's accent is part of its registration too (DSH's tokens and the tinted icons follow it): another accent is
  // another set, registered and switched to the same way.
  const accent = (): AccentId => asAccent(settings.getSnapshot().value?.accent)
  const setKey = (pack: IconPackId, tint: IconTint, chosen: AccentId): string => {
    const key = packKey(pack, tint)
    if (chosen === 'amber') return key
    return key === 'phosphor' ? chosen : `${key}-${chosen}`
  }

  /** The three palettes registered with one pack's icons (Liquid glass tinted toward each palette's own accent). */
  interface PaletteSet { pack: IconPackId; tint: IconTint; accent: AccentId; key: string; dispose: () => void }
  const registerSet = (pack: IconPackId, tint: IconTint, chosen: AccentId): PaletteSet => {
    const key = setKey(pack, tint, chosen)
    const disposers = (Object.keys(PALETTES) as PaletteId[]).map((id) => {
      const palette = withAccent(PALETTES[id], chosen)
      const icons = packReplacements(pack, compat.hasIcon, { tint, accent: palette.accent })
      const definition = { id: themeIdOf(id, key), colorScheme: palette.scheme, tokens: paletteTokens(palette) }
      if (Object.keys(icons).length === 0) return ctx.theme.register(definition)
      try {
        return ctx.theme.register({ ...definition, icons })
      } catch (error) {
        // This DSH build rejected the icon set: keep the colours, report the icons (DIST-6).
        compat.report('icons', `DSH rejected the icon set (${error instanceof Error ? error.message : String(error)}); DSH's own icons stay.`)
        return ctx.theme.register(definition)
      }
    })
    return { pack, tint, accent: chosen, key, dispose: () => { for (const dispose of disposers) dispose() } }
  }
  let current: PaletteSet | undefined
  // Sets replaced by a pack change, removed once the page has switched to the new set (removing the active theme would
  // send DSH back to its default palette for a moment).
  const stale: PaletteSet[] = []
  ctx.effect(() => {
    // A fetched pack this browser keeps is drawn from the first paint; otherwise Phosphor until it arrives.
    const wanted = iconPack()
    current = registerSet(restoreIconPack(wanted) ? wanted : DEFAULT_ICON_PACK, iconTint(), accent())
    iconPackStore.set(current.pack)
    return () => {
      for (const set of stale.splice(0)) set.dispose()
      current?.dispose()
      current = undefined
      iconPackStore.set(DEFAULT_ICON_PACK)
    }
  }, 'vesta-theme: palettes')
  installInlineIcons(ctx)
  installVestaThemeApi(ctx)
  // Mark full-colour icon packs on the document for consumers styling their own controls.
  if (typeof document !== 'undefined') {
    ctx.effect(() => {
      const root = document.documentElement
      const apply = (): void => { root.toggleAttribute('data-vesta-icon-colour', iconPackStore.get() === 'liquid') }
      apply()
      const off = iconPackStore.subscribe(apply)
      return () => { off(); root.removeAttribute('data-vesta-icon-colour') }
    }, 'vesta-theme: colour icon mark')
  }

  const dshTheme: ConfigForm<{ preference: string }> = ctx.configForms.get(DSH_THEME_ROW)
  const media = typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-color-scheme: dark)')
  const storage = typeof localStorage === 'undefined' ? undefined : localStorage

  // A choice made on this page, applied before its save lands (the save echoes back through the forms).
  let pendingDark: DarkPalette | undefined
  const basePreference = (snapshot: ThemeSnapshot): BasePreference =>
    asBasePreference(dshTheme.getSnapshot().value?.preference) ?? asBasePreference(snapshot.preference) ?? 'system'
  const darkPalette = (): DarkPalette => pendingDark ?? asDarkPalette(settings.getSnapshot().value?.darkPalette)

  // The Appearance row reads the current choice through this observable (bound as `useAppearance`).
  let choice: AppearanceChoice = choiceOf(basePreference(ctx.theme.getTheme()), darkPalette())
  const listeners = new Set<() => void>()
  const appearance: Observable<AppearanceChoice> = {
    getSnapshot: () => choice,
    subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
  }
  const publish = (next: AppearanceChoice): void => {
    if (next === choice) return
    choice = next
    for (const listener of [...listeners]) listener()
  }

  // The Icons row reads the chosen pack through this observable (bound as `useIconPack`).
  const packListeners = new Set<() => void>()
  const packObservable: Observable<IconPackId> = {
    getSnapshot: iconPack,
    subscribe: (listener) => { packListeners.add(listener); return () => { packListeners.delete(listener) } },
  }
  const publishPack = (): void => { for (const listener of [...packListeners]) listener() }

  // Fetched packs on their way, and those that failed on this page (not asked for again until the page reloads).
  const fetchingPacks = new Set<IconPackId>()
  const failedPacks = new Set<IconPackId>()

  let scheduled = false
  // Set when this copy of the theme unloads (a reload, the plugin manager): its palettes are unregistered by then, so a
  // reconcile still queued must not select one of them.
  let disposed = false
  const reconcile = (): void => {
    // Switching inside a theme/change delivery would let the rest of that delivery hand listeners (the document
    // presenter) the older snapshot last; switch after it, before paint.
    if (scheduled || disposed) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      if (disposed) return
      const saved = settings.getSnapshot().value
      if (pendingDark !== undefined && asDarkPalette(saved?.darkPalette) === pendingDark) pendingDark = undefined
      if (pendingPack !== undefined && asIconPack(settings.getSnapshot().value?.iconPack) === pendingPack) pendingPack = undefined
      if (pendingTint !== undefined && asIconTint(settings.getSnapshot().value?.iconTint) === pendingTint) pendingTint = undefined
      if (current === undefined) return
      const wanted = iconPack()
      if (!packReady(wanted) && !restoreIconPack(wanted) && !failedPacks.has(wanted) && !fetchingPacks.has(wanted)) {
        fetchingPacks.add(wanted)
        void loadIconPack(wanted).then((ready) => {
          fetchingPacks.delete(wanted)
          if (ready) { reconcile(); return }
          failedPacks.add(wanted)
          compat.report('icons', `The ${wanted} icons could not be fetched; the icons in use stay.`)
        })
      }
      // The pack shown: the chosen one once it can draw, else the one in use.
      const pack = packReady(wanted) ? wanted : current.pack
      const tint = iconTint()
      if (setKey(pack, tint, accent()) !== current.key) {
        stale.push(current)
        current = registerSet(pack, tint, accent())
        iconPackStore.set(pack)
        publishPack()
      }
      const snapshot = ctx.theme.getTheme()
      const base = basePreference(snapshot)
      const palette = resolvePalette(base, darkPalette(), media?.matches === true, readPreview(storage))
      // The theme's own icons and the inline ones follow the shown palette's accent, as DSH's do through its palette.
      iconPackStore.setTint({ tint: current.tint, accent: withAccent(PALETTES[palette], current.accent).accent })
      const target = themeIdOf(palette, current.key)
      publish(choiceOf(base, darkPalette()))
      if (snapshot.active.id !== target) ctx.theme.setTheme(target)
      for (const set of stale.splice(0)) set.dispose()
    })
  }

  ctx.on('theme/change', () => { reconcile() })
  ctx.effect(() => dshTheme.subscribe(reconcile), 'vesta-theme: DSH appearance setting')
  ctx.effect(() => settings.subscribe(reconcile), 'vesta-theme: dark palette setting')
  if (media !== undefined) {
    ctx.effect(() => {
      media.addEventListener('change', reconcile)
      return () => { media.removeEventListener('change', reconcile) }
    }, 'vesta-theme: device colour scheme')
  }
  if (typeof window !== 'undefined') {
    const onStorage = (event: StorageEvent): void => { if (event.key === PREVIEW_STORAGE_KEY) reconcile() }
    ctx.effect(() => {
      window.addEventListener('storage', onStorage)
      return () => { window.removeEventListener('storage', onStorage) }
    }, 'vesta-theme: preview override')
  }
  // Unloading the theme returns the page to DSH's saved built-in preference.
  ctx.effect(() => () => {
    disposed = true
    const base = asBasePreference(dshTheme.getSnapshot().value?.preference) ?? 'system'
    if (!(['light', 'dark', 'system'] as const).includes(ctx.theme.getTheme().preference as BasePreference)) ctx.theme.setTheme(base)
  }, 'vesta-theme: restore DSH preference')
  reconcile()

  const choose = (next: AppearanceChoice): void => {
    const target = settingsOf(next, darkPalette())
    if (target.dark !== darkPalette()) {
      pendingDark = target.dark
      const refused = (why: string): void => {
        pendingDark = undefined
        compat.report('settings', `The dark palette could not be saved (${why}); it applies on this page only.`)
        reconcile()
      }
      settings.set('darkPalette', target.dark).then(
        (saved) => { if (!saved) refused('the harness refused the write') },
        (error: unknown) => { refused(error instanceof Error ? error.message : String(error)) },
      )
    }
    publish(next)
    ctx.theme.setTheme(target.base)
    reconcile()
  }

  compat.settingsRow((slot) => ctx.slots.register({
    name: slot,
    id: 'appearance',
    // Lower than DSH's own Appearance row (priority 0): this one renders in its place.
    priority: -1,
    order: 10,
    locale: 'vesta-theme',
    inject: (): AppearanceRowInjected => ({ hooks: { appearance }, choose }),
  }, AppearanceRow))

  // The Icons row reads the tint through this observable (bound as `useIconTint`).
  const tintObservable: Observable<IconTint> = {
    getSnapshot: iconTint,
    subscribe: (listener) => { packListeners.add(listener); return () => { packListeners.delete(listener) } },
  }
  const chooseTint = (tint: IconTint): void => {
    if (tint === iconTint()) return
    pendingTint = tint
    publishPack()
    reconcile()
    settings.set('iconTint', tint).then(
      (saved) => { if (!saved) compat.report('settings', 'The icon tint could not be saved; it applies on this page only.') },
      (error: unknown) => { compat.report('settings', `The icon tint could not be saved (${error instanceof Error ? error.message : String(error)}); it applies on this page only.`) },
    )
  }

  const choosePack = (pack: IconPackId): void => {
    if (pack === iconPack()) return
    pendingPack = pack
    publishPack()
    reconcile()
    const refused = (why: string): void => {
      compat.report('settings', `The icon pack could not be saved (${why}); it applies on this page only.`)
    }
    settings.set('iconPack', pack).then(
      (saved) => { if (!saved) refused('the harness refused the write') },
      (error: unknown) => { refused(error instanceof Error ? error.message : String(error)) },
    )
  }
  compat.settingsRow((slot) => ctx.slots.register({
    name: slot,
    id: 'vesta-theme-icons',
    // Before the Font row (10.6), which DSH's Font size row follows: the Font card then holds both.
    order: 10.5,
    locale: 'vesta-theme',
    inject: (): IconRowInjected => ({ hooks: { iconPack: packObservable, iconTint: tintObservable }, choosePack, chooseTint }),
  }, IconRow))

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'vesta-kit-gallery',
    inject: (): GalleryOverlayInjected => ({ enabled: () => settings.getSnapshot().value?.gallery === true, subscribe: (listener) => settings.subscribe(listener) }),
  }, GalleryOverlay))
}
