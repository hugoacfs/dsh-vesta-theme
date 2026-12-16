/**
 * The Font row in Settings: the theme's font packs (IBM Plex, Fira, Geist, System) as a row of
 * tiles under Appearance, each a specimen and its name drawn in its own face. Saved per harness (the theme setting
 * `fontPack`). The row opens the Font card (captioned above it), which DSH's Font size row closes. A font added in
 * "Your font and mark", and DSH's own font lists, still come first. Under the packs, the Answers choice (theme setting
 * `readingFont`): her answers in the UI's sans (the default: one family for the whole app) or in the reading serif.
 */
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import { FONT_PACKS, packPreviewFamily, type FontPackId, type ReadingFont } from '../theme/fontpacks.ts'
import { Segments, Tiles } from './Choices.tsx'
import type { VestaCustomKey } from './locales.ts'
import css from '../theme/AppearanceRow.module.css'

/** What the row's registration injects: the chosen pack and answers' face, and saving them. */
export interface FontRowInjected {
  hooks: { fontPack: Observable<FontPackId>; readingFont: Observable<ReadingFont> }
  choosePack: (pack: FontPackId) => void
  chooseReading: (face: ReadingFont) => void
}

/** Props the row receives. */
export interface FontRowProps {
  useFontPack: SelectorHook<FontPackId>
  choosePack: (pack: FontPackId) => void
  useReadingFont: SelectorHook<ReadingFont>
  chooseReading: (face: ReadingFont) => void
  t: Translate<VestaCustomKey>
}

const LABEL: Record<FontPackId, VestaCustomKey> = { plex: 'pack.plex', fira: 'pack.fira', geist: 'pack.geist', system: 'pack.system' }
const READING: readonly ReadingFont[] = ['serif', 'sans']
const READING_LABEL: Record<ReadingFont, VestaCustomKey> = { serif: 'reading.serif', sans: 'reading.sans' }

/**
 * Render the Font row.
 * @param props - row props.
 * @returns the row.
 */
export function FontRow({ useFontPack, choosePack, useReadingFont, chooseReading, t }: FontRowProps) {
  const pack = useFontPack(value => value)
  const reading = useReadingFont(value => value)
  return (
    <div className={css.group} data-vesta-row="font" data-vesta-group="start" data-vesta-font-row="">
      <div className={css.caption}>{t('pack.title')}</div>
      <Tiles
        label={t('pack.title')}
        value={pack}
        onChange={choosePack}
        choices={FONT_PACKS.map((id) => {
          const face = { fontFamily: packPreviewFamily(id) }
          return { id, name: t(LABEL[id]), nameStyle: face, preview: <span className={css.specimen} style={face}>{t('pack.specimen')}</span> }
        })}
      />
      <div className={css.hint}>{t('pack.hint')}</div>
      <div className={css.subChoice} data-vesta-reading-choice="">
        <div className={css.subTitle}>{t('reading.title')}</div>
        <Segments label={t('reading.title')} value={reading} onChange={chooseReading} choices={READING.map(id => ({ id, name: t(READING_LABEL[id]) }))} />
        <div className={css.hint}>{t('reading.hint')}</div>
      </div>
    </div>
  )
}
