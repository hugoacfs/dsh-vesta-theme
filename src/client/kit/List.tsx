/**
 * Cards and inset grouped lists: information grouped into
 * rounded sections; rows separated by hairlines that stop short of the
 * leading edge, as in iOS Settings.
 */
import clsx from 'clsx'
import type { HTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'
import css from './List.module.css'

/** Card props. */
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Padding inside the card. */
  padded?: boolean | undefined
  /** Tint the card with a state wash (for example the running amber card). */
  tone?: 'plain' | 'accent' | 'error' | undefined
}

/**
 * Render a card.
 * @param props - card props.
 * @returns a div element.
 */
export function Card({ padded = true, tone = 'plain', className, ...rest }: CardProps) {
  return <div className={clsx(css.card, padded && css.padded, css[`card-${tone}`], className)} {...rest} />
}

/** Grouped list props. */
export interface ListGroupProps {
  /** Section label above the group (small, uppercase). */
  label?: ReactNode
  /** Footnote under the group. */
  footer?: ReactNode
  children: ReactNode
  className?: string | undefined
}

/**
 * Render an inset grouped list section.
 * @param props - group props.
 * @returns a section element.
 */
export function ListGroup({ label, footer, children, className }: ListGroupProps) {
  return (
    <section className={clsx(css.section, className)}>
      {label !== undefined ? <div className={css.sectionLabel}>{label}</div> : null}
      <div className={css.group}>{children}</div>
      {footer !== undefined ? <div className={css.footer}>{footer}</div> : null}
    </section>
  )
}

/** List row props. */
export interface ListRowProps {
  /** Leading icon in a rounded square, or any leading element. */
  icon?: IconName | undefined
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  /** Trailing element (a value, switch, badge or time). */
  trailing?: ReactNode
  /** Show a chevron: the row opens something. */
  chevron?: boolean | undefined
  onClick?: (() => void) | undefined
  selected?: boolean | undefined
  className?: string | undefined
}

/**
 * Render one list row; with `onClick` the row is a button.
 * @param props - row props.
 * @returns a row element.
 */
export function ListRow({ icon, leading, title, subtitle, trailing, chevron = false, onClick, selected = false, className }: ListRowProps) {
  const body = (
    <>
      {leading ?? (icon !== undefined ? <span className={css.leadIcon}><Icon name={icon} /></span> : null)}
      <span className={css.text}>
        <span className={css.title}>{title}</span>
        {subtitle !== undefined ? <span className={css.subtitle}>{subtitle}</span> : null}
      </span>
      {trailing !== undefined ? <span className={css.trailing}>{trailing}</span> : null}
      {chevron ? <Icon name="caret-right" className={css.chevron} /> : null}
    </>
  )
  const classes = clsx(css.row, selected && css.rowSelected, (icon !== undefined || leading !== undefined) && css.withLead, className)
  return onClick === undefined
    ? <div className={classes}>{body}</div>
    : <button type="button" className={clsx(classes, css.rowButton)} aria-current={selected ? true : undefined} onClick={onClick}>{body}</button>
}
