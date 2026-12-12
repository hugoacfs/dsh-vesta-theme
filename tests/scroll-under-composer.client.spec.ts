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

it('makes Back to bottom a centred pill in the control corner', () => {
  document.body.innerHTML = '<div id="slot"><button type="button" aria-label="Back to bottom" id="pill"><svg></svg></button></div>'
  expect(getComputedStyle(document.getElementById('slot')!).justifyContent).toBe('center')
  const pill = getComputedStyle(document.getElementById('pill')!)
  expect(pill.borderRadius).toBe('var(--vesta-radius-control, 10px)')
  expect(pill.height).toBe('34px')
})
