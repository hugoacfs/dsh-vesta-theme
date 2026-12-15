// @vitest-environment jsdom
/**
 * The Vesta | This Mac switch row: only in a native app with `window.vestaNative`; one button the
 * size of New chat and Search, the server on the left and This Mac on the right, the side in use named; a click anywhere
 * swaps; it follows switches made elsewhere and shows the mode still in use after a failed switch.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { ModeRow, nativeBridge, type NativeMode } from '../src/client/chats/ModeSwitch.tsx'
import { en } from '../src/client/chats/locales.ts'

afterEach(() => { cleanup(); delete (window as { vestaNative?: unknown }).vestaNative })

const t = ((key: keyof typeof en, params?: Record<string, string>) => Object.entries(params ?? {}).reduce<string>((text, [name, value]) => text.replace(`{${name}}`, value), en[key])) as never
const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/chats/ChatList.module.css'), 'utf8')
const rule = (selector: string) => { const at = sheet.indexOf(`${selector} {`); expect(at).toBeGreaterThan(-1); return sheet.slice(at, sheet.indexOf('}', at)) }

function bridge(start: NativeMode, fail = false) {
  const listeners = new Set<(mode: NativeMode) => void>()
  let mode = start
  const api = {
    mode: vi.fn(async () => mode),
    switchMode: vi.fn(async (next: NativeMode) => {
      if (fail) throw new Error('refused')
      mode = next
      for (const listener of listeners) listener(next)
      return next
    }),
    onMode: vi.fn((listener: (mode: NativeMode) => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }),
    report: (next: NativeMode) => { mode = next; for (const listener of listeners) listener(next) },
    listeners,
  }
  ;(window as { vestaNative?: unknown }).vestaNative = api
  return api
}

const row = (view: ReturnType<typeof render>) => view.container.querySelector('button[data-vesta-mode]') as HTMLButtonElement | null
const parts = (view: ReturnType<typeof render>) => [...(row(view)?.children ?? [])].map(part => `${(part as HTMLElement).dataset.side}${(part as HTMLElement).dataset.on !== undefined ? '*' : ''}:${part.textContent}`)

it('shows nothing in a browser, where there is no bridge, or a partial one', () => {
  expect(render(<ModeRow t={t} />).container.innerHTML).toBe('')
  expect(nativeBridge({ vestaNative: { mode: () => 'local' } })).toBeUndefined()
})

it('is one button: the server on the left, This Mac on the right, the side in use named; a click anywhere swaps', async () => {
  const api = bridge('server')
  const view = render(<ModeRow t={t} />)
  await waitFor(() => { expect(parts(view)).toEqual(['server*:Vesta', 'local:']) })
  expect(row(view)?.getAttribute('aria-label')).toBe('Vesta in use. Switch to This Mac')
  fireEvent.click(row(view)!)
  await waitFor(() => { expect(api.switchMode).toHaveBeenCalledWith('local') })
  await waitFor(() => { expect(parts(view)).toEqual(['server:', 'local*:This Mac']) })
  fireEvent.click(row(view)!.lastElementChild!)
  await waitFor(() => { expect(api.switchMode).toHaveBeenLastCalledWith('server') })
})

it('follows a switch made from the app\'s menu, and stops listening when it goes', async () => {
  const api = bridge('server')
  const view = render(<ModeRow t={t} />)
  await waitFor(() => { expect(row(view)?.dataset.vestaMode).toBe('server') })
  act(() => { api.report('local') })
  expect(row(view)?.dataset.vestaMode).toBe('local')
  view.unmount()
  expect(api.listeners.size).toBe(0)
})

it('shows the mode still in use when a switch fails', async () => {
  const api = bridge('local', true)
  const view = render(<ModeRow t={t} />)
  await waitFor(() => { expect(row(view)?.dataset.vestaMode).toBe('local') })
  fireEvent.click(row(view)!)
  await waitFor(() => { expect(api.mode).toHaveBeenCalledTimes(2) })
  await waitFor(() => { expect(row(view)?.dataset.vestaMode).toBe('local') })
})

it('sizes it as New chat and Search, the side in use about three quarters, This Mac in a blue square only', () => {
  // The switch is one row tall; New chat, the amber button under it, is the spec's 40.
  expect(rule('.modeRow')).toMatch(/height: var\(--chats-row\);/)
  expect(rule('.newChat')).toMatch(/height: var\(--vesta-space-40\);/)
  expect(rule('.modePart[data-on]')).toMatch(/flex-grow: 3;/)
  expect(rule(".modePart[data-on] [data-mode-tile='local']")).toMatch(/var\(--vesta-info\)/)
  // The desktop mark fills the icon column's box (rule('.mark') sets its 32px), a rounded square on the fill.
  expect(rule('.list:not([data-phone]) .brand .mark')).toMatch(/border-radius: var\(--vesta-radius-sm\);/)
  expect(sheet).not.toMatch(/\.badgeButton \{/)
})

it('on every desktop sidebar (the app and the web page alike): the buttons on a 50px top row, the brand below', () => {
  expect(rule('.list:not([data-phone]) .bar')).toMatch(/grid-template-rows: var\(--chats-bar\) var\(--vesta-target\);/)
  expect(rule('.list:not([data-phone]) .bar > .barActions')).toMatch(/grid-row: 1;/)
  expect(rule('.list:not([data-phone]) .bar > :not(.barActions)')).toMatch(/grid-row: 2;/)
  // No macOS-only bar rule is left: the web and the app share it.
  expect(sheet).not.toMatch(/^:global\(html\[data-platform='darwin'\][^\n]*\.bar[^\n]*\{$/m)
})
