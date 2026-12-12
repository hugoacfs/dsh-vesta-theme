import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { cssModules } from '../scripts/css-plugin.ts'

it.each([
  ['./ChatList.module.css', 'module:src/client/chats/ChatList.module.css'],
  ['../../styles/menus.css?inline', 'inline:src/styles/menus.css'],
  ['../assets/vesta-mark.svg?raw', 'raw:src/client/assets/vesta-mark.svg'],
])('uses a package-relative bundle id for %s', (source, expected) => {
  const plugin = cssModules()
  const id = plugin.resolveId(source, resolve(import.meta.dirname, '../src/client/chats/ChatList.tsx'))
  expect(id).toBe('\0vesta-css:' + expected + '.mjs')
  expect(plugin.load(id!)).toContain('export default')
})
