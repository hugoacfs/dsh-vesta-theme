/**
 * The Font row in Settings: the theme's font packs (IBM Plex, Fira, Geist, System) as one
 * segmented control under Appearance, each name drawn in its own pack. Saved per harness (the theme setting `fontPack`).
 * A font added in the Theme row, and DSH's own font lists, still come first.
 */
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import { Segmented } from '../kit/index.ts'
import { FONT_PACKS, packPreviewFamily, type FontPackId } from '../theme/fontpacks.ts'
import type { VestaCustomKey } from './locales.ts'
import css from '../theme/AppearanceRow.module.css'

/** What the row's registration injects: the chosen pack and saving one. */
export interface FontRowInjected {
  hooks: { fontPack: Observable<FontPackId> }
  choosePack: (pack: FontPackId) => void
}

/** Props the row receives. */
export interface FontRowProps {
  useFontPack: SelectorHook<FontPackId>
  choosePack: (pack: FontPackId) => void
  t: Translate<VestaCustomKey>
}

const LABEL: Record<FontPackId, VestaCustomKey> = { plex: 'pack.plex', fira: 'pack.fira', geist: 'pack.geist', system: 'pack.system' }

/**
 * Render the Font row.
 * @param props - row props.
 * @returns the row.
 */
export function FontRow({ useFontPack, choosePack, t }: FontRowProps) {
  const pack = useFontPack(value => value)
  return (
    <div className={css.group} data-vesta-font-row="">
      <div className={css.title}>{t('pack.title')}</div>
      <div className={css.hint}>{t('pack.hint')}</div>
      <Segmented
        label={t('pack.title')}
        value={pack}
        onChange={choosePack}
        segments={FONT_PACKS.map(id => ({ id, label: <span style={{ fontFamily: packPreviewFamily(id) }}>{t(LABEL[id])}</span> }))}
      />
    </div>
  )
}
