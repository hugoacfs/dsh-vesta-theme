/**
 * Pills, chips and badges. A pill is a compact rounded label
 * or toggle; a chip is the composer's control (icon, label, chevron); a badge
 * marks a state with its colour (amber running, green done, yellow warning,
 * red error) — the same meaning everywhere (LOOK-12).
 */
import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'
import css from './Pill.module.css'

/** State tones shared by badges, dots and step markers. */
export type StateTone = 'neutral' | 'accent' | 'running' | 'done' | 'warning' | 'error' | 'info'

/** Pill props. */
export interface PillProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon?: IconName | undefined
  /** Selected pills fill with the accent wash. */
  selected?: boolean | undefined
  /** Trailing chevron, for pills that open something. */
  chevron?: boolean | undefined
  children?: ReactNode
}

/**
 * Render a pill button.
 * @param props - pill props.
 * @returns a button element.
 */
export function Pill({ icon, selected = false, chevron = false, className, children, type = 'button', ...rest }: PillProps) {
  return (
    <button type={type} aria-pressed={selected ? true : undefined} className={clsx(css.pill, selected && css.selected, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} weight={selected ? 'fill' : 'regular'} className={css.icon} /> : null}
      {children}
      {chevron ? <Icon name="caret-down" className={css.chevron} /> : null}
    </button>
  )
}

/** Chip props: the composer controls (access mode, profile, model). */
export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon?: IconName | undefined
  /** Label; hidden at phone width when `compact` is set, leaving the icon. */
  children?: ReactNode
  compact?: boolean | undefined
  /** Tints the chip to mark a sensitive state (for example Server access). */
  tone?: 'neutral' | 'warning' | undefined
}

/**
 * Render a composer chip.
 * @param props - chip props.
 * @returns a button element.
 */
export function Chip({ icon, compact = false, tone = 'neutral', className, children, type = 'button', ...rest }: ChipProps) {
  return (
    <button type={type} className={clsx(css.chip, compact && css.compact, tone === 'warning' && css.warning, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} className={css.icon} /> : null}
      {children !== undefined ? <span className={css.chipLabel}>{children}</span> : null}
      <Icon name="caret-down" className={css.chevron} />
    </button>
  )
}

/** Badge props. */
export interface BadgeProps {
  tone?: StateTone | undefined
  children: ReactNode
  className?: string | undefined
}

/**
 * Render a small state badge.
 * @param props - badge props.
 * @returns a span element.
 */
export function Badge({ tone = 'accent', children, className }: BadgeProps) {
  return <span className={clsx(css.badge, css[`tone-${tone}`], className)}>{children}</span>
}
