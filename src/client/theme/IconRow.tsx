/**
 * The Icons row in Settings: the theme's icon packs (Phosphor, Solar, Liquid glass, and DSH's own) as
 * a card of tiles under Appearance, captioned above the card, each showing a few everyday icons drawn in its own pack, and for Liquid glass its
 * tint (original, amber or sunset). Saved per harness (the theme settings `iconPack` and `iconTint`); a choice redraws
 * every icon on the page at once.
 */
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import { Icon, ICON_PACKS, ICON_TINTS, type IconName, type IconPackId, type IconTint } from '../kit/index.ts'
import { Segments, Tiles } from '../custom/Choices.tsx'
import type { VestaThemeKey } from './locales.ts'
import css from './AppearanceRow.module.css'

/** What the row's registration injects: the chosen pack and choosing one. */
export interface IconRowInjected {
  hooks: { iconPack: Observable<IconPackId>; iconTint: Observable<IconTint> }
  choosePack: (pack: IconPackId) => void
  chooseTint: (tint: IconTint) => void
}

/** Props the row receives. */
export interface IconRowProps {
  useIconPack: SelectorHook<IconPackId>
  useIconTint: SelectorHook<IconTint>
  choosePack: (pack: IconPackId) => void
  chooseTint: (tint: IconTint) => void
  t: Translate<VestaThemeKey>
}

const LABEL: Record<IconPackId, VestaThemeKey> = { phosphor: 'icons.phosphor', solar: 'icons.solar', liquid: 'icons.liquid', dsh: 'icons.dsh' }
const TINT_LABEL: Record<IconTint, VestaThemeKey> = { original: 'icons.tint.original', amber: 'icons.tint.amber', sunset: 'icons.tint.sunset' }

/** Each tile's sample: three icons seen across the app. */
export const ICON_SAMPLE: readonly IconName[] = ['magnifying-glass', 'note-pencil', 'gear-six']

/**
 * Render the Icons row.
 * @param props - row props.
 * @returns the row.
 */
export function IconRow({ useIconPack, useIconTint, choosePack, chooseTint, t }: IconRowProps) {
  const pack = useIconPack(value => value)
  const tint = useIconTint(value => value)
  return (
    <div className={css.group} data-vesta-row="icons" data-vesta-group="start" data-vesta-icon-row="">
      <div className={css.caption}>{t('icons.title')}</div>
      <Tiles
        label={t('icons.title')}
        value={pack}
        onChange={choosePack}
        choices={ICON_PACKS.map(id => ({
          id,
          name: t(LABEL[id]),
          preview: <span className={css.iconSample}>{ICON_SAMPLE.map(name => <Icon key={name} name={name} pack={id} />)}</span>,
        }))}
      />
      <div className={css.hint}>{t('icons.hint')}</div>
      {pack === 'liquid'
        ? <div className={css.subChoice} data-vesta-icon-tint="">
          <div className={css.subTitle}>{t('icons.tint.title')}</div>
          <Segments label={t('icons.tint.title')} value={tint} onChange={chooseTint} choices={ICON_TINTS.map(id => ({ id, name: t(TINT_LABEL[id]) }))} />
          <div className={css.hint}>{t('icons.tint.hint')}</div>
        </div>
        : null}
    </div>
  )
}
