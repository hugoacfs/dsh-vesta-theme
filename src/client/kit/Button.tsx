/**
 * Buttons: text buttons in five tones and icon
 * buttons. `primary` is the accent fill (fire means act here: one per
 * screen), `secondary` the neutral fill, `ghost` no fill with the primary
 * label, `plain` no fill with the accent ink (a link-like action),
 * `destructive` the error ink. Amber fills carry dark ink (white on the amber
 * fails text contrast). Every button shrinks a little while pressed, and
 * touch targets are 44 px on coarse pointers (the visual stays its size; a
 * transparent hit area grows around it).
 */
import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'
import css from './Button.module.css'

/** Visual tone. */
export type ButtonTone = 'primary' | 'secondary' | 'ghost' | 'plain' | 'destructive'

/** Button props. */
export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  tone?: ButtonTone | undefined
  size?: 'small' | 'medium' | 'large' | undefined
  /** Pill shape instead of a rounded rectangle. */
  pill?: boolean | undefined
  icon?: IconName | undefined
  /** Stretch to the container width. */
  block?: boolean | undefined
  children?: ReactNode
}

/**
 * Render a text button.
 * @param props - button props.
 * @returns a button element.
 */
export function Button({ tone = 'secondary', size = 'medium', pill = false, icon, block = false, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={clsx(css.button, css[tone], css[size], pill && css.pill, block && css.block, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} weight={tone === 'primary' ? 'bold' : 'regular'} /> : null}
      {children}
    </button>
  )
}

/** Icon button tone. */
export type IconButtonTone = 'plain' | 'filled' | 'accent' | 'contrast'

/** Icon button props. */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName
  /** Accessible name (required: the button has no text). */
  label: string
  /** `plain` (no fill), `filled` (neutral fill), `accent` (the accent fill: act here), `contrast` (the label colour, for stop). */
  tone?: IconButtonTone | undefined
  size?: 'small' | 'medium' | 'large' | undefined
  /** Selected (toggled on) state: a neutral selection fill, and the icon switches to its fill weight. */
  selected?: boolean | undefined
}

/**
 * Render a circular icon button.
 * @param props - icon button props.
 * @returns a button element.
 */
export function IconButton({ icon, label, tone = 'plain', size = 'medium', selected = false, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={selected ? true : undefined}
      className={clsx(css.iconButton, css[`icon-${tone}`], css[`icon-${size}`], className)}
      {...rest}
    >
      <Icon name={icon} weight={selected ? 'fill' : tone === 'accent' || tone === 'contrast' ? 'bold' : 'regular'} />
    </button>
  )
}
