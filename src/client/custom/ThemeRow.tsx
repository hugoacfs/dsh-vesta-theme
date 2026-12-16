/**
 * The Theme row in Settings (CUST-1, CUST-3, CUST-6): the fonts and marks this harness keeps, each previewed, with the
 * defaults first; tap one to use it everywhere, add one from a file, or remove one. Below them, anything of the theme
 * this harness cannot show (the compatibility report), when there is any.
 */
import { useRef } from 'react'
import type { ChangeEvent } from 'react'
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import type { CompatProblem } from '../compat.ts'
import { Icon, IconButton } from '../kit/index.ts'
import { assetUrl, type AssetsState } from './assets.ts'
import type { VestaCustomKey } from './locales.ts'
import { radioKeyDown, radioTabIndex } from './radio.ts'
import rows from '../theme/AppearanceRow.module.css'
import css from './ThemeRow.module.css'

/** What is in use: asset ids, empty for the defaults. */
export interface ThemeChoice { font: string; mark: string }

/** What the row's registration injects. */
export interface ThemeRowInjected {
  hooks: { assets: Observable<AssetsState>; choice: Observable<ThemeChoice>; problems: Observable<readonly CompatProblem[]> }
  choose: (kind: 'font' | 'mark', id: string) => void
  upload: (kind: 'font' | 'mark', file: File) => void
  remove: (id: string) => void
  defaultMark: string
}

/** Props of the row. */
export interface ThemeRowProps extends Omit<ThemeRowInjected, 'hooks'> {
  useAssets: SelectorHook<AssetsState>
  useChoice: SelectorHook<ThemeChoice>
  useProblems: SelectorHook<readonly CompatProblem[]>
  t: Translate<VestaCustomKey>
}


/** The family name an uploaded font is previewed and used under. */
export const fontFamilyOf = (id: string): string => `vesta-font-${id}`

/**
 * Render the row.
 * @param props - row props.
 * @returns the row.
 */
export function ThemeRow({ useAssets, useChoice, useProblems, choose, upload, remove, defaultMark, t }: ThemeRowProps) {
  const assets = useAssets(value => value)
  const choice = useChoice(value => value)
  const problems = useProblems(value => value)
  const fontInput = useRef<HTMLInputElement | null>(null)
  const markInput = useRef<HTMLInputElement | null>(null)
  const fonts = assets.entries.filter(entry => entry.kind === 'font')
  const marks = assets.entries.filter(entry => entry.kind === 'mark')
  const onFile = (kind: 'font' | 'mark') => (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file !== undefined) upload(kind, file)
  }

  return (
    <div className={css.row} data-vesta-row="custom" data-vesta-group="start end" data-vesta-theme-row="">
      <div className={rows.caption}>{t('title')}</div>
      <div className={css.hint}>{t('hint')}</div>

      <div className={css.label}>{t('font')}</div>
      <div className={css.choices} role="radiogroup" aria-label={t('font')} onKeyDown={radioKeyDown}>
        <button type="button" role="radio" aria-checked={choice.font === ''} tabIndex={radioTabIndex(choice.font === '', !fonts.some(font => font.id === choice.font))} data-vesta-choice="" className={css.fontChoice} onClick={() => { choose('font', '') }}>
          <span className={css.sample} style={{ fontFamily: 'var(--dsh-font-family-text-default)' }}>{t('sample')}</span>
          <span className={css.name}>{t('font.system')}</span>
        </button>
        {fonts.map(font => (
          <span key={font.id} className={css.item}>
            <button type="button" role="radio" aria-checked={choice.font === font.id} tabIndex={radioTabIndex(choice.font === font.id)} data-vesta-choice={font.id} className={css.fontChoice} onClick={() => { choose('font', font.id) }}>
              <span className={css.sample} style={{ fontFamily: `'${fontFamilyOf(font.id)}', inherit` }}>{t('sample')}</span>
              <span className={css.name}>{font.name}</span>
            </button>
            <IconButton icon="x" size="small" label={t('remove', { name: font.name })} className={css.remove} onClick={() => { remove(font.id) }} />
          </span>
        ))}
        <button type="button" className={css.add} data-vesta-choice="add" onClick={() => fontInput.current?.click()} disabled={assets.loading}>
          <Icon name="plus" />{assets.loading ? t('uploading') : t('upload.font')}
        </button>
        <input ref={fontInput} type="file" accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf" hidden onChange={onFile('font')} />
      </div>

      <div className={css.label}>{t('mark')}</div>
      <div className={css.marks} role="radiogroup" aria-label={t('mark')} onKeyDown={radioKeyDown}>
        <button type="button" role="radio" aria-checked={choice.mark === ''} tabIndex={radioTabIndex(choice.mark === '', !marks.some(mark => mark.id === choice.mark))} data-vesta-choice="" aria-label={t('mark.default')} className={css.markChoice} onClick={() => { choose('mark', '') }}>
          <img src={defaultMark} alt="" />
        </button>
        {marks.map(mark => (
          <span key={mark.id} className={css.item}>
            <button type="button" role="radio" aria-checked={choice.mark === mark.id} tabIndex={radioTabIndex(choice.mark === mark.id)} data-vesta-choice={mark.id} aria-label={mark.name} className={css.markChoice} onClick={() => { choose('mark', mark.id) }}>
              <img src={assetUrl(mark.id)} alt="" />
            </button>
            <IconButton icon="x" size="small" label={t('remove', { name: mark.name })} className={css.remove} onClick={() => { remove(mark.id) }} />
          </span>
        ))}
        <button type="button" className={css.addMark} data-vesta-choice="add" aria-label={t('upload.mark')} onClick={() => markInput.current?.click()} disabled={assets.loading}>
          <Icon name="plus" />
        </button>
        <input ref={markInput} type="file" accept=".png,.svg,image/png,image/svg+xml" hidden onChange={onFile('mark')} />
      </div>

      {assets.error === null ? null : <p className={css.error} role="alert">{assets.error}</p>}
      {problems.length === 0 ? null : (
        <div className={css.report}>
          <div className={css.label}>{t('report')}</div>
          <ul>{problems.map(p => <li key={`${p.part}:${p.message}`}><b>{p.part}</b>: {p.message}</li>)}</ul>
        </div>
      )}
    </div>
  )
}
