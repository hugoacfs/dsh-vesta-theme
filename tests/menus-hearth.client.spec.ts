// @vitest-environment jsdom
/** DSH's menus, toasts and tooltips on the Hearth tokens (styles/menus.css), and its sheets on one frame. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { PALETTES, paletteTokens } from '../src/client/theme/palettes.ts'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const menus = read('src/styles/menus.css')
const sheet = read('src/client/kit/Sheet.module.css')

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = menus
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

const menu = `<div data-menu-material="translucent" id="menu" class="_list_x1">
  <div aria-hidden="true" id="material"></div>
  <div role="presentation" id="label">Chat</div>
  <button role="menuitem" id="item">Rename</button>
  <div role="separator" id="sep"></div>
  <button role="menuitem" class="_item_x1 _danger_x1" id="danger">Delete</button>
</div>`

describe('DSH menus', () => {
  it('draw the card on the one menu corner with the menu shadow and no frosted glass', () => {
    document.body.innerHTML = menu
    const card = getComputedStyle(document.getElementById('menu')!)
    expect(card.borderRadius).toBe('var(--vesta-radius-menu)')
    expect(card.boxShadow).toContain('var(--vesta-shadow-menu)')
    expect(card.getPropertyValue('--dsw-menu-backdrop-filter').trim()).toBe('none')
    expect(getComputedStyle(document.getElementById('material')!).background).toContain('var(--vesta-raised)')
  })

  it('give rows 32 px with a mouse and 44 on touch, icons 16 and 20, hairline separators and quiet labels', () => {
    document.body.innerHTML = menu
    expect(getComputedStyle(document.getElementById('item')!).minHeight).toBe('var(--vesta-h-32)')
    expect(menus).toMatch(/@media \(pointer: coarse\) \{\s*html \[data-menu-material\] :is\(\[role='menuitem'\][^{]*\{\s*min-height: var\(--vesta-target\);/)
    expect(menus).toMatch(/svg \{\s*width: var\(--vesta-icon-16\);/)
    expect(menus).toMatch(/svg \{\s*width: var\(--vesta-icon-20\);/)
    expect(getComputedStyle(document.getElementById('sep')!).height).toBe('var(--vesta-hairline)')
    expect(getComputedStyle(document.getElementById('label')!).color).toBe('var(--vesta-label-3)')
  })

  it('draw destructive rows in the readable error mix', () => {
    document.body.innerHTML = menu
    expect(getComputedStyle(document.getElementById('danger')!).color).toBe('color-mix(in srgb, var(--vesta-error) 65%, var(--vesta-label-1))')
  })

  it('open with a scale and fade over the base duration, with a fade-only fallback for reduced motion', () => {
    expect(menus).toMatch(/html:not\(:has\(\[data-vesta-phone\]\)\) \[data-menu-material\] \{[^}]*animation: vesta-menu-in var\(--vesta-dur-base\) var\(--vesta-ease-standard\) both;/)
    expect(menus).toMatch(/@keyframes vesta-menu-in \{ from \{ opacity: 0; scale: 0\.98; \} \}/)
    expect(menus).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*html:not\(:has\(\[data-vesta-phone\]\)\) \[data-menu-material\] \{\s*animation: vesta-menu-fade/)
  })
})

describe('toasts and tooltips', () => {
  it('put DSH\'s toast below the safe area on the toast layer, on radius-lg', () => {
    document.body.innerHTML = '<div role="alert" class="_toast_x1" id="toast">Saved</div>'
    const toast = getComputedStyle(document.getElementById('toast')!)
    expect(toast.zIndex).toBe('var(--vesta-z-toast)')
    expect(toast.borderRadius).toBe('var(--vesta-radius-lg)')
    expect(toast.top).toContain('safe-area-inset-top')
  })

  it('round tooltips on radius-sm with the subhead step', () => {
    document.body.innerHTML = '<div role="tooltip" class="_bubble_x1" id="tip">Search</div>'
    const tip = getComputedStyle(document.getElementById('tip')!)
    expect(tip.borderRadius).toBe('var(--vesta-radius-sm)')
    expect(tip.fontSize).toBe('var(--vesta-fs-subhead)')
  })
})

describe('one sheet frame', () => {
  it('draws every sheet from the radius, shadow and scrim tokens, never raw values', () => {
    for (const css of [menus, sheet]) {
      expect(css).not.toMatch(/border-radius: 22px/)
      expect(css).not.toMatch(/100vmax rgba/)
      expect(css).not.toMatch(/cubic-bezier\(/)
      expect(css).not.toMatch(/--vesta-duration/)
    }
    expect(sheet).toMatch(/background: var\(--dsw-alias-bg-mask-drop\);/)
    expect(sheet).toMatch(/border-radius: var\(--vesta-radius-menu\) var\(--vesta-radius-menu\) 0 0;/)
    expect(sheet).toMatch(/box-shadow: var\(--vesta-finish\), var\(--vesta-shadow-sheet\);/)
  })

  it('closes with the exit curve over the slow duration, and only fades under reduced motion', () => {
    expect(sheet).toMatch(/\.closing \.sheet \{\s*animation: vesta-sheet-exit var\(--vesta-dur-slow\) var\(--vesta-ease-exit\) forwards;/)
    // Under reduced motion it fades out over the base duration rather than cutting (03-motion P2).
    expect(sheet).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.closing \.backdrop,[\s\S]*\{ animation: vesta-scrim-out var\(--vesta-dur-base\) linear forwards; \}/)
  })

  it('never nests :has() inside :has() (WebKit drops the rule)', () => {
    expect(menus).not.toMatch(/:has\([^)]*:has\(/)
  })
})

// Every menu has one corner, on the desktop and on the phone.
it('gives every menu, picker and sheet the one menu corner, popover and bottom sheet alike', () => {
  for (const path of ['src/styles/menus.css', 'src/styles/profile.css', 'src/styles/tasks.css', 'src/client/kit/Sheet.module.css', 'src/client/frame/Frame.module.css']) {
    expect(read(path), path).not.toContain('var(--vesta-radius-xl)')
  }
  for (const palette of Object.values(PALETTES)) expect(paletteTokens(palette)['--vesta-radius-menu']).toBe('16px')
})
