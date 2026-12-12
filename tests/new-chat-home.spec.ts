/**
 * The new-chat screen: the date, the greeting or the folder, and cards for what is in motion
 * and recent, scoped to where the new chat is; the composer always at the bottom.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { HOME_LIMITS, homeCards, homeTime, type HomeChat } from '../src/client/hero/home.ts'
import { homeData } from '../src/client/hero/source.ts'
import type { SessionRow } from '../src/client/chats/model.ts'
import type { ScheduleEntry } from '../src/client/dsh.ts'

const NOW = new Date(2026, 11, 9, 15, 0).getTime()
const HOUR = 3_600_000
const chat = (id: string, hoursAgo: number, extra: Partial<HomeChat> = {}): HomeChat => ({ id, title: `Chat ${id}`, updatedAt: NOW - hoursAgo * HOUR, running: false, ...extra })

describe('the cards', () => {
  it('puts running chats first, then jobs, then tasks due next, then the latest chats', () => {
    const cards = homeCards({
      chats: [chat('a', 1), chat('b', 2, { running: true }), chat('c', 3), chat('d', 4), chat('e', 5)],
      jobs: [{ id: 'j1', label: 'Photo sync', chatId: 'c', startedAt: NOW - HOUR }],
      tasks: [{ id: 't2', title: 'Later', at: NOW + 5 * HOUR, repeat: 'daily' }, { id: 't1', title: 'Soon', at: NOW + HOUR, repeat: 'at', chatId: 'a' }],
      now: NOW, untitled: 'Untitled chat',
    })
    expect(cards.map(card => `${card.kind}:${card.title}`)).toEqual(['running:Chat b', 'job:Photo sync', 'task:Soon', 'task:Later', 'recent:Chat a', 'recent:Chat d'])
  })

  it('shows a chat once, keeps to the limits, and leaves out tasks already past', () => {
    const chats = Array.from({ length: 10 }, (_, i) => chat(`r${i}`, i, { running: true }))
    const cards = homeCards({ chats, jobs: [], tasks: [{ id: 'old', title: 'Past', at: NOW - HOUR, repeat: 'at' }], now: NOW, untitled: 'Untitled chat' })
    expect(cards.filter(card => card.kind === 'running')).toHaveLength(HOME_LIMITS.running)
    expect(cards).toHaveLength(HOME_LIMITS.total)
    expect(new Set(cards.map(card => 'chatId' in card ? card.chatId : card.key)).size).toBe(cards.length)
    expect(cards.some(card => card.kind === 'task')).toBe(false)
  })

  it('names a chat never titled, and shows only the latest chats when nothing is in motion', () => {
    const cards = homeCards({ chats: [chat('u', 1, { title: '' }), chat('v', 2)], jobs: [], tasks: [], now: NOW, untitled: 'Untitled chat' })
    expect(cards.map(card => `${card.kind}:${card.title}`)).toEqual(['recent:Untitled chat', 'recent:Chat v'])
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
      { workspaceId: 'trip', title: 'Sample trip', path: '/w/sample', sessionIds: ['f1', 'f2', 'new-folder'] },
    ],
    pinnedSessionIds: [], archivedSessionIds: [],
  }
  const settings = { hideWorkspaces: true, workspace: '/w', folders: true }
  const tasks: ScheduleEntry[] = [
    { id: 't-top', title: 'Bins', kind: 'weekly', scheduledAt: new Date(NOW + HOUR).toISOString(), status: 'active', target: { kind: 'session', sessionId: 'a' } },
    { id: 't-folder', title: 'Fares', kind: 'daily', scheduledAt: new Date(NOW + 2 * HOUR).toISOString(), status: 'active', target: { kind: 'new', create: { cwd: '/w/sample/' } } },
    { id: 't-paused', title: 'Paused', kind: 'daily', scheduledAt: new Date(NOW + HOUR).toISOString(), status: 'paused', target: { kind: 'session', sessionId: 'f1' } },
  ]
  const jobRows = { f1: [{ id: 'j1', label: 'Fare scan', status: 'running', startedAt: NOW }, { id: 'j0', label: 'Done', status: 'completed', startedAt: NOW }], a: [{ id: 'j2', label: 'Sync', status: 'running', startedAt: NOW }] }
  const sessions = (open: string) => list(row('a', 1), row('b', 2, { running: true }), row('c', 3), row('f1', 4), row('f2', 5), row(open, 0, { blank: true, retainedBy: { mainView: 1 } }))

  it('at the top level: every chat, folder names on folder chats, all active tasks and running jobs', () => {
    const data = homeData({ sessions: sessions('new-top'), workspaces, settings, jobRows, schedule: tasks })
    expect(data.scope).toEqual({ kind: 'top' })
    expect(data.chats.map(c => c.id).sort()).toEqual(['a', 'b', 'c', 'f1', 'f2'])
    expect(data.chats.find(c => c.id === 'f1')?.folder).toBe('Sample trip')
    expect(data.chats.find(c => c.id === 'a')?.folder).toBeUndefined()
    expect(data.tasks.map(t => t.id).sort()).toEqual(['t-folder', 't-top'])
    expect(data.jobs.map(j => j.id).sort()).toEqual(['j1', 'j2'])
  })

  it('in a folder: only its chats, its jobs and its tasks (by chat, or by the working folder of a task that starts one)', () => {
    const data = homeData({ sessions: sessions('new-folder'), workspaces, settings, jobRows, schedule: tasks })
    expect(data.scope).toEqual({ kind: 'folder', id: 'trip', title: 'Sample trip', count: 2 })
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
  })
})

describe('the layout', () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/hero/Hero.module.css'), 'utf8')

  it('keeps the composer at the bottom on every screen size, not only on a narrow one', () => {
    const rule = css.indexOf('.hero .body > [data-conversation-scroll][data-conversation-scroll] {')
    expect(rule).toBeGreaterThan(-1)
    expect(css.slice(0, rule)).not.toMatch(/@media[^{]*\{[^}]*$/)
    expect(css.slice(rule, css.indexOf('}', rule))).toContain('justify-content: flex-end')
  })

  it('shows no mark, and never nests :has() inside :has()', () => {
    const tsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/hero/Hero.tsx'), 'utf8')
    expect(tsx.slice(tsx.indexOf('export function HeroFrame'), tsx.indexOf('export function HeroMark'))).not.toContain('<img')
    expect(css).not.toMatch(/:has\([^)]*:has\(/)
  })

  it('tightens the New chat foot while the keyboard is open and the composer has focus', () => {
    const selector = ":global(html[data-vesta-keyboard]) .hero [data-composer-seat] [class*='_composerHero']:has([data-composer-input]:focus)"
    expect(css.split(selector)[1]?.split('}')[0]).toContain('padding-bottom: 10px')
  })
})
