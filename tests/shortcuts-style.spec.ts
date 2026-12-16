/** DSH's keyboard shortcuts sheet in the theme's look (styles/shortcuts.css). */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8')
const sheet = read('src/styles/shortcuts.css')

it('is loaded, touches only that sheet, and takes every colour and size from the tokens', () => {
  expect(read('src/client/conversation/index.ts')).toContain("['shortcuts.css', shortcuts]")
  const body = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const selector of body.match(/^\s*[^\s@}][^{}]*\{/gm) ?? []) expect(selector).toContain("[data-shortcut-modal='shortcuts']")
  expect(body).not.toMatch(/#[0-9a-f]{3,8}\b|\b[1-9]\d*px\b/i)
})

it('has the one menu corner, and shows that a row can be changed without a hover', () => {
  expect(sheet).toContain('border-radius: var(--vesta-radius-menu);')
  expect(sheet).toMatch(/\[class\*='_rowActions'\] \{[^}]*opacity: 1;/)
})
