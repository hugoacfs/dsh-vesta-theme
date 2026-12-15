// @vitest-environment jsdom
/**
 * The access control, quiet but always there: a quiet pill at the usual modes and a warning one
 * for a mode that asks first; a panel in the model picker's family that shows the modes as a ladder from least access
 * to most, each with what it allows; the question before a risky mode in the same panel, the focus on Cancel.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { accessGlyph, accessTone, arrangeLadder, isElevated, ladderRank } from '../src/client/composer/access-ladder.ts'
import { modeAbout, modeShortName } from '../src/client/composer/AccessPanel.tsx'
import { AccessChip, type AccessChipProps } from '../src/client/composer/Chips.tsx'
import { en } from '../src/client/composer/locales.ts'
import type { AccessMode } from '../src/client/dsh.ts'

afterEach(cleanup)

const here = dirname(fileURLToPath(import.meta.url))
const conversation = readFileSync(join(here, '../src/styles/conversation.css'), 'utf8')
const chips = readFileSync(join(here, '../src/client/composer/Chips.module.css'), 'utf8')
const panelCss = readFileSync(join(here, '../src/client/composer/AccessPanel.module.css'), 'utf8')

const t = ((key: keyof typeof en, params?: Record<string, string>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => params?.[name] ?? '')) as AccessChipProps['t']

/** A catalogue out of ladder order, as a harness may list it. */
const MODES: AccessMode[] = [
  { value: 'danger-full-access', name: 'Full access', description: 'Full access inside the container.' },
  { value: 'server-access', name: 'Server access', description: 'Administrator access outside the container.' },
  { value: 'read-only', name: 'read-only' },
  { value: 'workspace-write', name: 'workspace-write', description: '' },
]

function showAccess(current: string, choose = vi.fn(async () => true), confirmModes: string[] = ['server-access'], dangerModes: string[] = []) {
  const props = {
    useAccessModes: (select: (v: readonly AccessMode[] | null) => unknown) => select(MODES),
    useProjection: () => ({ currentValue: current }),
    choose, confirmModes, dangerModes, t,
  } as unknown as AccessChipProps
  render(<AccessChip {...props} />)
  return choose
}

const pill = (): HTMLElement => document.querySelector<HTMLElement>('[data-vesta-chip="access"]')!

describe('the access ladder', () => {
  it('orders the modes from least access to most, a harness\'s own risky mode at the top', () => {
    expect(arrangeLadder(MODES, ['server-access']).map(mode => mode.value)).toEqual(['read-only', 'workspace-write', 'danger-full-access', 'server-access'])
  })

  it('places a harness\'s ordinary mode after workspace write, keeping the catalogue\'s order among equals', () => {
    const modes = [{ value: 'b', name: 'B' }, { value: 'workspace-write', name: '' }, { value: 'a', name: 'A' }, { value: 'read-only', name: '' }]
    expect(arrangeLadder(modes, []).map(mode => mode.value)).toEqual(['read-only', 'workspace-write', 'b', 'a'])
    expect(ladderRank('auto', [])).toBeLessThan(ladderRank('danger-full-access', []))
  })

  it('says how loud the pill is and which glyph it carries', () => {
    expect(accessTone('workspace-write', [])).toBe('quiet')
    expect(accessTone('read-only', [])).toBe('quiet')
    expect(accessTone('team-mode', [])).toBe('set')
    expect(accessTone('danger-full-access', [])).toBe('elevated')
    expect(accessTone('auto', [])).toBe('elevated')
    expect(accessTone('team-mode', ['team-mode'])).toBe('elevated')
    expect(accessGlyph('read-only', [])).toBe('eye')
    expect(accessGlyph('workspace-write', [])).toBe('shield')
    expect(accessGlyph('server-access', ['server-access'])).toBe('shield-warning')
    expect(isElevated('server-access', [])).toBe(false)
  })

  it('describes a mode in one line: the harness\'s words first, the theme\'s for a built-in mode without any', () => {
    expect(modeAbout(MODES[1]!, t)).toBe('Administrator access outside the container.')
    expect(modeAbout(MODES[3]!, t)).toBe(en['access.about.workspace-write'])
    expect(modeAbout({ value: 'team-mode', name: 'Team' }, t)).toBeUndefined()
    expect(modeShortName(MODES[3]!, t)).toBe('Workspace')
    expect(modeShortName(MODES[2]!, t)).toBe('Read only')
  })
})

