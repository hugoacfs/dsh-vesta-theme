/** The chat list shows the right chats in the right groups. */
import { describe, expect, it } from 'vitest'
import { chatRows, newChatOpen, DEFAULT_VIEW, EARLIER_FIRST, EARLIER_PAGE, fixedWorkspace, groupChats, isDefaultView, parseView, rowTime, showRows, type SessionRow } from '../src/client/chats/model.ts'

const NOW = new Date(2026, 11, 6, 15, 0).getTime()
const HOUR = 3_600_000
const row = (id: string, hoursAgo: number, extra: Partial<SessionRow> = {}): SessionRow =>
  ({ id, displayTitle: `Chat ${id}`, title: `Chat ${id}`, running: false, blank: false, updatedAt: NOW - hoursAgo * HOUR, retainedBy: {}, ...extra })
const list = (...rows: SessionRow[]) => ({ ids: rows.map(r => r.id), byId: Object.fromEntries(rows.map(r => [r.id, r])) })
const noWorkspaces = { items: [], pinnedSessionIds: [], archivedSessionIds: [] }

describe('which chats show', () => {
  it('leaves out archived chats, subagents\' sessions and untouched blank chats', () => {
    const rows = chatRows(list(row('a', 1), row('b', 2), row('c', 3, { origin: 'subagent' }), row('d', 4, { blank: true })), { ...noWorkspaces, archivedSessionIds: ['b'] })
    expect(rows.map(r => r.id)).toEqual(['a'])
  })

  it('does not list a new chat, even on screen; the New chat button marks it instead', () => {
    const onNew = list(row('a', 1), row('d', 0, { blank: true, retainedBy: { mainView: 1 } }))
    expect(chatRows(onNew, noWorkspaces).map(r => r.id)).toEqual(['a'])
    expect(newChatOpen(onNew)).toBe(true)
    expect(newChatOpen(list(row('a', 1)))).toBe(true)
    expect(newChatOpen(list(row('a', 1, { retainedBy: { mainView: 1 } })))).toBe(false)
  })

  it('shows a chat that never got a title as untitled, not under its folder name', () => {
    const rows = chatRows(list(row('u', 1, { title: undefined, displayTitle: 'workspace' }), row('t', 2)), noWorkspaces)
    expect(rows.map(r => [r.id, r.title, r.untitled])).toEqual([['u', '', true], ['t', 'Chat t', false]])
    expect(groupChats(rows, [], NOW, 'workspace')).toEqual([])
  })

  it('names the workspace only for chats outside the main one', () => {
    const items = [{ workspaceId: 'w', title: 'Home', sessionIds: ['a', 'b'] }, { workspaceId: 'v', title: 'Work', sessionIds: ['c'] }]
    const rows = chatRows(list(row('a', 1), row('b', 2), row('c', 3)), { ...noWorkspaces, items })
    expect(rows.map(r => r.workspace)).toEqual([undefined, undefined, 'Work'])
  })
})

describe('groups', () => {
  it('puts pinned chats first in pin order, then by day', () => {
    const rows = chatRows(list(row('a', 1), row('b', 20), row('c', 24 * 3), row('d', 24 * 30), row('p', 24 * 40)), { ...noWorkspaces, pinnedSessionIds: ['p'] })
    const groups = groupChats(rows, ['p'], NOW)
    expect(groups.map(g => [g.id, g.rows.map(r => r.id)])).toEqual([
      ['pinned', ['p']], ['today', ['a']], ['yesterday', ['b']], ['week', ['c']], ['earlier', ['d']],
    ])
  })

  it('searches titles into one group', () => {
    const rows = chatRows(list(row('a', 1, { displayTitle: 'Sample forecast' }), row('b', 2, { displayTitle: 'Project notes' })), noWorkspaces)
    expect(groupChats(rows, [], NOW, 'forecast')).toEqual([{ id: 'results', rows: [expect.objectContaining({ id: 'a' })] }])
    expect(groupChats(rows, [], NOW, 'nothing')).toEqual([])
  })

  it('shows five Earlier chats first, then pages by thirty', () => {
    expect(EARLIER_FIRST).toBe(5)
    expect(EARLIER_PAGE).toBe(30)
  })
})

