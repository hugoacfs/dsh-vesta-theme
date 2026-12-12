/**
 * Vesta Appearance row: System, OLED, Dark and Light as one segmented control.
 * It stands in for DSH's Appearance row through the list
 * slot's shadowing (same id, lower priority), so Settings shows one row.
 */
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import type { AppearanceChoice } from './appearance.ts'
import { Segmented, type IconName } from '../kit/index.ts'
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

const CHOICES: readonly { id: AppearanceChoice; label: VestaThemeKey; icon: IconName }[] = [
  { id: 'system', label: 'appearance.system', icon: 'circle-half' },
  { id: 'oled', label: 'appearance.oled', icon: 'moon-stars' },
  { id: 'dark', label: 'appearance.dark', icon: 'moon' },
  { id: 'light', label: 'appearance.light', icon: 'sun' },
]

/**
 * Render the Appearance row.
 * @param props - row props.
 * @returns the row element tree.
 */
export function AppearanceRow({ t, useAppearance, choose }: AppearanceRowProps) {
  const choice = useAppearance(value => value)
  return (
    <div className={css.group}>
      <div className={css.title}>{t('appearance.title')}</div>
      <div className={css.hint}>{t('appearance.hint')}</div>
      <Segmented
        label={t('appearance.title')}
        value={choice}
        onChange={choose}
        segments={CHOICES.map(({ id, label, icon }) => ({ id, label: t(label), icon }))}
      />
    </div>
  )
}
