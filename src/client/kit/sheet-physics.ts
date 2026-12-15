/**
 * Sheet physics (06-ios #9, 03-motion F6): one set of rules for every sheet the theme draws or restyles, so they all
 * follow the finger and settle the same way. The kit's Sheet and the restyled DSH sheets (`sheets/drag.ts`) both read
 * them. Pure functions, so the decisions run under test.
 * @module
 */

/** Pixels of downward drag that close a sheet (or step it down a detent). */
export const DISMISS_DRAG = 90
/** Pixels of upward drag that raise a medium sheet to large. */
export const RAISE_DRAG = 60
/** Release speed, in px per ms, that counts as a flick (iOS's threshold is about the same). */
export const FLICK_VELOCITY = 0.5
/** How far back in time the release speed is measured, in ms. */
export const VELOCITY_WINDOW = 100
/** The shortest span, in ms, a speed is measured over: shorter spans (two events in one frame) are noise. */
export const MIN_VELOCITY_SPAN = 10
/** The furthest an upward drag past the sheet's top can stretch it, in px. */
export const RUBBER_LIMIT = 48

/**
 * Durations matching the motion tokens, for timers that must agree with a CSS transition. Keep them equal to
 * `--vesta-dur-base` and `--vesta-dur-slow` in theme/palettes.ts.
 */
export const DUR_BASE_MS = 200
export const DUR_SLOW_MS = 320

/** Below this width sheets are bottom sheets that drag; above it, centred panels (the kit Sheet and sheets/). */
export const PHONE_QUERY = '(max-width: 767.98px)'

/** The quickest and slowest a sheet takes to leave, in ms: a hard flick, and a release with no speed (dur-slow). */
export const EXIT_MIN_MS = 140
export const EXIT_MAX_MS = DUR_SLOW_MS

/** A sheet's exit: how long it takes and the curve it follows. */
export interface ExitMotion {
  readonly duration: number
  readonly easing: string
}

/**
 * The exit for a sheet a drag closed (03-motion P1-6): it keeps the finger's speed instead of starting again from rest.
 * The duration is the distance left over the release speed, kept between {@link EXIT_MIN_MS} and {@link EXIT_MAX_MS};
 * the curve starts at that speed (its first control point's slope) and eases to a stop at the bottom edge. A release
 * with no speed gets the theme's exit curve.
 * @param remaining - pixels between the sheet's current place and the bottom edge.
 * @param velocity - the release speed in px per ms (positive downward).
 * @returns the duration in ms and a CSS timing function.
 */
export function exitMotion(remaining: number, velocity: number): ExitMotion {
  if (!(velocity > 0) || !(remaining > 0)) return { duration: EXIT_MAX_MS, easing: 'var(--vesta-ease-exit)' }
  const duration = Math.round(Math.min(EXIT_MAX_MS, Math.max(EXIT_MIN_MS, remaining / Math.max(velocity, 1))))
  // Normalised starting slope: the release speed over the average speed of the whole exit.
  const slope = velocity * duration / remaining
  const x1 = 0.25
  const y1 = Math.min(1, Math.round(slope * x1 * 1000) / 1000)
  return { duration, easing: `cubic-bezier(${String(x1)}, ${String(y1)}, 0.5, 1)` }
}

/** The heights a sheet can rest at on the phone: about half the screen, or nearly all of it. */
export type Detent = 'medium' | 'large'

/** What a release does. */
export type Release =
  | { readonly kind: 'close' }
  | { readonly kind: 'settle'; readonly detent: Detent | undefined }

/** The state of a drag at the moment the finger lifts. */
export interface ReleaseInput {
  /** Downward distance since the drag started, in px (negative upward). */
  readonly offset: number
  /** Release speed, in px per ms (positive downward). */
  readonly velocity: number
  /** The detent the sheet rests at, or undefined for a content-sized sheet. */
  readonly detent?: Detent | undefined
  /** The detents the sheet offers (none for a content-sized sheet). */
  readonly detents?: readonly Detent[] | undefined
}

/**
 * Decide what a release does: a downward flick or a drag past {@link DISMISS_DRAG} closes the sheet, or steps a large
 * sheet down to medium when it has one; an upward flick or a drag past {@link RAISE_DRAG} raises a medium sheet to
 * large; anything else springs back.
 * @param input - the drag at release.
 * @returns the outcome.
 */
export function releaseOutcome({ offset, velocity, detent, detents = [] }: ReleaseInput): Release {
  const down = velocity > FLICK_VELOCITY || (offset > DISMISS_DRAG && velocity > -FLICK_VELOCITY)
  const up = velocity < -FLICK_VELOCITY || (offset < -RAISE_DRAG && velocity < FLICK_VELOCITY)
  if (down) {
    if (detent === 'large' && detents.includes('medium')) return { kind: 'settle', detent: 'medium' }
    return { kind: 'close' }
  }
  if (up && detent === 'medium' && detents.includes('large')) return { kind: 'settle', detent: 'large' }
  return { kind: 'settle', detent }
}

/**
 * Stretch an upward drag past the sheet's top with resistance, as iOS does: the further it goes, the less it moves.
 * @param offset - downward distance in px (negative upward).
 * @returns the distance to draw: unchanged downward, damped upward and never past {@link RUBBER_LIMIT}.
 */
export function rubberBand(offset: number): number {
  if (offset >= 0) return offset
  const pull = -offset
  return -RUBBER_LIMIT * (1 - 1 / (pull / RUBBER_LIMIT * 0.55 + 1))
}

/**
 * How far a downward drag has taken the sheet towards closed, for the backdrop's opacity.
 * @param offset - downward distance in px.
 * @param height - the sheet's height in px.
 * @returns 0 (at rest) to 1 (gone).
 */
export function dragProgress(offset: number, height: number): number {
  if (offset <= 0 || height <= 0) return 0
  return Math.min(1, offset / height)
}

/** Pointer samples for the release speed. */
export class VelocityTracker {
  private samples: { y: number; t: number }[] = []

  /**
   * Record a pointer position.
   * @param y - the pointer's y in px.
   * @param t - the time in ms.
   */
  add(y: number, t: number): void {
    this.samples.push({ y, t })
    while (this.samples.length > 2 && t - (this.samples[0]?.t ?? t) > VELOCITY_WINDOW) this.samples.shift()
  }

  /**
   * The speed over the last {@link VELOCITY_WINDOW} ms.
   * @returns px per ms, positive downward; 0 with fewer than two samples or a span under {@link MIN_VELOCITY_SPAN}.
   */
  velocity(): number {
    const first = this.samples[0]
    const last = this.samples[this.samples.length - 1]
    if (first === undefined || last === undefined || last.t - first.t < MIN_VELOCITY_SPAN) return 0
    return (last.y - first.y) / (last.t - first.t)
  }
}

/**
 * Whether the user asked for less motion.
 * @returns true under `prefers-reduced-motion: reduce`.
 */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
