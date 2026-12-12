// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { focusTappedComposerMenu } from '../src/client/composer/menu-focus.ts'

function setup(coarse = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: coarse }))
  document.body.innerHTML = `
    <div data-composer-card>
      <div data-composer-input contenteditable="true" tabindex="0">Draft</div>
      <button aria-haspopup="listbox" aria-expanded="false"><span>+</span></button><input type="file" hidden>
      <button aria-haspopup="listbox">Other menu</button>
    </div>`
  const editor = document.querySelector<HTMLElement>('[data-composer-input]')!
  const [launcher, other] = document.querySelectorAll('button')
  // The harness focuses the editor to read its caret, even when the keyboard started closed.
  launcher!.addEventListener('click', () => {
    editor.focus()
    launcher!.setAttribute('aria-expanded', 'true')
  })
  document.addEventListener('click', focusTappedComposerMenu)
  const activate = (element: Element, detail = 1) =>
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
  return { editor, launcher: launcher!, other: other!, activate }
}

afterEach(() => {
  document.removeEventListener('click', focusTappedComposerMenu)
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

it.each([true, false])('a mobile tap opens the menu with focus on its launcher (editor focused: %s)', focused => {
  const { editor, launcher, activate } = setup()
  if (focused) editor.focus()
  activate(launcher.firstElementChild!)
  expect(launcher.getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(launcher)
  expect(editor.textContent).toBe('Draft')
})

it('leaves keyboard activation, other controls and typing with their usual focus', () => {
  const { editor, launcher, other, activate } = setup()
  activate(launcher, 0)
  expect(document.activeElement).toBe(editor)
  activate(other)
  activate(editor)
  expect(document.activeElement).toBe(editor)
})

it('leaves desktop pointer activation with the editable combobox', () => {
  const { editor, launcher, activate } = setup(false)
  activate(launcher)
  expect(document.activeElement).toBe(editor)
})
