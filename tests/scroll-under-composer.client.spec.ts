// @vitest-environment jsdom
/**
 * Scrolling under the composer: in a chat the composer stack sits on a frosted fade (the text passing under its clear
 * controls dims and blurs), and DSH's Back to bottom circle is a centred "Latest" pill in the control corner.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, expect, it } from 'vitest'

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

it('lays the composer on the theme\'s fade in a chat, and leaves the empty-chat screen alone', () => {
  document.body.innerHTML = '<div data-composer-seat id="chat"><div data-composer-card></div></div>'
  expect(getComputedStyle(document.getElementById('chat')!).isolation).toBe('isolate')
  document.body.innerHTML = '<div data-composer-seat id="hero"><div data-slot="conversation.hero.brand.mark"></div><div data-composer-card></div></div>'
  expect(getComputedStyle(document.getElementById('hero')!).isolation).not.toBe('isolate')
})

it('keeps a clear strip above the card in a chat, so the last message ends above the card and its fade', () => {
  document.body.innerHTML = '<div data-composer-seat id="chat"><div data-composer-card></div></div>'
  expect(getComputedStyle(document.getElementById('chat')!).paddingTop).toBe('var(--vesta-space-24)')
  const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  // The fade lies inside the strip: nothing of the composer paints above the seat.
  expect(sheet).toMatch(/\[data-composer-seat\]:not\(:has\(\[data-slot\^='conversation\.hero'\]\)\)::before \{[^}]*inset: 0;[^}]*var\(--vesta-canvas\) var\(--vesta-space-24\)\);/)
  document.body.innerHTML = '<div data-composer-seat id="hero"><div data-slot="conversation.hero.brand.mark"></div><div data-composer-card></div></div>'
  expect(getComputedStyle(document.getElementById('hero')!).paddingTop).not.toBe('var(--vesta-space-24)')
})

it('makes Back to bottom a centred pill: the theme\'s pill, 32px with the 12px corner, one touch target tall on touch', () => {
  document.body.innerHTML = '<div id="slot"><button type="button" aria-label="Back to bottom" id="pill"><svg></svg></button></div>'
  expect(getComputedStyle(document.getElementById('slot')!).justifyContent).toBe('center')
  const pill = getComputedStyle(document.getElementById('pill')!)
  expect(pill.borderRadius).toBe('var(--vesta-radius-md)')
  expect(pill.height).toBe('var(--vesta-latest-height)')
  expect(pill.getPropertyValue('--vesta-latest-height').replace(/\s+/g, '')).toBe('var(--vesta-h-32,32px)')
  // Lifted out of DSH's heightless slot by its own height.
  expect(pill.marginTop).toBe('calc(-1 * var(--vesta-latest-height))')
  expect([pill.fontSize, pill.lineHeight, pill.gap]).toEqual(['var(--vesta-fs-subhead)', 'var(--vesta-lh-subhead)', 'var(--vesta-space-8)'])
  const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  expect(sheet).toMatch(/@media \(pointer: coarse\) \{\s*button\[aria-label='Back to bottom'\] \{\s*--vesta-latest-height: var\(--vesta-h-44, 44px\);/)
})

it('keeps keyboard focus clear of the floating composer and the Latest pill (focus not obscured)', () => {
  document.body.innerHTML = '<div data-conversation-scroll id="scroller"></div>'
  const style = getComputedStyle(document.getElementById('scroller')!)
  const padding = style.getPropertyValue('scroll-padding-block') || `${style.scrollPaddingTop} ${style.scrollPaddingBottom}`
  expect(padding).toContain('var(--vesta-space-64)')
  expect(padding).toContain('calc(var(--dsh-composer-height, 0px) + var(--vesta-space-48) + var(--vesta-space-8))')
})
