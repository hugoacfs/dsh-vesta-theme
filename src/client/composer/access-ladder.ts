/**
 * The access ladder: the chat's access modes as the access control shows them, from least access to most. Pure
 * functions, so the order, the tones and the glyphs run under test.
 *
 * - **Order.** DSH's built-in modes have a known place (read only, workspace write, automatic review, full access);
 *   a mode the harness adds keeps its catalogue order among its peers: after workspace write when it is an ordinary
 *   mode, at the top when it asks first (it lets the agent go further than the usual limits, or it would not ask).
 * - **Tone.** How loud the pill is: `quiet` at the usual modes (read only, workspace write: no fill, tertiary ink),
 *   `set` for another ordinary mode (the pill's neutral fill: not the usual, nothing to fear), `elevated` for a mode
 *   that asks first (the warning's wash and ink, always).
 * @module
 */
import type { AccessMode } from '../dsh.ts'

/** DSH's built-in modes that always ask first: full access and automatic review. */
export const ALWAYS_CONFIRM = ['danger-full-access', 'auto'] as const

/** The mode a chat starts in. */
export const DEFAULT_ACCESS = 'workspace-write'

/** The built-in modes' places on the ladder; a mode the harness adds is placed by {@link ladderRank}. */
const RANK: Readonly<Record<string, number>> = { 'read-only': 0, 'workspace-write': 1, 'custom': 2, 'auto': 3, 'danger-full-access': 4 }

/** How loud the access pill is (the module's notes). */
export type AccessTone = 'quiet' | 'set' | 'elevated'

/**
 * Whether a mode asks before it turns on: the built-in risky modes and the theme's `confirmAccessModes` setting.
 * @param value - the mode's value.
 * @param confirmModes - the extra modes that ask first.
 * @returns true for a mode that asks first.
 */
export function isElevated(value: string, confirmModes: readonly string[]): boolean {
  return (ALWAYS_CONFIRM as readonly string[]).includes(value) || confirmModes.includes(value)
}

/**
 * A mode's place on the ladder.
 * @param value - the mode's value.
 * @param confirmModes - the extra modes that ask first.
 * @returns a number: lower is less access.
 */
export function ladderRank(value: string, confirmModes: readonly string[]): number {
  const known = RANK[value]
  if (known !== undefined) return known
  return isElevated(value, confirmModes) ? 5 : 2
}

/**
 * The modes from least access to most; modes of equal rank keep the catalogue's order.
 * @param modes - the harness's catalogue.
 * @param confirmModes - the extra modes that ask first.
 * @returns a new array, ordered.
 */
export function arrangeLadder(modes: readonly AccessMode[], confirmModes: readonly string[]): AccessMode[] {
  return modes
    .map((mode, index) => ({ mode, index, rank: ladderRank(mode.value, confirmModes) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(entry => entry.mode)
}

/**
 * How loud the pill is for a mode.
 * @param value - the current mode's value.
 * @param confirmModes - the extra modes that ask first.
 * @returns its tone.
 */
export function accessTone(value: string, confirmModes: readonly string[]): AccessTone {
  if (isElevated(value, confirmModes)) return 'elevated'
  return value === DEFAULT_ACCESS || value === 'read-only' ? 'quiet' : 'set'
}

/** The glyphs the access control draws: looking only, the shield of the usual limits, the shield that warns. */
export type AccessGlyph = 'eye' | 'shield' | 'shield-warning'

/**
 * A mode's glyph: read only looks and touches nothing (the eye, calmer still than the shield); a mode that asks first
 * carries the warning shield; every other mode the plain shield.
 * @param value - the mode's value.
 * @param confirmModes - the extra modes that ask first.
 * @returns the icon name.
 */
export function accessGlyph(value: string, confirmModes: readonly string[]): AccessGlyph {
  if (isElevated(value, confirmModes)) return 'shield-warning'
  return value === 'read-only' ? 'eye' : 'shield'
}
