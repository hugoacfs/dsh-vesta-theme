import { describe, expect, it } from 'vitest'
import { asDarkPalette, choiceOf, readPreview, resolvePalette, settingsOf, PREVIEW_STORAGE_KEY } from '../src/client/theme/appearance.ts'

describe('palette choice', () => {
  it('follows the device under System, with the saved dark style at night', () => {
    expect(resolvePalette('system', 'oled', true, undefined)).toBe('oled')
    expect(resolvePalette('system', 'dark', true, undefined)).toBe('dark')
    expect(resolvePalette('system', 'oled', false, undefined)).toBe('light')
  })

  it('pins Light, Dark and OLED regardless of the device', () => {
    expect(resolvePalette('light', 'oled', true, undefined)).toBe('light')
    expect(resolvePalette('dark', 'dark', false, undefined)).toBe('dark')
    expect(resolvePalette('dark', 'oled', false, undefined)).toBe('oled')
  })

  it('lets a per-browser preview override win', () => {
    expect(resolvePalette('light', 'dark', false, 'oled')).toBe('oled')
  })

  it('round-trips between the four row choices and the two saved settings', () => {
    for (const choice of ['system', 'oled', 'dark', 'light'] as const) {
      const saved = settingsOf(choice, 'dark')
      expect(choiceOf(saved.base, saved.dark)).toBe(choice)
    }
    // System and Light keep the dark style picked earlier.
    expect(settingsOf('system', 'oled')).toEqual({ base: 'system', dark: 'oled' })
  })

  it('reads only valid values from storage and settings', () => {
    expect(readPreview({ getItem: k => (k === PREVIEW_STORAGE_KEY ? 'light' : null) })).toBe('light')
    expect(readPreview({ getItem: () => 'neon' })).toBeUndefined()
    expect(readPreview({ getItem: () => { throw new Error('blocked') } })).toBeUndefined()
    expect(asDarkPalette('oled')).toBe('oled')
    expect(asDarkPalette(undefined)).toBe('dark')
  })
})

