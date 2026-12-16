/**
 * The new-chat screen: the mark, the date, the greeting or
 * the folder, and a Now strip of what is in motion, scoped to where the new chat is; the composer always at the bottom.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { HOME_LIMITS, homeContinue, homeNow, homeTime, type HomeChat } from '../src/client/hero/home.ts'
import { homeData } from '../src/client/hero/source.ts'
import type { SessionRow } from '../src/client/chats/model.ts'
import type { ScheduleEntry } from '../src/client/dsh.ts'

const NOW = new Date(2026, 11, 9, 15, 0).getTime()
const HOUR = 3_600_000
const chat = (id: string, hoursAgo: number, extra: Partial<HomeChat> = {}): HomeChat => ({ id, title: `Chat ${id}`, updatedAt: NOW - hoursAgo * HOUR, running: false, ...extra })

describe('the cards', () => {
  it('holds only what is in motion: running chats first, then jobs, then tasks due next; three at most', () => {
    const cards = homeNow({
      chats: [chat('a', 1), chat('b', 2, { running: true }), chat('c', 3), chat('d', 4), chat('e', 5)],
      jobs: [{ id: 'j1', label: 'Photo sync', chatId: 'c', startedAt: NOW - HOUR }],
      tasks: [{ id: 't2', title: 'Later', at: NOW + 5 * HOUR, repeat: 'daily' }, { id: 't1', title: 'Soon', at: NOW + HOUR, repeat: 'at', chatId: 'a' }],
      now: NOW, untitled: 'New chat',
    })
    expect(cards.map(card => `${card.kind}:${card.title}`)).toEqual(['running:Chat b', 'job:Photo sync', 'task:Soon'])
    expect(cards.some(card => card.kind === 'recent')).toBe(false)
  })

  it('shows a chat once, keeps to three, and leaves out tasks already past', () => {
    const chats = Array.from({ length: 10 }, (_, i) => chat(`r${i}`, i, { running: true }))
    const cards = homeNow({ chats, jobs: [{ id: 'j', label: 'Sync', chatId: 'r0', startedAt: NOW }], tasks: [], now: NOW, untitled: 'New chat' })
    expect(cards.map(card => card.kind)).toEqual(['running', 'running', 'running'])
    expect(cards).toHaveLength(HOME_LIMITS.now)
    const one = homeNow({ chats: [chat('x', 1, { running: true })], jobs: [{ id: 'j', label: 'Sync', chatId: 'x', startedAt: NOW }], tasks: [{ id: 'old', title: 'Past', at: NOW - HOUR, repeat: 'at' }], now: NOW, untitled: 'New chat' })
    expect(one.map(card => card.kind)).toEqual(['running'])
  })

  it('is empty when nothing is in motion, however many chats there are', () => {
    expect(homeNow({ chats: [chat('a', 1), chat('b', 2)], jobs: [], tasks: [], now: NOW, untitled: 'New chat' })).toEqual([])
  })

  it('offers at most four chats to continue, latest first, and never one without a title', () => {
    const cards = homeContinue({ chats: [chat('u', 0, { title: '' }), chat('w', 1, { title: '  ' }), chat('d', 5), chat('a', 2), chat('b', 3), chat('c', 4)] })
    expect(cards.map(card => `${card.kind}:${card.title}`)).toEqual(['recent:Chat a', 'recent:Chat b', 'recent:Chat c', 'recent:Chat d'])
    expect(cards).toHaveLength(HOME_LIMITS.recent)
  })

  it('gives the clock today, the weekday this week, and the date before that', () => {
    expect(homeTime(NOW - HOUR, NOW, 'en-GB')).toBe('14:00')
    expect(homeTime(NOW - 2 * 24 * HOUR, NOW, 'en-GB')).toBe('Mon')
    expect(homeTime(NOW - 20 * 24 * HOUR, NOW, 'en-GB')).toBe('19 Nov')
  })
})

describe('the scope', () => {
  const row = (id: string, hoursAgo: number, extra: Partial<SessionRow> = {}): SessionRow =>
    ({ id, displayTitle: `Chat ${id}`, title: `Chat ${id}`, running: false, blank: false, updatedAt: NOW - hoursAgo * HOUR, retainedBy: {}, ...extra })
  const list = (...rows: SessionRow[]) => ({ ids: rows.map(r => r.id), byId: Object.fromEntries(rows.map(r => [r.id, r])) })
  const workspaces = {
    items: [
      { workspaceId: 'home', title: 'Home', path: '/w', sessionIds: ['a', 'b', 'c', 'new-top'] },
      { workspaceId: 'trip', title: 'Lisbon trip', path: '/w/lisbon', sessionIds: ['f1', 'f2', 'new-folder'] },
    ],
    pinnedSessionIds: [], archivedSessionIds: [],
  }
  const settings = { hideWorkspaces: true, workspace: '/w', folders: true }
  const tasks: ScheduleEntry[] = [
    { id: 't-top', title: 'Bins', kind: 'weekly', scheduledAt: new Date(NOW + HOUR).toISOString(), status: 'active', target: { kind: 'session', sessionId: 'a' } },
    { id: 't-folder', title: 'Fares', kind: 'daily', scheduledAt: new Date(NOW + 2 * HOUR).toISOString(), status: 'active', target: { kind: 'new', create: { cwd: '/w/lisbon/' } } },
    { id: 't-paused', title: 'Paused', kind: 'daily', scheduledAt: new Date(NOW + HOUR).toISOString(), status: 'paused', target: { kind: 'session', sessionId: 'f1' } },
  ]
  const jobRows = { f1: [{ id: 'j1', label: 'Fare scan', status: 'running', startedAt: NOW }, { id: 'j0', label: 'Done', status: 'completed', startedAt: NOW }], a: [{ id: 'j2', label: 'Sync', status: 'running', startedAt: NOW }] }
  const sessions = (open: string) => list(row('a', 1), row('b', 2, { running: true }), row('c', 3), row('f1', 4), row('f2', 5), row(open, 0, { blank: true, retainedBy: { mainView: 1 } }))

  it('at the top level: every chat, folder names on folder chats, all active tasks and running jobs', () => {
    const data = homeData({ sessions: sessions('new-top'), workspaces, settings, jobRows, schedule: tasks })
    expect(data.scope).toEqual({ kind: 'top' })
    expect(data.chats.map(c => c.id).sort()).toEqual(['a', 'b', 'c', 'f1', 'f2'])
    expect(data.chats.find(c => c.id === 'f1')?.folder).toBe('Lisbon trip')
    expect(data.chats.find(c => c.id === 'a')?.folder).toBeUndefined()
    expect(data.tasks.map(t => t.id).sort()).toEqual(['t-folder', 't-top'])
    expect(data.jobs.map(j => j.id).sort()).toEqual(['j1', 'j2'])
  })

  it('in a folder: only its chats, its jobs and its tasks (by chat, or by the working folder of a task that starts one)', () => {
    const data = homeData({ sessions: sessions('new-folder'), workspaces, settings, jobRows, schedule: tasks })
    expect(data.scope).toEqual({ kind: 'folder', id: 'trip', title: 'Lisbon trip', count: 2 })
    expect(data.chats.map(c => c.id).sort()).toEqual(['f1', 'f2'])
    expect(data.chats.every(c => c.folder === undefined)).toBe(true)
    expect(data.tasks.map(t => t.id)).toEqual(['t-folder'])
    expect(data.jobs.map(j => j.id)).toEqual(['j1'])
  })

  it('without folders it is always the top level, and it follows only the latest chats\' jobs', () => {
    const data = homeData({ sessions: sessions('new-folder'), workspaces, settings: { hideWorkspaces: false }, jobRows: {}, schedule: [] })
    expect(data.scope).toEqual({ kind: 'top' })
    expect(data.watch[0]).toBe('a')
    expect(data.jobsOn).toBe(false)
    expect(data.starters).toBeUndefined()
  })

  it('carries the starter suggestions from the settings: trimmed, blanks dropped, four at most', () => {
    const data = homeData({ sessions: sessions('new-top'), workspaces, settings: { ...settings, starters: [' Plan a trip ', '', 'A', 'B', 'C', 'D'] }, jobRows: {}, schedule: [] })
    expect(data.starters).toEqual([{ text: 'Plan a trip' }, { text: 'A' }, { text: 'B' }, { text: 'C' }])
  })

  it('reads a starter with a description and an icon beside plain ones, and drops one without a text', () => {
    const starters = [{ text: ' Plan a trip ', description: ' Flights, beds and a route ', icon: 'compass' }, 'Fix a bug', { description: 'no text' }, { text: 'Bare', description: ' ' }, 7 as never]
    const data = homeData({ sessions: sessions('new-top'), workspaces, settings: { ...settings, starters }, jobRows: {}, schedule: [] })
    expect(data.starters).toEqual([
      { text: 'Plan a trip', description: 'Flights, beds and a route', icon: 'compass' },
      { text: 'Fix a bug' },
      { text: 'Bare', description: undefined, icon: undefined },
    ])
  })
})

describe('the layout', () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/hero/Hero.module.css'), 'utf8')

  it('keeps the composer at the bottom on every screen size, not only on a narrow one', () => {
    const rule = css.indexOf('.hero .body [data-conversation-scroll][data-conversation-scroll] {')
    expect(rule).toBeGreaterThan(-1)
    expect(css.slice(0, rule)).not.toMatch(/@media[^{]*\{[^}]*$/)
    expect(css.slice(rule, css.indexOf('}', rule))).toContain('justify-content: flex-end')
  })

  it('never nests :has() inside :has()', () => {
    expect(css).not.toMatch(/:has\([^)]*:has\(/)
  })

  it('stands on the Hearth tokens: no raw font size, colour, duration or radius of its own', () => {
    const own = css.slice(0, css.indexOf('.body {')).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(own).not.toMatch(/font-size:\s*[\d.]+px/)
    expect(own).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(own).not.toMatch(/border-radius:\s*[\d.]+(px|%)/)
    expect(own).not.toMatch(/(transition|animation)[^;]*\b[\d.]+m?s\b/)
    expect(own).toContain('var(--vesta-font-rounded')
  })

  it('keeps the ember gradient to the greeting, and stills the bloom and the pilot light under reduced motion', () => {
    expect(css).not.toContain('--vesta-ember-gradient')
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.mark\[data-bloom\]::before,\s*\.card:first-child \.pilot::after \{\s*animation: none/)
    // One warm thing moves: only the first card's pilot light breathes.
    expect(css.match(/animation: breathe/g)).toHaveLength(1)
    expect(css).toContain('.card:first-child .pilot::after {\n  animation: breathe')
  })

  it('sets the greeting per the type table: title-1 on a phone, its 48/56 cut on a wide chat, tracking -0.02em', () => {
    const title = css.slice(css.indexOf('\n.title {'), css.indexOf('}', css.indexOf('\n.title {')))
    expect(title).toContain('font-size: var(--vesta-fs-title-1);')
    expect(title).toContain('line-height: var(--vesta-lh-title-1);')
    expect(title).toContain('letter-spacing: var(--vesta-tr-title-1, -0.02em);')
    const wide = css.slice(css.indexOf('@container (min-width: 641px)'), css.indexOf('@container (max-width: 520px)'))
    expect(wide).toMatch(/\.greeting\[data-scope='top'\] \.title \{\s*font-size: var\(--vesta-fs-greeting, var\(--vesta-space-48\)\);\s*line-height: var\(--vesta-lh-greeting, 56px\);\s*letter-spacing: var\(--vesta-tr-title-1, -0\.02em\);/)
  })

  it('sets the date and the strip label as overlines', () => {
    for (const selector of ['\n.date {', '\n.stripLabel {']) {
      const rule = css.slice(css.indexOf(selector), css.indexOf('}', css.indexOf(selector)))
      for (const declaration of ['font-size: var(--vesta-fs-overline);', 'line-height: var(--vesta-lh-overline);', 'letter-spacing: var(--vesta-tr-overline, 0.08em);', 'text-transform: uppercase;', 'color: var(--vesta-label-3);']) expect(rule).toContain(declaration)
    }
  })

  it('sits on the shared column: its width token, centred until the composer card\'s edges are measured, text from the left edge', () => {
    expect(css).toContain('--hero-inset: max(var(--vesta-space-16), calc((100% - var(--vesta-column, 720px)) / 2));')
    const greeting = css.slice(css.indexOf('\n.greeting {'), css.indexOf('}', css.indexOf('\n.greeting {')))
    expect(greeting).toContain('padding: var(--vesta-space-24) var(--vesta-hero-column-right, var(--hero-inset)) 0 var(--vesta-hero-column-left, var(--hero-inset));')
    expect(greeting).toContain('text-align: left;')
    expect(css).not.toContain('640px')
  })

  it('lays the starters out two by two at every width, and stacks the Now cards on a phone', () => {
    expect(css).toMatch(/\.starters \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
    const narrow = css.slice(css.indexOf('@container (max-width: 520px)'), css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(narrow).toMatch(/\.cards \{\s*grid-template-columns: minmax\(0, 1fr\);/)
    // The Now cards sit on the same two columns as the starters; an odd one out takes the row.
    expect(css).toMatch(/\.cards \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
    expect(css).toContain('.cards > :first-child:nth-last-child(odd) {\n  grid-column: 1 / -1;')
    expect(narrow).not.toMatch(/\.starters \{[^}]*grid-template-columns/)
  })

  it('gives every card the surface finish, the lg radius, 16px of padding and one set of states', () => {
    const rule = css.slice(css.indexOf('.card,\n.starter {'))
    const card = rule.slice(0, rule.indexOf('}'))
    for (const declaration of ['border-radius: var(--vesta-radius-lg)', 'padding: var(--vesta-space-16);', 'background: var(--vesta-surface)', 'box-shadow: var(--hero-finish);']) expect(card).toContain(declaration)
    // The finish: the token, and the same two inset lines where the token is missing.
    expect(css).toContain('--hero-finish: var(--vesta-finish, inset 0 0 0 var(--vesta-hairline, 1px) var(--vesta-edge, var(--vesta-float-edge)), inset 0 1px 0 var(--vesta-highlight, rgba(255, 255, 255, 0.04)));')
    // Hover +4%, pressed +8% with the press scale, the focus ring: the same for a Now card and a starter.
    // (A plugin's reading takes the same wash; the press scale is for cards only, as a row never scales.)
    expect(css).toMatch(/:is\(\.card, \.starter, button\.reading\):hover \{\s*--hero-wash: var\(--vesta-hover\);/)
    expect(css).toMatch(/:is\(\.card, \.starter, button\.reading\):active \{\s*--hero-wash: var\(--vesta-pressed\);/)
    expect(css).toMatch(/:is\(\.card, \.starter\):active \{\s*transform: scale\(var\(--vesta-press-scale, 0\.98\)\);/)
    expect(css).toMatch(/:is\(\.card, \.starter\):focus-visible \{\s*outline: var\(--vesta-focus-width, 2px\) solid var\(--vesta-focus\);\s*outline-offset: var\(--vesta-focus-offset, 2px\);/)
    expect(css.match(/:hover/g)).toHaveLength(1)
  })

  it('draws a plugin\'s readings as one surface of cells on the type table, one row at every width', () => {
    const rule = (selector: string): string => { const at = css.indexOf(`\n${selector} {`); return css.slice(at, css.indexOf('}', at)) }
    // The surface is the card's own, its finish drawn over the cells.
    for (const declaration of ['border-radius: var(--vesta-radius-lg)', 'background: var(--vesta-surface)', 'overflow: hidden;']) expect(rule('.readings')).toContain(declaration)
    expect(rule('.readings::after')).toContain('box-shadow: var(--hero-finish);')
    // One row: the cells share the column while each keeps its minimum, and scroll sideways when they cannot.
    for (const declaration of ['grid-auto-flow: column;', 'grid-auto-columns: minmax(var(--home-reading-min, 120px), 1fr);', 'overflow-x: auto;']) expect(rule('.readingsRow')).toContain(declaration)
    // A cell: 12/16 of padding, lines 4px apart, a hairline between two cells; no press scale.
    for (const declaration of ['padding: var(--vesta-space-12) var(--vesta-space-16);', 'gap: var(--vesta-space-4);']) expect(rule('.reading')).toContain(declaration)
    expect(rule('.reading + .reading::before')).toContain('width: var(--vesta-hairline, 1px);')
    expect(css).not.toMatch(/button\.reading[^{]*\{[^}]*transform/)
    // The name and the detail are captions, the value the body line with figures of one width (17/24 on a phone).
    for (const selector of ['.readingHead', '.readingDetail']) for (const declaration of ['font-size: var(--vesta-fs-caption);', 'line-height: var(--vesta-lh-caption);', 'color: var(--vesta-label-2);']) expect(rule(selector)).toContain(declaration)
    for (const declaration of ['font-size: var(--vesta-fs-callout);', 'line-height: var(--vesta-lh-callout);', 'font-variant-numeric: tabular-nums;']) expect(rule('.readingValue')).toContain(declaration)
    const narrow = css.slice(css.indexOf('@container (max-width: 520px)'), css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(narrow).toMatch(/\.readingValue \{\s*font-size: var\(--vesta-fs-body\);\s*line-height: var\(--vesta-lh-body\);/)
    // A share is a 32 by 4 bar; a state colours the value and the glyph only.
    for (const declaration of ['width: var(--vesta-space-32);', 'height: var(--vesta-space-4);', 'background: var(--vesta-fill);']) expect(rule('.meter')).toContain(declaration)
    expect(css).toContain(".reading[data-tone='attention'] {\n  --home-reading-tone: var(--vesta-warn);")
    expect(css).toContain(".reading[data-tone='critical'] {\n  --home-reading-tone: var(--vesta-error);")
    // The focus ring sits inside the cell, and nothing moves under reduced motion.
    expect(rule('button.reading:focus-visible')).toContain('outline-offset: calc(var(--vesta-space-4) * -1);')
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toContain('button.reading::after')
  })

  it('draws every lead circle alike: 40px round with the 20px icon, neutral unless the chat is running', () => {
    const lead = css.slice(css.indexOf('.lead,\n.starterIcon {'))
    const circle = lead.slice(0, lead.indexOf('}'))
    for (const declaration of ['width: var(--vesta-space-40);', 'height: var(--vesta-space-40);', 'corner-shape: round;', 'font-size: var(--vesta-icon-20);', 'background: var(--vesta-fill);']) expect(circle).toContain(declaration)
    // No second size on a narrow chat.
    expect(css.match(/\.starterIcon/g)).toHaveLength(1)
    expect(css).toMatch(/\.card\[data-kind='running'\] \.lead \{\s*background: var\(--vesta-accent-soft\);/)
  })

  it('pairs every full-round radius with corner-shape: round (Chromium draws a squircle otherwise)', () => {
    for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]*\{[^{}]*border-radius: var\(--vesta-radius-full\)[^{}]*\}/g) ?? []) expect(rule).toContain('corner-shape: round;')
  })

  it('draws the greeting in solid ink, no clipped gradient', () => {
    expect(css).not.toContain('background-clip: text')
  })

  it('hides nothing behind a hover: no card text depends on :hover', () => {
    for (const rule of css.match(/[^{}]*:hover[^{]*\{[^}]*\}/g) ?? []) expect(rule).not.toMatch(/display|visibility|opacity|content/)
  })

  it('tightens the New chat foot while the keyboard is open and the composer has focus', () => {
    const selector = ":global(html[data-vesta-keyboard]) .hero [data-composer-seat] [class*='_composerHero']:has([data-composer-input]:focus)"
    expect(css.split(selector)[1]?.split('}')[0]).toContain('padding-bottom: var(--vesta-space-12)')
  })
})
