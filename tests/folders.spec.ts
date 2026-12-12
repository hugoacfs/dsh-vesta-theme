/** Folders in the chat list's model: which workspaces are folders, which chats a level shows, and a folder's directory name. */
import { describe, expect, it } from 'vitest'
import { chatRows, folderDirName, folderRows, freeDirName, levelRows, type ChatRow } from '../src/client/chats/model.ts'

const row = (id: string, workspaceId: string | undefined, extra: Partial<ChatRow> = {}): ChatRow =>
  ({ id, title: id, updatedAt: 1, running: false, pinned: false, current: false, archived: false, untitled: false, workspaceId, ...extra })

describe('folders', () => {
  const workspaces = { items: [
    { workspaceId: 'root', title: 'vesta', path: '/example/workspace', sessionIds: ['a', 'b'] },
    { workspaceId: 'travel', title: 'Travel', path: '/example/workspace/Travel', sessionIds: ['t1', 't2'] },
    { workspaceId: 'empty', title: 'Health', path: '/example/workspace/Health', sessionIds: [] },
  ] }

  it('are every workspace but the top-level one, with their live chat count and a working mark', () => {
    const rows = [row('a', 'root'), row('t1', 'travel', { running: true }), row('t2', 'travel', { archived: true })]
    expect(folderRows(workspaces, 'root', rows)).toEqual([
      { id: 'travel', title: 'Travel', count: 1, running: true },
      { id: 'empty', title: 'Health', count: 0, running: false },
    ])
  })

  it('give each chat row its workspace', () => {
    const sessions = { ids: ['t1'], byId: { t1: { id: 't1', displayTitle: 'Trip', title: 'Trip', running: false, blank: false, updatedAt: 1, retainedBy: {} } } }
    expect(chatRows(sessions, { ...workspaces, pinnedSessionIds: [], archivedSessionIds: [] }, true, 'all')[0]?.workspaceId).toBe('travel')
  })

  it('show the top level\'s own chats, chats in no workspace and pins from any folder at the top; a folder\'s chats inside it', () => {
    const rows = [row('a', 'root'), row('loose', undefined), row('t1', 'travel'), row('t2', 'travel', { pinned: true })]
    expect(levelRows(rows, null, 'root').map(r => r.id)).toEqual(['a', 'loose', 't2'])
    expect(levelRows(rows, 'travel', 'root').map(r => r.id)).toEqual(['t1', 't2'])
    // A search or the archived view covers every folder from the top level.
    expect(levelRows(rows, null, 'root', true).map(r => r.id)).toEqual(['a', 'loose', 't1', 't2'])
  })

  it('make a typed name into one safe directory name, and a free one when it is taken', () => {
    expect(folderDirName('  Home / renovation: 2027? ')).toBe('Home - renovation- 2027-')
    expect(folderDirName('../secrets')).toBe('secrets')
    expect(folderDirName('...')).toBe('Folder')
    expect(folderDirName('a'.repeat(100))).toHaveLength(64)
    expect(freeDirName('Travel', ['/example/workspace', '/example/workspace/Travel', '/example/workspace/Travel 2'], '/example/workspace/')).toBe('Travel 3')
    expect(freeDirName('Health', ['/example/workspace/Travel'], '/example/workspace')).toBe('Health')
  })
})
