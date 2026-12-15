// @vitest-environment jsdom
/** The composer's keyboard focus ring: Tab into the editor marks the card; nothing else does. No corner marks. */
import { afterEach, expect, it } from 'vitest'
import { KEYBOARD_FOCUS, trackComposerKeyboardFocus } from '../src/client/conversation/composer-focus.ts'

let dispose: (() => void) | undefined
afterEach(() => {
  dispose?.()
  document.body.replaceChildren()
})

function setup({ alreadyFocused = false } = {}) {
  document.body.innerHTML = '<div data-composer-card><div data-composer-input contenteditable="true" tabindex="0"><p>Draft</p></div><div id="controls"><button>Model</button></div></div>'
  const card = document.querySelector<HTMLElement>('[data-composer-card]')!
  const input = card.querySelector<HTMLElement>('[data-composer-input]')!
  const text = input.querySelector('p')!
  const button = card.querySelector('button')!
  if (alreadyFocused) input.focus()
  dispose = trackComposerKeyboardFocus()
  return { card, input, text, button }
}

/** A pointer press on a target, as the browser reports it before the focus moves. */
const press = (target: Element) => target.dispatchEvent(new Event('pointerdown', { bubbles: true }))
const tab = (from: Element) => from.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }))

it('marks nothing for a focus no Tab made: on load, after a send, or by a pointer press', () => {
  const { card, input, text, button } = setup({ alreadyFocused: true })
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
  button.focus()
  press(text)
  input.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
  // The theme adds nothing to the card: no corner marks, and DSH still finds its controls as the last child.
  expect(card.querySelector('[data-vesta-composer-corners]')).toBeNull()
  expect(card.lastElementChild?.id).toBe('controls')
})

it('rings the card when Tab brings the focus in, and clears it on blur', () => {
  const { card, input, button } = setup()
  button.focus()
  tab(button)
  input.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(true)
  button.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
  // Another key than Tab does not count, nor does a Tab followed by a press.
  button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }))
  input.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
  button.focus()
  tab(button)
  press(input)
  input.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
})

it('ignores disabled editors and stops on disposal', () => {
  const { card, input, button } = setup()
  input.setAttribute('aria-disabled', 'true')
  tab(button)
  input.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
  input.removeAttribute('aria-disabled')
  button.focus()
  tab(button)
  input.focus()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(true)
  dispose?.()
  expect(card.hasAttribute(KEYBOARD_FOCUS)).toBe(false)
  dispose = undefined
})

it('marks the card as in use only after a press, Tab or typing, never for DSH\'s own focus', async () => {
  const { USER_FOCUS } = await import('../src/client/conversation/composer-focus.ts')
  const { card, input, button } = setup({ alreadyFocused: true })
  // DSH focused the editor on load: the card stays at rest.
  expect(card.hasAttribute(USER_FOCUS)).toBe(false)
  // A press on the already focused editor marks it.
  input.dispatchEvent(new Event('pointerup', { bubbles: true }))
  expect(card.hasAttribute(USER_FOCUS)).toBe(true)
  button.focus()
  expect(card.hasAttribute(USER_FOCUS)).toBe(false)
  // DSH's programmatic focus after a send: nothing; then typing marks it.
  input.focus()
  expect(card.hasAttribute(USER_FOCUS)).toBe(false)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  expect(card.hasAttribute(USER_FOCUS)).toBe(true)
  button.focus()
  // A press that moves the focus in, and Tab, both mark it.
  press(input)
  input.focus()
  expect(card.hasAttribute(USER_FOCUS)).toBe(true)
  button.focus()
  tab(button)
  input.focus()
  expect(card.hasAttribute(USER_FOCUS)).toBe(true)
})

it('draws the text-field focus only on a card in use', async () => {
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const css = readFileSync(join(import.meta.dirname, '../src/styles/conversation.css'), 'utf8')
  expect(css).toContain("[data-composer-card][data-vesta-user-focus]:not([data-vesta-keyboard-focus]):has(> [data-input-scroll] [data-composer-input][contenteditable='true']:focus")
  expect(css).not.toMatch(/\n\[data-composer-card\]:has\(> \[data-input-scroll\] \[data-composer-input\]\[contenteditable='true'\]:focus/)
})

it('does not take a press elsewhere (a chat row) for the composer\'s, even when the focus follows at once', async () => {
  const { USER_FOCUS } = await import('../src/client/conversation/composer-focus.ts')
  const { card, input, button } = setup()
  const row = document.createElement('button')
  document.body.appendChild(row)
  button.focus()
  press(row)
  input.focus()
  expect(card.hasAttribute(USER_FOCUS)).toBe(false)
})
