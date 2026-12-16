/** One set of sheet physics for the kit Sheet and the restyled DSH sheets: flicks, thresholds, detents, rubber band. */
import { describe, expect, it } from 'vitest'
import {
  DISMISS_DRAG, FLICK_VELOCITY, RAISE_DRAG, RUBBER_LIMIT, VelocityTracker, dragProgress, releaseOutcome, rubberBand,
} from '../src/client/kit/sheet-physics.ts'

describe('release', () => {
  it('closes a content-sized sheet past the distance threshold or on a downward flick, and only then', () => {
    expect(releaseOutcome({ offset: DISMISS_DRAG + 1, velocity: 0 })).toEqual({ kind: 'close' })
    expect(releaseOutcome({ offset: DISMISS_DRAG, velocity: 0 })).toEqual({ kind: 'settle', detent: undefined })
    expect(releaseOutcome({ offset: 30, velocity: FLICK_VELOCITY + 0.1 })).toEqual({ kind: 'close' })
    expect(releaseOutcome({ offset: 30, velocity: 0.2 })).toEqual({ kind: 'settle', detent: undefined })
  })

  it('springs back when a long drag ends moving up (the finger changed its mind)', () => {
    expect(releaseOutcome({ offset: 150, velocity: -1 })).toEqual({ kind: 'settle', detent: undefined })
  })

  it('steps between detents: large down to medium, medium up to large, medium down to closed', () => {
    const detents = ['medium', 'large'] as const
    expect(releaseOutcome({ offset: 200, velocity: 0, detent: 'large', detents })).toEqual({ kind: 'settle', detent: 'medium' })
    expect(releaseOutcome({ offset: -RAISE_DRAG - 1, velocity: 0, detent: 'medium', detents })).toEqual({ kind: 'settle', detent: 'large' })
    expect(releaseOutcome({ offset: -10, velocity: -1, detent: 'medium', detents })).toEqual({ kind: 'settle', detent: 'large' })
    expect(releaseOutcome({ offset: 120, velocity: 0, detent: 'medium', detents })).toEqual({ kind: 'close' })
    expect(releaseOutcome({ offset: -200, velocity: 0, detent: 'large', detents })).toEqual({ kind: 'settle', detent: 'large' })
  })
})

describe('rubber band', () => {
  it('leaves a downward drag alone and damps an upward one within its limit', () => {
    expect(rubberBand(70)).toBe(70)
    expect(rubberBand(-10)).toBeLessThan(0)
    expect(rubberBand(-10)).toBeGreaterThan(-10)
    expect(rubberBand(-10_000)).toBeGreaterThan(-RUBBER_LIMIT)
  })

  it('fades the backdrop with the drag', () => {
    expect(dragProgress(-20, 400)).toBe(0)
    expect(dragProgress(100, 400)).toBe(0.25)
    expect(dragProgress(900, 400)).toBe(1)
  })
})

describe('velocity', () => {
  it('measures the last 100 ms and ignores spans too short to trust', () => {
    const tracker = new VelocityTracker()
    tracker.add(0, 0)
    tracker.add(10, 2)
    expect(tracker.velocity()).toBe(0)
    tracker.add(100, 50)
    tracker.add(300, 250)
    tracker.add(400, 300)
    expect(tracker.velocity()).toBe(2)
  })
})
