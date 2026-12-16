// @vitest-environment jsdom
/** The composer's own layer (the pilot light), its accessible name, and focus on touch. */
import { afterEach, expect, it, vi } from 'vitest'
import { DEFAULT_PLACEHOLDERS, nameComposerFields } from '../src/client/composer/field-name.ts'
import { tendComposerHearth } from '../src/client/composer/hearth.ts'
import { keepTouchFocusDeliberate } from '../src/client/composer/touch-focus.ts'

let dispose: (() => void) | undefined
afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/** Let the page's MutationObservers run. */
const settle = () => new Promise<void>((resolve) => { setTimeout(resolve, 0) })

const CARD = '<div data-composer-card><div data-input-scroll><div data-composer-input contenteditable="true" tabindex="0"></div></div><div id="controls"></div></div>'

it('gives every composer card one pilot light and no glow layer, before DSH\'s own children, as cards arrive', async () => {
  document.body.innerHTML = CARD
  dispose = tendComposerHearth()
  const first = document.querySelector('[data-composer-card]')!
  const parts = (card: Element) => [card.querySelectorAll(':scope > [data-vesta-hearth]').length, card.querySelectorAll(':scope > [data-vesta-pilot]').length]
  expect(parts(first)).toEqual([0, 1])
  expect(first.querySelector('[data-vesta-pilot]')!.getAttribute('aria-hidden')).toBe('true')
  // DSH finds the controls as the card's last child.
  expect(first.lastElementChild?.id).toBe('controls')
  // A second composer mounts (another chat), nested in whatever DSH wraps it in.
  const wrap = document.createElement('section')
  wrap.innerHTML = `<div>${CARD}</div>`
  document.body.append(wrap)
  await settle()
  expect(parts(wrap.querySelector('[data-composer-card]')!)).toEqual([0, 1])
  // A re-render that drops the theme's elements gets them back; nothing doubles.
  first.querySelector('[data-vesta-pilot]')!.remove()
  await settle()
  expect(parts(first)).toEqual([0, 1])
  dispose()
  dispose = undefined
  expect(document.querySelector('[data-vesta-hearth], [data-vesta-pilot]')).toBeNull()
})

it('names the field after the words drawn in it, keeps DSH\'s text as its description, and follows DSH\'s re-renders', async () => {
  document.body.innerHTML = `<div data-composer-input aria-label="${DEFAULT_PLACEHOLDERS[0]!}" data-placeholder="${DEFAULT_PLACEHOLDERS[0]!}"></div>`
  const field = document.querySelector('[data-composer-input]')!
  let brand = 'Ask Vesta'
  const names = nameComposerFields(() => brand)
  dispose = names.stop
  expect(field.getAttribute('aria-label')).toBe('Ask Vesta')
  expect(field.getAttribute('aria-description')).toBe(DEFAULT_PLACEHOLDERS[0])
  // The theme's brandName changes.
  brand = 'Ask Ada'
  names.refresh()
  expect(field.getAttribute('aria-label')).toBe('Ask Ada')
  // DSH writes its name again (a re-render).
  field.setAttribute('aria-label', DEFAULT_PLACEHOLDERS[0]!)
  await settle()
  expect(field.getAttribute('aria-label')).toBe('Ask Ada')
  // Another placeholder (plan mode) is not covered by the theme's words: DSH's name stands.
  field.setAttribute('data-placeholder', 'Describe the plan')
  field.setAttribute('aria-label', 'Describe the plan')
  await settle()
  expect(field.getAttribute('aria-label')).toBe('Describe the plan')
  expect(field.hasAttribute('aria-description')).toBe(false)
  // Back to the default, then the theme stops: DSH's name returns.
  field.setAttribute('data-placeholder', DEFAULT_PLACEHOLDERS[1]!)
  field.setAttribute('aria-label', DEFAULT_PLACEHOLDERS[1]!)
  await settle()
  expect(field.getAttribute('aria-label')).toBe('Ask Ada')
  names.stop()
  dispose = undefined
  expect(field.getAttribute('aria-label')).toBe(DEFAULT_PLACEHOLDERS[1])
  expect(field.hasAttribute('aria-description')).toBe(false)
})

function touchSetup(coarse = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: coarse }))
  document.body.innerHTML = `<button id="row">A chat</button>${CARD}<div role="menu"><button id="item">Item</button></div>`
  dispose = keepTouchFocusDeliberate()
  const editor = document.querySelector<HTMLElement>('[data-composer-input]')!
  const press = (target: Element) => target.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  return { editor, row: document.getElementById('row')!, item: document.getElementById('item')!, press }
}

it('gives back, on a touch screen, a composer focus the user did not ask for (opening a chat, the page\'s load)', () => {
  const { editor, row, press } = touchSetup()
  editor.focus()
  expect(document.activeElement).not.toBe(editor)
  // A tap on a chat row, then DSH focuses the new chat's composer. (Past the guard against fighting the harness.)
  vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000)
  press(row)
  editor.focus()
  expect(document.activeElement).not.toBe(editor)
  vi.restoreAllMocks()
})

it('keeps the focus the user asked for: a tap in the composer, a menu\'s choice, a hardware key, another control handing over', () => {
  const { editor, row, item, press } = touchSetup()
  press(editor)
  editor.focus()
  expect(document.activeElement).toBe(editor)
  editor.blur()
  press(item)
  editor.focus()
  expect(document.activeElement).toBe(editor)
  editor.blur()
  press(row)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n' }))
  editor.focus()
  expect(document.activeElement).toBe(editor)
  editor.blur()
  // Focus handed over by another control (a closing menu returns it): relatedTarget is that control.
  press(row)
  row.focus()
  editor.focus()
  expect(document.activeElement).toBe(editor)
})

it('leaves a mouse-driven screen alone', () => {
  const { editor } = touchSetup(false)
  editor.focus()
  expect(document.activeElement).toBe(editor)
})
