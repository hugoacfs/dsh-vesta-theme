/**
 * Buttons: rounded-rectangle and pill buttons in four tones,
 * and circular icon buttons. Amber fills carry dark ink (white on the amber
 * fails text contrast). Touch targets are 44 px on coarse pointers.
 */
import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'
import css from './Button.module.css'

/** Visual tone. */
export type ButtonTone = 'primary' | 'secondary' | 'plain' | 'destructive'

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

/** Icon button props. */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName
  /** Accessible name (required: the button has no text). */
  label: string
  tone?: 'plain' | 'filled' | 'accent' | 'contrast' | undefined
  size?: 'small' | 'medium' | 'large' | undefined
  /** Selected state: the icon switches to its fill weight. */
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
