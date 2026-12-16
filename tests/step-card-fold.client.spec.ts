// @vitest-environment jsdom
/** A folded turn leaves no empty bars: DSH hides each step card with `hidden="until-found"` (its own box stays drawn), so the
 * theme takes the card's padding and colour away while it is hidden or folding. */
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

function card(attributes: Record<string, string> = {}): HTMLElement {
  const element = document.createElement('div')
  element.setAttribute('data-step-process', '')
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
  document.body.append(element)
  return element
}

it('keeps the padding of a visible step card', () => {
  card()
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  expect(css).toMatch(/\[data-step-process\] \{\s*box-sizing: border-box;\s*\/\*[^*]*\*\/\s*padding: var\(--vesta-space-4\) var\(--vesta-space-12\) var\(--vesta-space-8\);/)
})

it('draws nothing for a step card DSH has hidden or is folding away', () => {
  for (const attributes of [{ hidden: 'until-found' }, { 'data-chat-motion': 'collapse' }]) {
    const style = getComputedStyle(card(attributes))
    expect(style.paddingTop).toBe('0px')
    expect(style.paddingBottom).toBe('0px')
    expect(style.boxShadow).toBe('none')
    expect(['transparent', 'rgba(0, 0, 0, 0)']).toContain(style.backgroundColor)
  }
})
