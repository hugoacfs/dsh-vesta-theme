/**
 * Vesta Appearance row: System, OLED, Dark and Light as a row of small previews, each a miniature of the app in that
 * palette. It stands in for DSH's Appearance row through the list slot's
 * shadowing (same id, lower priority), so Settings shows one row. The row opens the Appearance group of Settings: its
 * caption sits above the group's card (see `styles/settings.css`).
 */
import type { CSSProperties } from 'react'
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import type { AppearanceChoice } from './appearance.ts'
import { Tiles } from '../custom/Choices.tsx'
import { PALETTES, type PaletteId } from './palettes.ts'
import type { VestaThemeKey } from './locales.ts'
import css from './AppearanceRow.module.css'

/** What the theme part injects: the current choice (bound by DSH's renderer as `useAppearance`) and saving one. */
export interface AppearanceRowInjected {
  hooks: { appearance: Observable<AppearanceChoice> }
  choose: (choice: AppearanceChoice) => void
}

/** Props the row receives. */
export interface AppearanceRowProps {
  useAppearance: SelectorHook<AppearanceChoice>
  choose: (choice: AppearanceChoice) => void
  t: Translate<VestaThemeKey>
}

const CHOICES: readonly { id: AppearanceChoice; label: VestaThemeKey }[] = [
  { id: 'system', label: 'appearance.system' },
  { id: 'oled', label: 'appearance.oled' },
  { id: 'dark', label: 'appearance.dark' },
  { id: 'light', label: 'appearance.light' },
]

/**
 * A palette's colours for one miniature, as custom properties (the accent follows the page's, so a blue harness shows blue).
 * @param id - the palette.
 * @returns the style to put on the miniature.
 */
export function miniatureColours(id: PaletteId): CSSProperties {
  const p = PALETTES[id]
  return {
    '--mini-sidebar': p.sidebar, '--mini-canvas': p.canvas, '--mini-surface': p.surface, '--mini-bubble': p.bubble,
    '--mini-ink': p.label1, '--mini-ink-quiet': p.label4, '--mini-line': p.border2,
  } as CSSProperties
}

/**
 * A miniature of the app in one palette: the sidebar, two lines of a reply, a message bubble and the composer.
 * @param props - the palette, and whether this is the dark half of the System preview.
 * @returns the miniature (decorative).
 */
function Miniature({ palette, half = false }: { palette: PaletteId; half?: boolean }) {
  return (
    <span className={half ? `${css.mini} ${css.miniHalf}` : css.mini} style={miniatureColours(palette)} data-vesta-miniature={palette}>
      <span className={css.miniSidebar}><i /><i /><i /></span>
      <span className={css.miniChat}>
        <span className={css.miniBubble} />
        <span className={css.miniLine} />
        <span className={`${css.miniLine} ${css.miniLineShort}`} />
        <span className={css.miniComposer}><b /></span>
      </span>
    </span>
  )
}

/**
 * Render the Appearance row.
 * @param props - row props.
 * @returns the row element tree.
 */
export function AppearanceRow({ t, useAppearance, choose }: AppearanceRowProps) {
  const choice = useAppearance(value => value)
  return (
    <div className={css.group} data-vesta-row="appearance" data-vesta-group="start">
      <div className={css.caption}>{t('appearance.title')}</div>
      <Tiles
        label={t('appearance.title')}
        value={choice}
        onChange={choose}
        choices={CHOICES.map(({ id, label }) => ({
          id,
          name: t(label),
          preview: id === 'system'
            ? <><Miniature palette="light" /><Miniature palette="dark" half /></>
            : <Miniature palette={id} />,
        }))}
      />
      <div className={css.hint}>{t('appearance.hint')}</div>
    </div>
  )
}
