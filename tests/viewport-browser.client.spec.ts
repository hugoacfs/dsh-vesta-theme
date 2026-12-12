// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HEIGHT_PROPERTY, KEYBOARD_ATTRIBUTE, trackBrowserViewport } from '../src/client/theme/viewport.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('browser viewport measurement', () => {
  it('fits an already-open keyboard when Safari reports the visual height through innerHeight', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const viewport = Object.assign(new EventTarget(), { height: 450, scale: 1, offsetTop: 0 })
    vi.stubGlobal('visualViewport', viewport)
    vi.stubGlobal('innerHeight', 450)
    const measurements = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      // The CSS viewport remains 800 px, independently of the overridden root.
      expect(this.style.height).toBe('100dvh')
      expect(this.getAttribute('aria-hidden')).toBe('true')
      return new DOMRect(0, 0, 0, 800)
    })
    const before = document.body.childElementCount
    const stop = trackBrowserViewport()
    try {
      expect(document.documentElement.hasAttribute(KEYBOARD_ATTRIBUTE)).toBe(true)
      expect(document.documentElement.style.getPropertyValue(HEIGHT_PROPERTY)).toBe('450px')
      expect(document.body.childElementCount).toBe(before + 1)
      viewport.dispatchEvent(new Event('resize'))
      expect(document.documentElement.style.getPropertyValue(HEIGHT_PROPERTY)).toBe('450px')
      viewport.height = 800
      window.dispatchEvent(new Event('pageshow'))
      expect(document.documentElement.hasAttribute(KEYBOARD_ATTRIBUTE)).toBe(false)
      expect(document.documentElement.style.getPropertyValue(HEIGHT_PROPERTY)).toBe('')
    } finally {
      stop()
    }
    expect(document.body.childElementCount).toBe(before)
    measurements.mockClear()
    viewport.dispatchEvent(new Event('resize'))
    window.dispatchEvent(new Event('pageshow'))
    expect(measurements).not.toHaveBeenCalled()
  })

  it('installs no measurement element on a fine-pointer browser or without VisualViewport', () => {
    vi.stubGlobal('visualViewport', undefined)
    const before = document.body.childElementCount
    trackBrowserViewport()()
    vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { height: 450, scale: 1, offsetTop: 0 }))
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    trackBrowserViewport()()
    expect(document.body.childElementCount).toBe(before)
    expect(document.documentElement.hasAttribute(KEYBOARD_ATTRIBUTE)).toBe(false)
  })
})
