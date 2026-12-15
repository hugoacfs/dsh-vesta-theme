// @vitest-environment jsdom
/**
 * The chat rows (Hearth): one left text edge (no pin mark in Pinned, its date kept), one date format in tabular figures, the open chat
 * in neutral selection, and the pilot light on a working chat (a breathing ember dot, steady without motion).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { ChatList, type ChatListProps } from '../src/client/chats/ChatList.tsx'
import { en } from '../src/client/chats/locales.ts'

beforeEach(() => { localStorage.clear() })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/chats/ChatList.module.css'), 'utf8')
const rule = (selector: string) => {
  const at = sheet.indexOf(`\n${selector} {`)
  if (at < 0) throw new Error(`no rule ${selector}`)
  return sheet.slice(at, sheet.indexOf('}', at))
}

function setup(drawer = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const now = Date.now()
  const chat = (id: string, title: string, extra = {}) =>
    ({ id, title, updatedAt: now, running: false, pinned: false, current: false, archived: false, untitled: false, ...extra })
  const data = {
    rows: [
      chat('p', 'Pinned plan', { pinned: true, updatedAt: now - 40 * 86_400_000 }),
      chat('a', 'Working chat', { running: true }),
      chat('b', 'Open chat', { current: true }),
    ],
    pinned: ['p'],
  }
  const props = {
    collapsed: false, drawer, width: 320,
    useChats: (select: (value: typeof data) => unknown) => select(data),
    usePanels: (select: (value: never[]) => unknown) => select([]),
    useBrand: (select: (value: object) => unknown) => select({ name: 'Vesta', badge: '', mark: '' }),
    t: (key: keyof typeof en) => en[key], renderSlot: () => null,
    open: () => {}, newChat: () => {}, setPinned: async () => true,
    archive: async () => 'archived' as const, restore: async () => true, rename: async () => true, openPanel: () => {}, toggleSidebar: () => {},
  } as unknown as ChatListProps
  return render(<ChatList {...props} />)
}

it('draws a pinned chat in Pinned without a pin mark but with its quiet date, on the same edge as the others', () => {
  const view = setup()
  const pinned = within(view.getByRole('region', { name: 'Pinned' }))
  const row = pinned.getByText('Pinned plan').closest('button')!
  expect(row.querySelector('svg')).toBeNull()
  // 40 days ago: a date, which says whether the pinned chat is still current.
  expect(row.textContent).toMatch(/^Pinned plan\d{1,2} [A-Z][a-z]{2}( \d{4})?$/)
})

it('keeps a small pin mark beside the time where a pinned chat is mixed in (a search)', () => {
  const view = setup()
  fireEvent.change(view.getByRole('searchbox', { name: 'Search' }), { target: { value: 'plan' } })
  const row = view.getByText('Pinned plan').closest('button')!
  expect(within(row).getByRole('img', { name: 'Pinned' })).toBeTruthy()
  expect(row.textContent).toMatch(/\d{1,2} [A-Z][a-z]{2}/)
})

it.each([false, true])('shows the pilot light on a working chat and today\'s time as 24-hour hh:mm (phone: %s)', (drawer) => {
  const view = setup(drawer)
  const row = view.getByText('Working chat').closest('button')!
  const pilot = within(row).getByRole('img', { name: 'Working' })
  expect(pilot.getAttribute('data-vesta-pilot')).toBe('working')
  expect(row.textContent).toMatch(/[^\d]\d{2}:\d{2}$/)
  expect(view.getByText('Open chat').closest('[aria-current="page"]')).not.toBeNull()
})

it('breathes the pilot light slowly in the pilot colour, and holds it steady without motion', () => {
  const pilot = rule('.pilot')
  expect(pilot).toMatch(/background: var\(--vesta-pilot\);/)
  expect(pilot).toMatch(/animation: vesta-pilot-breath calc\(3 \* var\(--vesta-dur-linger\)\)/)
  expect(pilot).toMatch(/box-shadow: [^;]*var\(--vesta-pilot-glow\);/)
  const reduced = sheet.slice(sheet.lastIndexOf('@media (prefers-reduced-motion: reduce)', sheet.indexOf('.pilot {\n    animation: none;')))
  expect(reduced).toMatch(/\.pilot \{\n    animation: none;\n    opacity: 1;/)
})

it('selects the open chat in neutral grey, never the accent, and sets times quietly in tabular figures', () => {
  expect(rule('.rowWrap[data-current] .row')).toMatch(/background: var\(--vesta-selection\);/)
  expect(sheet).not.toMatch(/--vesta-chat-row-tint/)
  const meta = rule('.rowMeta')
  expect(meta).toMatch(/color: var\(--vesta-label-3\);/)
  expect(meta).toMatch(/font-size: var\(--vesta-fs-caption\);/)
  expect(meta).toMatch(/font-variant-numeric: tabular-nums;/)
  // The date column: a fixed width, set right, so every title has the same room and every time ends on one edge.
  expect(rule('.rowTime')).toMatch(/min-width: var\(--vesta-space-40\);\s*text-align: right;/)
  expect(rule('.rowTitle,\n.rowSub')).toMatch(/text-overflow: ellipsis;/)
  // One text line: section labels sit on it too.
  expect(rule('.groupLabel')).toMatch(/margin: var\(--vesta-space-16\) 0 0 var\(--chats-text\)/)
  // Heights from the allowed set: 44 on the phone (a touch target), 36 on desktop.
  expect(rule('.list')).toMatch(/--chats-row: var\(--vesta-h-44, 44px\);/)
  expect(rule('.list:not([data-phone])')).toMatch(/--chats-row: var\(--vesta-h-36, 36px\);/)
  for (const selector of ['.rowWrap', '.folderRow', '.showMore', '.navRow,\n.foot :global(button)']) expect(rule(selector)).toMatch(/border-radius: var\(--chats-row-radius\);/)
})

it('raises the open chat: the neutral selection with a subtle edge and a semibold title', () => {
  const on = rule('.rowWrap[data-current] .row')
  expect(on).toMatch(/background: var\(--vesta-selection\);/)
  expect(on).toMatch(/box-shadow: var\(--chats-finish\);/)
  expect(rule('.list')).toMatch(/--chats-finish: var\(--vesta-finish, inset 0 0 0 var\(--chats-hairline\) var\(--vesta-float-edge\), var\(--chats-highlight\)\);/)
  expect(rule('.rowWrap[data-current] .rowTitle')).toMatch(/font-weight: 600;/)
  expect(on).not.toMatch(/accent/)
})

it('sets section captions as small overlines, as the home screen\'s date line', () => {
  const caption = rule('.groupLabel')
  // The overline of the type table: 11/16, 600, 0.08em, capitals; the View sheet's captions too.
  for (const d of ['color: var(--vesta-label-3);', 'font-size: var(--vesta-fs-overline);', 'line-height: var(--vesta-space-16);', 'font-weight: 600;', 'letter-spacing: 0.08em;', 'text-transform: uppercase;']) {
    expect(caption).toContain(d)
    expect(rule('.viewLabel')).toContain(d)
  }
  // One caption style on the phone and on desktop.
  expect(sheet).not.toMatch(/\.list:not\(\[data-phone\]\) \.groupLabel/)
})

it('desktop: every row shows its ⋯ beside the time without hover, quiet until the row is pointed at or focused', () => {
  expect(rule('.list:not([data-phone]) .rowMenu')).toMatch(/display: inline-grid;/)
  expect(rule('.row .rowMenu')).toMatch(/color: var\(--vesta-label-4, var\(--vesta-label-3\)\);/)
  // Nothing is shown or hidden by hover: hover only changes the ⋯'s colour, and the time stays.
  const hover = [...sheet.matchAll(/@media \(hover: hover\) \{([\s\S]*?)\n\}/g)].map(m => m[1]).join('')
  expect(hover).not.toMatch(/display:|visibility:/)
  expect(sheet).not.toMatch(/:hover[^{]*\.rowTime/)
  const view = setup(false)
  const row = view.getByText('Open chat').closest('[class*="rowWrap"]')!
  expect(within(row as HTMLElement).getByRole('button', { name: 'Chat actions' })).toBeTruthy()
})

it('takes its sizes, durations and colours from tokens (only ring widths, hairlines, the system pass\'s fallbacks and the swipe width stay literal)', () => {
  const body = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
  expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  expect(body).not.toMatch(/\b\d+(\.\d+)?m?s\b(?![\w-])/)
  expect(body).not.toMatch(/font-size: \d/)
  // The fallbacks of the tokens the system pass adds (var(--vesta-h-36, 36px) …) are their values; nothing else is raw.
  const bare = body.replace(/var\(--vesta-(h-\d+|hairline|finish|field-focus), [^;]*?\)(?=[;,)\s])/g, '')
  const px = (bare.match(/\b\d+(\.\d+)?px\b/g) ?? []).filter(v => !['0px', '1px', '2px', '0.5px'].includes(v))
  // The swipe actions' width (148px, the row's JS) and the field focus's 3px glow.
  expect(px.sort()).toEqual(['148px', '3px', '768px'])
})
