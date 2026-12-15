/**
 * The choice controls of the theme's Settings rows: a row of preview tiles (each a small picture of the choice with its
 * name under it) and a segmented control, both radio groups with arrow keys (see `radio.ts`). Selection is neutral: a
 * heavier ring and name, never the accent (the accent means action or life).
 */
import type { CSSProperties, ReactNode } from 'react'
import { radioKeyDown, radioTabIndex } from './radio.ts'
import css from '../theme/AppearanceRow.module.css'

/** One choice. */
export interface Choice<T extends string> {
  id: T
  /** The name shown, and the radio's accessible name. */
  name: string
  /** The tile's picture (decorative). */
  preview?: ReactNode
  /** Style of the name (a font tile draws it in its own face). */
  nameStyle?: CSSProperties | undefined
}

/** Props of both controls. */
export interface ChoicesProps<T extends string> {
  /** Accessible group name. */
  label: string
  choices: readonly Choice<T>[]
  value: T
  onChange: (value: T) => void
}

/**
 * Render preview tiles as a radio group.
 * @param props - the choices, the chosen one and choosing.
 * @returns the group.
 */
export function Tiles<T extends string>({ label, choices, value, onChange }: ChoicesProps<T>) {
  const known = choices.some(choice => choice.id === value)
  return (
    <div className={css.tiles} role="radiogroup" aria-label={label} onKeyDown={radioKeyDown}>
      {choices.map((choice, index) => (
        <button
          key={choice.id}
          type="button"
          role="radio"
          aria-checked={choice.id === value}
          tabIndex={radioTabIndex(choice.id === value, !known && index === 0)}
          className={css.tile}
          data-vesta-choice={choice.id}
          onClick={() => { onChange(choice.id) }}
        >
          <span className={css.preview} aria-hidden="true">{choice.preview}</span>
          <span className={css.tileName} style={choice.nameStyle}>{choice.name}</span>
        </button>
      ))}
    </div>
  )
}

/**
 * Render a segmented control as a radio group.
 * @param props - the choices, the chosen one and choosing.
 * @returns the group.
 */
export function Segments<T extends string>({ label, choices, value, onChange }: ChoicesProps<T>) {
  const known = choices.some(choice => choice.id === value)
  return (
    <div className={css.segments} role="radiogroup" aria-label={label} onKeyDown={radioKeyDown}>
      {choices.map((choice, index) => (
        <button
          key={choice.id}
          type="button"
          role="radio"
          aria-checked={choice.id === value}
          tabIndex={radioTabIndex(choice.id === value, !known && index === 0)}
          className={css.segment}
          data-vesta-choice={choice.id}
          onClick={() => { onChange(choice.id) }}
        >
          {choice.name}
        </button>
      ))}
    </div>
  )
}
