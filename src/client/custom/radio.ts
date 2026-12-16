/**
 * Keyboard behaviour for the theme's radio groups in Settings (the WAI-ARIA radio group pattern): the group is one Tab
 * stop, on the checked radio; the arrow keys move to the next or previous radio and choose it, wrapping at the ends;
 * Home and End go to the first and last. Other controls inside the group (a remove button beside a choice) keep their
 * own Tab stops.
 */
import type { KeyboardEvent } from 'react'

const STEP: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/**
 * The radio an arrow, Home or End key moves to.
 * @param key - the key pressed.
 * @param from - index of the focused radio.
 * @param count - how many radios the group has.
 * @returns the target index, or undefined when the key does not move.
 */
export function radioTarget(key: string, from: number, count: number): number | undefined {
  if (count === 0 || from < 0) return undefined
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  const step = STEP[key]
  return step === undefined ? undefined : (from + step + count) % count
}

/**
 * Key handler for an element with `role="radiogroup"`: moves focus between its enabled radios and chooses the one reached.
 * @param event - the key event, from the group or a radio inside it.
 */
export function radioKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const radios = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])'))
  const target = radioTarget(event.key, radios.indexOf(event.target as HTMLElement), radios.length)
  if (target === undefined) return
  event.preventDefault()
  const next = radios[target]
  if (next === undefined) return
  next.focus()
  if (next.getAttribute('aria-checked') !== 'true') next.click()
}

/**
 * The tab index of one radio: the checked radio is the group's Tab stop (the first radio when none is checked).
 * @param checked - whether this radio is checked.
 * @param fallback - whether this radio is the Tab stop when the group has no checked radio.
 * @returns 0 or -1.
 */
export function radioTabIndex(checked: boolean, fallback = false): 0 | -1 {
  return checked || fallback ? 0 : -1
}
