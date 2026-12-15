// @vitest-environment jsdom
/**
 * The phone's chat header keeps one "⋯": the views and the right panel move into it as rows that press DSH's own
 * (hidden) buttons.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { headerActions } from '../src/client/conversation/header-menu.ts'

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers() })

const header = `<header><div data-slot="conversation.session.header"><div><div><nav>Title</nav></div></div>
  <div><div role="tablist" data-conversation-tabs=""><button role="tab" aria-selected="true">Chat</button></div>
  <span><button aria-label="More conversation views" aria-haspopup="menu" id="views"></button></span></div></div>
  <div data-conversation-header-corner=""><button data-sidebar-right-expand="true" id="panel"></button></div></header>`

it('offers nothing off the phone', () => {
  document.body.innerHTML = header
  expect(headerActions(document, false)).toEqual([])
})

it('offers Views and Side panel on the phone, the first after a separator', () => {
  document.body.innerHTML = header
  const actions = headerActions(document, true)
  expect(actions.map(a => [a.id, a.label, a.separatorBefore])).toEqual([['views', 'Views', true], ['panel', 'Side panel', false]])
})

it('leaves a row out when DSH draws no such button', () => {
  document.body.innerHTML = header
  document.getElementById('views')!.remove()
  expect(headerActions(document, true).map(a => [a.id, a.separatorBefore])).toEqual([['panel', true]])
})

it('presses DSH\'s own button on the next frame, once the menu has closed', () => {
  vi.useFakeTimers()
  document.body.innerHTML = header
  const pressed = vi.fn()
  document.getElementById('views')!.addEventListener('click', pressed)
  headerActions(document, true)[0]!.run!()
  expect(pressed).not.toHaveBeenCalled()
  vi.advanceTimersToNextFrame()
  expect(pressed).toHaveBeenCalledOnce()
})
