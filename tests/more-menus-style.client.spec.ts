/**
 * The ⋯ menus take the pickers' look. jsdom cannot compute:has() on body or pseudo-element content, so the stylesheet text is checked.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const menus = readFileSync(new URL('../src/styles/menus.css', import.meta.url), 'utf8')
const list = readFileSync(new URL('../src/client/chats/ChatList.tsx', import.meta.url), 'utf8')
const section = menus.slice(menus.indexOf('The ⋯ menus in the pickers'))

describe('the ⋯ menus', () => {
  it('styles DSH\'s menu when the header\'s More actions or the views\' More opened it', () => {
    expect(section).toContain("button[data-context-menu-trigger][aria-expanded='true']")
    expect(section).toContain("button[aria-label='More conversation views'][aria-expanded='true']")
    expect(section).toMatch(/\[role='menuitem'\] \{[^}]*min-height: 50px/)
  })

  it('centres it with a title on desktop', () => {
    expect(section).toMatch(/@media \(min-width: 768px\)[\s\S]*margin: auto !important/)
    expect(section).toContain("content: 'Actions'")
    expect(section).toContain("content: 'More views'")
  })

  it('never nests :has() inside :has() (browsers drop the rule)', () => {
    expect(section).not.toMatch(/:has\([^)]*:has\(/)
  })

  it('draws the chat list\'s More as a grouped list with chevrons', () => {
    const more = list.slice(list.indexOf('open={moreOpen}'))
    expect(more.slice(0, 800)).toMatch(/<ListGroup>[\s\S]*<ListRow[^>]*chevron/)
  })
})
