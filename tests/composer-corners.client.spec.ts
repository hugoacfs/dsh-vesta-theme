// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { trackComposerCorners } from '../src/client/conversation/composer-corners.ts'

let dispose: (() => void) | undefined
afterEach(() => {
  dispose?.()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

function setup(alreadyFocused = false) {
  document.body.innerHTML = '<div data-composer-card><div data-composer-input contenteditable="true" tabindex="0"><p>Draft</p></div><div id="controls"><button>Model</button></div></div>'
  const card = document.querySelector<HTMLElement>('[data-composer-card]')!
  const input = card.querySelector<HTMLElement>('[data-composer-input]')!
  const text = input.querySelector('p')!
  const button = card.querySelector('button')!
  const motion = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => motion)
  if (alreadyFocused) input.focus()
  dispose = trackComposerCorners()
  const layer = () => card.querySelector('[data-vesta-composer-corners]')
  const click = (target = text, detail = 1) => target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
  return { card, input, text, button, motion, layer, click }
}

it('marks an already-focused editor quietly, plays on each tap and settles into the focus state', () => {
  const { card, input, text, layer, click } = setup(true)
  expect(layer()?.hasAttribute('data-entering')).toBe(false)
  click()
  const first = layer()!
  expect(first.hasAttribute('data-entering')).toBe(true)
  expect(first.getAttribute('aria-hidden')).toBe('true')
  expect(Array.from(first.children, el => el.getAttribute('data-corner'))).toEqual(['top-left', 'top-right', 'bottom-left', 'bottom-right'])
  expect(card.lastElementChild?.id).toBe('controls')
  click()
  expect(first.isConnected).toBe(false)
  expect(layer()).not.toBe(first)
  layer()!.firstElementChild!.dispatchEvent(new Event('animationend', { bubbles: true }))
  expect(layer()?.hasAttribute('data-entering')).toBe(false)
  expect(input.textContent).toBe('Draft')
  expect(document.activeElement).toBe(input)
  expect(text.parentElement).toBe(input)
})

it('enters on Tab, settles when motion is reduced and clears on blur or disposal', () => {
  const { input, button, motion, layer, click } = setup()
  button.focus()
  button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }))
  input.focus()
  expect(layer()?.hasAttribute('data-entering')).toBe(true)
  button.focus()
  expect(layer()).toBeNull()
  input.focus()
  click()
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  expect(layer()?.hasAttribute('data-entering')).toBe(false)
  click()
  expect(layer()?.hasAttribute('data-entering')).toBe(false)
  button.focus()
  input.focus()
  expect(layer()?.hasAttribute('data-entering')).toBe(false)
  motion.matches = false
  click()
  expect(layer()?.hasAttribute('data-entering')).toBe(true)
  dispose?.()
  expect(layer()).toBeNull()
  click()
  expect(layer()).toBeNull()
})

it('ignores text selection, double-clicks, controls and disabled editors', () => {
  const { input, text, button, layer, click } = setup()
  input.focus()
  const steady = layer()
  expect(steady?.hasAttribute('data-entering')).toBe(false)
  click(text, 2)
  expect(layer()).toBe(steady)
  const selection = document.getSelection()!
  selection.selectAllChildren(text)
  click()
  expect(layer()).toBe(steady)
  selection.removeAllRanges()
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  expect(layer()).toBe(steady)
  button.focus()
  input.setAttribute('aria-disabled', 'true')
  input.focus()
  click()
  expect(layer()).toBeNull()
})