describe('the access pill', () => {
  it('is quiet at workspace write: a short name, its whole name as the accessible one', () => {
    showAccess('workspace-write')
    const button = screen.getByRole('button', { name: 'Access: Workspace write' })
    expect(button.getAttribute('data-access-tone')).toBe('quiet')
    expect(button.hasAttribute('data-elevated')).toBe(false)
    expect(button.textContent).toBe('Workspace')
  })

  it('is quiet at read only too, and a risky mode is elevated', () => {
    showAccess('read-only')
    expect(pill().getAttribute('data-access-tone')).toBe('quiet')
    cleanup()
    showAccess('server-access')
    expect(pill().getAttribute('data-access-tone')).toBe('elevated')
    expect(pill().hasAttribute('data-elevated')).toBe(true)
    expect(pill().textContent).toBe('Server access')
  })

  it('draws the quiet pill as one of the row (no override of its fill or ink), and a risky one in the warning\'s wash with its own edge', () => {
    expect(conversation).not.toMatch(/data-access-tone='quiet'\]\s*\{/)
    expect(chips).not.toMatch(/data-access-tone='quiet'\]\s*\{/)
    const elevated = conversation.split("[data-composer-card] [data-vesta-chip][data-elevated] {")[1]!.split('}')[0]!
    expect(elevated).toContain('background-color: var(--vesta-warn-soft);')
    expect(elevated).toContain('color-mix(in srgb, var(--vesta-warn) 40%, transparent)')
    expect(elevated).toContain('var(--vesta-composer-wash, transparent)')
    expect(elevated).toContain('color: var(--vesta-warn);')
  })

})

