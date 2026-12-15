import { describe, expect, it, vi } from 'vitest'
import type { ContextMenuAction as MenuAction, ContextMenuActionView as MenuActionView, ContextMenuTarget as MenuTarget, ContextMenus } from '../src/client/dsh.ts'
import { LEAD_ORDER, TAIL_ORDER, registerHeaderActions } from '../src/client/chats/header-actions.ts'

type Contribution = Parameters<ContextMenus['register']>[0]

/** A menus service holding DSH's chat menu (as its workspace plugin resolves it) and the header contributions. */
function fakeMenus(chatMenu: (target: MenuTarget) => readonly MenuActionView[]) {
  const contributions: Contribution[] = []
  const selected: string[] = []
  const disposed: string[] = []
  let resolutions = 0
  const menus: ContextMenus = {
    register: (contribution) => {
      contributions.push(contribution)
      return () => { contributions.splice(contributions.indexOf(contribution), 1) }
    },
    resolve: (target) => {
      const n = ++resolutions
      const views = chatMenu(target)
      return {
        source: { getSnapshot: () => views, subscribe: () => () => {} },
        ready: Promise.resolve(),
        select: (id) => { selected.push(id) },
        dispose: () => { disposed.push(String(n)) },
      }
    },
  }
  return { menus, contributions, selected, disposed }
}

const DSH_CHAT_MENU: readonly MenuActionView[] = [
  { id: 'session.pin/pin', label: 'Pin', icon: { key: 'workspace.pin' } },
  { id: 'session.rename/rename', label: 'Rename' },
  { id: 'session.fork/fork', label: 'Fork' },
  { id: 'session.id/copy', label: 'Copy session ID', separatorBefore: true },
  { id: 'session.archive/archive', label: 'Archive', separatorBefore: true },
]

describe('the chat header ⋯ carries the open chat\'s own actions', () => {
  it('offers DSH\'s Pin and Rename first and Archive last, after a separator', async () => {
    const { menus, contributions } = fakeMenus(() => DSH_CHAT_MENU)
    registerHeaderActions(menus, () => 'Trip plan', [])
    expect(contributions.map(c => [c.target, c.order])).toEqual([['sessionHeader', LEAD_ORDER], ['sessionHeader', TAIL_ORDER]])
    const signal = new AbortController().signal
    const lead = await contributions[0]!.resolve({ sessionId: 's1' }, signal) as readonly MenuAction[]
    const tail = await contributions[1]!.resolve({ sessionId: 's1' }, signal) as readonly MenuAction[]
    expect(lead.map(a => [a.id, a.label, a.separatorBefore])).toEqual([['pin', 'Pin', false], ['rename', 'Rename', false]])
    expect(lead[0]!.icon).toEqual({ key: 'workspace.pin' })
    expect(tail.map(a => [a.id, a.label, a.separatorBefore])).toEqual([['archive', 'Archive', true]])
  })

  it('asks DSH\'s chat menu with the chat\'s title, and runs DSH\'s own action when one is chosen', async () => {
    const seen: MenuTarget[] = []
    const { menus, contributions, selected } = fakeMenus((target) => { seen.push(target); return DSH_CHAT_MENU })
    registerHeaderActions(menus, id => id === 's1' ? 'Trip plan' : '', [])
    const lead = await contributions[0]!.resolve({ sessionId: 's1' }, new AbortController().signal) as readonly MenuAction[]
    expect(seen[0]).toEqual({ kind: 'session', value: { sessionId: 's1', displayTitle: 'Trip plan' } })
    await lead[1]!.run!()
    expect(selected).toEqual(['session.rename/rename'])
  })

  it('shows only what DSH offers (an archived chat has no Pin; no access, no Rename)', async () => {
    const { menus, contributions } = fakeMenus(() => [{ id: 'session.archive/archive', label: 'Restore' }])
    registerHeaderActions(menus, () => '', [])
    expect(await contributions[0]!.resolve({ sessionId: 's1' }, new AbortController().signal)).toEqual([])
    expect((await contributions[1]!.resolve({ sessionId: 's1' }, new AbortController().signal) as readonly MenuAction[]).map(a => a.label)).toEqual(['Restore'])
  })

  it('releases every resolution it makes, and both groups on removal', async () => {
    const { menus, contributions, disposed } = fakeMenus(() => DSH_CHAT_MENU)
    const remove = registerHeaderActions(menus, () => '', [])
    const aborted = new AbortController()
    aborted.abort()
    expect(await contributions[0]!.resolve({ sessionId: 's1' }, aborted.signal)).toEqual([])
    expect(disposed.length).toBeGreaterThan(0)
    remove()
    expect(contributions).toEqual([])
  })

  it('passes its sources on, so the menu follows pins and titles', () => {
    const { menus, contributions } = fakeMenus(() => [])
    const source = { getSnapshot: () => 1, subscribe: vi.fn(() => () => {}) }
    registerHeaderActions(menus, () => '', [source])
    expect(contributions[0]!.observe!({ sessionId: 's1' })).toEqual([source])
  })
})