describe('hidden workspaces', () => {
  const items = [
    { workspaceId: 'w1', title: 'workspace', path: '/workspace', sessionIds: ['a', 'b', 'c'] },
    { workspaceId: 'w2', title: 'Example project', path: '/workspace/example-project/', sessionIds: ['d'] },
  ]

  it('starts new chats in the configured folder, matched with or without a trailing slash', () => {
    expect(fixedWorkspace(items, '/workspace/example-project')).toBe('w2')
  })

  it('falls back to the first workspace made, so a busy new folder never becomes the top level', () => {
    const fresh = [
      { workspaceId: 'trip', path: '/d/trip', createdAt: '2026-05-02T10:00:00.000Z', sessionIds: ['a', 'b'] },
      { workspaceId: 'default', path: '/d/default-workspace', createdAt: '2026-05-01T10:00:00.000Z', sessionIds: [] },
    ]
    expect(fixedWorkspace(fresh, '')).toBe('default')
  })

  it('without creation times, falls back to the workspace holding most chats', () => {
    expect(fixedWorkspace(items, '')).toBe('w1')
    expect(fixedWorkspace(items, '/no/such/folder')).toBe('w1')
    expect(fixedWorkspace([], '')).toBeUndefined()
  })

  it('names no workspaces in the list', () => {
    const rows = chatRows(list(row('d', 1)), { ...noWorkspaces, items }, false)
    expect(rows[0]?.workspace).toBeUndefined()
  })
})

describe('view options', () => {
  const now = NOW
  const ids = (groups: ReturnType<typeof groupChats>) => groups.map(group => `${group.id}:${group.rows.map(row => row.id).join(',')}`)

  it('shows active chats by default, every chat with All, and only archived ones with Archived; an archived chat loses its pin', () => {
    const state = { ...noWorkspaces, archivedSessionIds: ['b'], pinnedSessionIds: ['b'] }
    const all = chatRows(list(row('a', 1), row('b', 2)), state, true, 'all')
    expect(all.find(r => r.id === 'b')).toMatchObject({ archived: true, pinned: false })
    expect(showRows(all, 'active').map(r => r.id)).toEqual(['a'])
    expect(showRows(all, 'all').map(r => r.id)).toEqual(['a', 'b'])
    expect(showRows(all, 'archived').map(r => r.id)).toEqual(['b'])
    expect(chatRows(list(row('a', 1), row('b', 2)), state).map(r => r.id)).toEqual(['a'])
  })

  it('sorts inside each group, and oldest first turns the date groups round', () => {
    const rows = chatRows(list(row('a', 1, { displayTitle: 'zebra' }), row('b', 2, { displayTitle: 'apple' }), row('c', 24 * 30, { displayTitle: 'mango' })), noWorkspaces)
    expect(ids(groupChats(rows, [], now, '', { sort: 'title', group: true }))[0]).toMatch(/:b,a$/)
    expect(ids(groupChats(rows, [], now, '', { sort: 'oldest', group: true }))).toEqual(['earlier:c', 'today:b,a'])
  })

  it('makes one list with grouping off, still led by pinned chats in pin order', () => {
    const rows = chatRows(list(row('a', 1), row('b', 24 * 30), row('p', 24 * 40)), { ...noWorkspaces, pinnedSessionIds: ['p'] })
    expect(ids(groupChats(rows, ['p'], now, '', { sort: 'oldest', group: false }))).toEqual(['pinned:p', 'all:b,a'])
  })

  it('reads a stored view field by field, and knows the default', () => {
    expect(parseView({ show: 'archived', sort: 'nonsense' })).toEqual({ ...DEFAULT_VIEW, show: 'archived' })
    expect(parseView('junk')).toEqual(DEFAULT_VIEW)
    expect(isDefaultView(DEFAULT_VIEW)).toBe(true)
    expect(isDefaultView({ ...DEFAULT_VIEW, group: false })).toBe(false)
  })
})

describe('the row time', () => {
  it('has one format: 24-hour time today, the weekday this week, else day and month (with the year when not this one)', () => {
    expect(rowTime(new Date(2026, 11, 6, 9, 12).getTime(), NOW)).toBe('09:12')
    expect(rowTime(new Date(2026, 11, 4, 18, 0).getTime(), NOW)).toBe('Fri')
    expect(rowTime(new Date(2026, 10, 29, 8, 0).getTime(), NOW)).toBe('29 Nov')
    expect(rowTime(new Date(2025, 10, 29, 8, 0).getTime(), NOW)).toBe('29 Nov 2025')
  })
})