describe('the access panel', () => {
  it('opens as the model picker\'s widget, anchored to the pill, with the modes as a ladder', () => {
    showAccess('workspace-write')
    fireEvent.click(pill())
    const dialog = screen.getByRole('dialog', { name: 'Access' })
    expect(dialog.querySelector('[data-vesta-access-panel]')).not.toBeNull()
    const radios = within(dialog).getAllByRole('radio')
    expect(radios.map(radio => radio.getAttribute('data-access-mode'))).toEqual(['read-only', 'workspace-write', 'danger-full-access', 'server-access'])
    expect(radios.map(radio => radio.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false'])
    // Each mode says what it allows; the ones that ask first say that too.
    expect(radios[1]!.textContent).toContain(en['access.about.workspace-write'])
    expect(radios[3]!.textContent).toContain('Administrator access outside the container.')
    const described = (radio: HTMLElement): string => (radio.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.getAttribute('aria-label') ?? document.getElementById(id)?.textContent).join(' | ')
    expect(described(radios[3]!)).toContain(en['access.asksFirst'])
    expect(described(radios[1]!)).not.toContain(en['access.asksFirst'])
    expect(radios.map(radio => radio.hasAttribute('data-elevated'))).toEqual([false, false, true, true])
  })

  it('switches an ordinary mode at once and closes', async () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(pill())
    fireEvent.click(screen.getByRole('radio', { name: /Read only/ }))
    expect(choose).toHaveBeenCalledWith('read-only')
    expect(pill().getAttribute('aria-expanded')).toBe('false')
    await act(async () => { await Promise.resolve() })
  })

  it('does nothing for the current mode but close', () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(pill())
    fireEvent.click(screen.getByRole('radio', { name: /Workspace write/ }))
    expect(choose).not.toHaveBeenCalled()
    expect(pill().getAttribute('aria-expanded')).toBe('false')
  })

  it('asks in the same panel before a risky mode, the focus on Cancel, and leaves the mode alone on Cancel', () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(pill())
    fireEvent.click(screen.getByRole('radio', { name: /Full access/ }))
    // Still the one dialog, now named by the question.
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    const dialog = screen.getByRole('dialog', { name: 'Turn on Full access?' })
    expect(within(dialog).queryAllByRole('radio')).toHaveLength(0)
    expect(within(dialog).getByRole('heading', { name: 'Turn on Full access?' })).toBeTruthy()
    expect(dialog.textContent).toContain('Full access inside the container.')
    expect(dialog.textContent).toContain(en['access.confirm'])
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(choose).not.toHaveBeenCalled()
  })

  it('turns a risky mode on only from its own button, named for it', async () => {
    const choose = showAccess('workspace-write')
    fireEvent.click(pill())
    fireEvent.click(screen.getByRole('radio', { name: /Server access/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Turn on Server access' }))
    expect(choose).toHaveBeenCalledWith('server-access')
    await act(async () => { await Promise.resolve() })
  })

  it('opens on the ladder again after a question was left unanswered', () => {
    showAccess('workspace-write')
    fireEvent.click(pill())
    fireEvent.click(screen.getByRole('radio', { name: /Full access/ }))
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(pill())
    expect(screen.getAllByRole('radio').length).toBe(4)
  })

  it('draws the turn-on button in the warning\'s fill, not the red of deleting something', () => {
    expect(panelCss).toMatch(/\.turnOn\.turnOn \{\s*--_bg: var\(--vesta-warn-fill\);\s*color: var\(--vesta-on-fill\);/)
  })
})

describe('a danger mode (the theme\'s dangerAccessModes)', () => {
  // A mode that reaches past the workspace reads red, not the same amber as full access.
  it('marks the pill, its rung and its question as danger; full access stays the warning', () => {
    showAccess('server-access', vi.fn(async () => true), ['server-access'], ['server-access'])
    expect(pill().hasAttribute('data-elevated')).toBe(true)
    expect(pill().hasAttribute('data-danger')).toBe(true)
    fireEvent.click(pill())
    const dialog = screen.getByRole('dialog', { name: 'Access' })
    expect(dialog.querySelector('[data-access-mode="server-access"]')!.hasAttribute('data-danger')).toBe(true)
    expect(dialog.querySelector('[data-access-mode="danger-full-access"]')!.hasAttribute('data-danger')).toBe(false)
    expect(dialog.querySelector('[data-access-mode="danger-full-access"]')!.hasAttribute('data-elevated')).toBe(true)
  })

  it('asks first, in red', () => {
    showAccess('workspace-write', vi.fn(async () => true), ['server-access'], ['server-access'])
    fireEvent.click(pill())
    fireEvent.click(document.querySelector<HTMLElement>('[data-access-mode="server-access"]')!)
    expect(document.querySelector('[data-vesta-access-confirm]')!.hasAttribute('data-danger')).toBe(true)
  })

  it('is not danger without the setting', () => {
    showAccess('server-access')
    expect(pill().hasAttribute('data-elevated')).toBe(true)
    expect(pill().hasAttribute('data-danger')).toBe(false)
  })

  it('swaps the warning\'s tokens for the error\'s on the pill, the rung and the question, and reddens the card\'s edge', () => {
    const swap = /\{\s*--vesta-warn: var\(--vesta-error\);\s*--vesta-warn-soft: var\(--vesta-error-soft\);\s*--vesta-warn-fill: var\(--vesta-danger-fill\);/
    expect(chips).toMatch(new RegExp('\\.chip\\[data-danger\\] ' + swap.source))
    expect(panelCss).toMatch(new RegExp('\\.rung\\[data-danger\\],\\s*\\.panel\\[data-danger\\] ' + swap.source))
    expect(conversation).toContain("[data-composer-card]:has([data-vesta-chip='access'][data-danger]) {\n  --vesta-composer-edge: inset 0 0 0 var(--vesta-hairline, 1px) color-mix(in srgb, var(--vesta-error) 45%")
  })
})
