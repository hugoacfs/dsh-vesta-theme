/**
 * The Icons row in Settings: the theme's icon packs (Phosphor, Solar, Liquid glass, and DSH's own) as one
 * segmented control under Appearance, with a strip of icons drawn in the chosen pack, and for Liquid glass its tint
 * (original, amber or sunset). Saved per harness (the theme settings `iconPack` and `iconTint`); a choice redraws every
 * icon on the page at once.
 */
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import { Icon, ICON_PACKS, ICON_TINTS, Segmented, type IconName, type IconPackId, type IconTint } from '../kit/index.ts'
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

/** The sample strip: icons seen across the app. */
const SAMPLE: readonly IconName[] = ['magnifying-glass', 'note-pencil', 'folder', 'gear-six', 'microphone', 'brain', 'push-pin', 'trash', 'check-circle', 'bell']

/**
 * Render the Icons row.
 * @param props - row props.
 * @returns the row.
 */
export function IconRow({ useIconPack, useIconTint, choosePack, chooseTint, t }: IconRowProps) {
  const pack = useIconPack(value => value)
  const tint = useIconTint(value => value)
  return (
    <div className={css.group} data-vesta-icon-row="">
      <div className={css.title}>{t('icons.title')}</div>
      <div className={css.hint}>{t('icons.hint')}</div>
      <Segmented label={t('icons.title')} value={pack} onChange={choosePack} segments={ICON_PACKS.map(id => ({ id, label: t(LABEL[id]) }))} />
      {pack === 'liquid'
        ? <div className={css.subChoice} data-vesta-icon-tint="">
          <div className={css.hint}>{t('icons.tint.hint')}</div>
          <Segmented label={t('icons.tint.title')} value={tint} onChange={chooseTint} segments={ICON_TINTS.map(id => ({ id, label: t(TINT_LABEL[id]) }))} />
        </div>
        : null}
      <div className={css.iconSample} aria-hidden="true">
        {SAMPLE.map(name => <Icon key={name} name={name} pack={pack} size={20} />)}
      </div>
    </div>
  )
}
