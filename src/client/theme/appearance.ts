/**
 * Picks the active Vesta palette for this page. DSH's own Appearance setting
 * (`ui-theme.preference`: light, dark or system) stays the saved light/dark
 * choice; this plugin's `darkPalette` setting (dark or oled) says which dark
 * palette to use. The registered Vesta themes are selected in memory only
 * (DSH's theme service does not save non-built-in ids), so devices showing
 * the same harness never overwrite each other's resolved palette.
 */
import type { PaletteId } from './palettes.ts'

/** DSH's saved Appearance preference. */
export type BasePreference = 'light' | 'dark' | 'system'

/** This plugin's saved dark-palette choice. */
export type DarkPalette = 'dark' | 'oled'

/** What the Appearance row shows and sets. */
export type AppearanceChoice = 'system' | 'oled' | 'dark' | 'light'

/** Per-browser preview override, set by the screenshot script and the Theme card's live preview. */
export const PREVIEW_STORAGE_KEY = 'vesta-theme.preview-palette'

/**
 * Registered theme id of one palette carrying one icon pack. Phosphor, the default pack, keeps the plain id.
 * @param palette - the palette.
 * @param pack - the icon pack the registered theme carries.
 * @returns the theme id.
 */
export function themeIdOf(palette: PaletteId, pack: string = 'phosphor'): string {
  return pack === 'phosphor' ? `vesta-${palette}` : `vesta-${palette}-${pack}`
}

/**
 * Resolve the palette to show.
 * @param base - DSH's saved Appearance preference.
 * @param dark - the saved dark palette.
 * @param systemDark - whether the device currently prefers dark.
 * @param preview - a per-browser preview override, if any.
 * @returns the palette id.
 */
export function resolvePalette(base: BasePreference, dark: DarkPalette, systemDark: boolean, preview: PaletteId | undefined): PaletteId {
  if (preview !== undefined) return preview
  if (base === 'light') return 'light'
  if (base === 'dark') return dark
  return systemDark ? dark : 'light'
}

/**
 * The Appearance choice the saved settings represent.
 * @param base - DSH's saved Appearance preference.
 * @param dark - the saved dark palette.
 * @returns the row selection.
 */
export function choiceOf(base: BasePreference, dark: DarkPalette): AppearanceChoice {
  if (base === 'dark') return dark
  return base
}

/**
 * The settings a row choice writes.
 * @param choice - the selected Appearance choice.
 * @param currentDark - the saved dark palette (System and Light keep it).
 * @returns DSH's preference and the dark palette to save.
 */
export function settingsOf(choice: AppearanceChoice, currentDark: DarkPalette): { base: BasePreference; dark: DarkPalette } {
  if (choice === 'oled' || choice === 'dark') return { base: 'dark', dark: choice }
  return { base: choice, dark: currentDark }
}

/**
 * Read the preview override from this browser's storage.
 * @param storage - the page's localStorage, when available.
 * @returns a palette id, or undefined when unset or invalid.
 */
export function readPreview(storage: Pick<Storage, 'getItem'> | undefined): PaletteId | undefined {
  let value: string | null = null
  try {
    value = storage?.getItem(PREVIEW_STORAGE_KEY) ?? null
  } catch {
    // Storage access can throw in private modes or sandboxed frames; no override then.
    return undefined
  }
  return value === 'oled' || value === 'dark' || value === 'light' ? value : undefined
}

/**
 * Narrow an untrusted settings value to a base preference.
 * @param value - value read from the settings snapshot.
 * @returns the preference, or undefined.
 */
export function asBasePreference(value: unknown): BasePreference | undefined {
  return value === 'light' || value === 'dark' || value === 'system' ? value : undefined
}

/**
 * Narrow an untrusted settings value to a dark palette.
 * @param value - value read from the settings snapshot.
 * @returns the dark palette, defaulting to Dark.
 */
export function asDarkPalette(value: unknown): DarkPalette {
  return value === 'oled' ? 'oled' : 'dark'
}

