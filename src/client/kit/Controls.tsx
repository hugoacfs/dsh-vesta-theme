/**
 * iOS-style controls: switch, segmented control and stepper; and the
 * small live-state pieces (spinner, state dot, shimmering text) the running
 * step card uses.
 */
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Icon, type IconName, type IconWeight } from './Icon.tsx'
import type { StateTone } from './Pill.tsx'
import css from './Controls.module.css'

/** Switch props. */
export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Accessible name. */
  label: string
  disabled?: boolean | undefined
}

/**
 * Render an iOS switch.
 * @param props - switch props.
 * @returns a button with the switch role.
 */
export function Switch({ checked, onChange, label, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={clsx(css.switch, checked && css.on)}
      onClick={() => { onChange(!checked) }}
    >
      <span className={css.thumb} />
    </button>
  )
}

/** One segment. */
export interface Segment<T extends string> {
  id: T
  label: ReactNode
  icon?: IconName | undefined
  /** Tooltip, for a segment whose label is not shown (an icon-only segment keeps its name for screen readers). */
  title?: string | undefined
}

/** Segmented control props. */
export interface SegmentedProps<T extends string> {
  segments: readonly Segment<T>[]
  value: T
  onChange: (value: T) => void
  /** Accessible group name. */
  label: string
}

/**
 * Render an iOS segmented control.
 * @param props - segmented control props.
 * @returns a radio group.
 */
export function Segmented<T extends string>({ segments, value, onChange, label }: SegmentedProps<T>) {
  return (
    <div className={css.segmented} role="radiogroup" aria-label={label}>
      {segments.map(segment => (
        <button
          key={segment.id}
          type="button"
          role="radio"
          aria-checked={segment.id === value}
          title={segment.title}
          className={clsx(css.segment, segment.id === value && css.segmentOn)}
          onClick={() => { onChange(segment.id) }}
        >
          {segment.icon !== undefined ? <Icon name={segment.icon} weight={segment.id === value ? 'fill' : 'regular'} className={css.segmentIcon} /> : null}
          <span>{segment.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Stepper props. */
export interface StepperProps {
  value: number
  min: number
  max: number
  step?: number | undefined
  onChange: (value: number) => void
  /** Accessible name of the value. */
  label: string
  /** Text after the value, for example "px". */
  unit?: string | undefined
}

/**
 * Render an iOS stepper with its value.
 * @param props - stepper props.
 * @returns a group with minus, value and plus.
 */
export function Stepper({ value, min, max, step = 1, onChange, label, unit }: StepperProps) {
  return (
    <div className={css.stepper} role="group" aria-label={label}>
      <button type="button" className={css.stepButton} aria-label={`${label} −`} disabled={value <= min} onClick={() => { onChange(Math.max(min, value - step)) }}>−</button>
      <span className={css.stepValue} aria-live="polite">{value}{unit !== undefined ? <span className={css.unit}>{unit}</span> : null}</span>
      <button type="button" className={css.stepButton} aria-label={`${label} +`} disabled={value >= max} onClick={() => { onChange(Math.min(max, value + step)) }}>+</button>
    </div>
  )
}

/** Spinner props. */
export interface SpinnerProps {
  size?: number | undefined
  className?: string | undefined
}

/**
 * Render the amber running spinner.
 * @param props - spinner props.
 * @returns a decorative span.
 */
export function Spinner({ size = 16, className }: SpinnerProps) {
  return <span className={clsx(css.spinner, className)} style={{ width: size, height: size }} aria-hidden="true" />
}

/** State dot props. */
export interface StateDotProps {
  tone: StateTone
  icon: IconName
  /** Running dots spin a ring around the icon. */
  running?: boolean | undefined
  weight?: IconWeight | undefined
  className?: string | undefined
}

/**
 * Render a step marker: a round dot carrying its state colour (amber running,
 * green done, red error), with the step's icon inside.
 * @param props - dot props.
 * @returns a decorative span.
 */
export function StateDot({ tone, icon, running = false, weight = 'regular', className }: StateDotProps) {
  return (
    <span className={clsx(css.dot, css[`dot-${tone}`], running && css.dotRunning, className)} aria-hidden="true">
      <Icon name={icon} weight={weight} />
    </span>
  )
}

/** Shimmer props. */
export interface ShimmerProps {
  children: ReactNode
  /** Run the shimmer; off renders plain text. */
  active?: boolean | undefined
  className?: string | undefined
}

/**
 * Render text with a soft moving highlight while something is in progress.
 * @param props - shimmer props.
 * @returns a span element.
 */
export function Shimmer({ children, active = true, className }: ShimmerProps) {
  return <span className={clsx(active && css.shimmer, className)}>{children}</span>
}
