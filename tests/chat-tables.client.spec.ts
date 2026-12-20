// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync('src/styles/conversation.css', 'utf8')

it('keeps wide tables within the message column and lets the table scroll independently', () => {
  const sheet = document.createElement('style')
  sheet.textContent = css
  document.head.append(sheet)
  document.body.innerHTML = `<div data-chat-flow-kind="assistant-step"><div data-text-interaction-source>
    <div class="md-table-wide" tabindex="0"><table><tbody><tr><td>08:15</td></tr></tbody></table></div>
  </div></div>`
  const panel = getComputedStyle(document.querySelector('.md-table-wide')!)
  expect(panel.maxWidth).toBe('100%')
  expect(panel.marginInline).toMatch(/^0(px)?$/)
  expect(panel.paddingInline).toMatch(/^0(px)?$/)
  expect(panel.overflowX).toBe('auto')
  expect(panel.overscrollBehaviorX).toBe('contain')
})

it('keeps a readable minimum cell width when a phone cannot fit all the columns', () => {
  expect(css).toMatch(/@media \(max-width: 600px\) \{\s*\[data-chat-flow-kind='assistant-step'\][^{]*:is\(th, td\) \{[^}]*min-width: 6em;/)
})
