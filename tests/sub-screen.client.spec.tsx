// @vitest-environment jsdom
/**
 * A DSH page's own second screen on the phone: the
 * frame finds DSH's task shown alone over its hidden list, marks it for the motion, and its back button and edge swipe
 * return to the list by pressing DSH's own close (after the screen has slid out), never past a held close button.
 * The markup mirrors ui-schedule's TaskManagerPage.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { Frame, type FrameProps } from '../src/client/frame/Frame.tsx'
import type { FrameState } from '../src/client/frame/state.ts'
import { canClose, findSubScreen, popSubScreen, SUB_MOTION_MS, watchSubScreen } from '../src/client/frame/sub-screen.ts'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src/client/frame/Frame.module.css'), 'utf8')
const rule = (selector: string) => {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return css.slice(start, css.indexOf('}', start))
}

/** DSH's Tasks page: the list pane, and with `open` the task beside it (its bar: tabs, then pause, ⋯ and close). */
const page = (open: boolean, closeAttrs = '') => `<section data-testid="task-manager-page" aria-label="Automation tasks" id="page">
  <div class="x_listPane" id="list"><h1>Automation tasks</h1><ul><li><button id="row">Morning briefing</button></li></ul></div>
  ${open ? `<aside class="x_detail" aria-label="Task details" id="screen"><div class="x_detailTabsBar"><div role="tablist"></div><div class="x_detailActions"><span><button aria-label="Pause" id="pause"></button></span><span><button aria-label="Automation task actions" id="more"></button></span><button aria-label="Close details" id="close"${closeAttrs}></button></div></div></aside>` : ''}
</section>`

/** DSH's own narrow layout: the list hidden while a task shows. */
const hideList = () => {
  const style = document.createElement('style')
  style.textContent = 'section:has(> aside) > .x_listPane { display: none; }'
  document.head.append(style)
  return style
}

afterEach(() => { cleanup(); document.body.replaceChildren(); document.head.replaceChildren(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('finding the second screen', () => {
  it('finds the task shown alone over its hidden list, with its close button and the page title', () => {
    hideList()
    document.body.innerHTML = page(true)
    const sub = findSubScreen(document)
    expect(sub?.screen.id).toBe('screen')
    expect(sub?.list?.id).toBe('list')
    expect(sub?.close.id).toBe('close')
    expect(sub?.title).toBe('Automation tasks')
  })

  it('finds nothing while the list shows beside the task (a wide window) or no task is open', () => {
    document.body.innerHTML = page(true)
    expect(findSubScreen(document)).toBeNull()
    hideList()
    document.body.innerHTML = page(false)
    expect(findSubScreen(document)).toBeNull()
  })

  it('treats a disabled or aria-disabled close button as held', () => {
    hideList()
    for (const [attrs, answers] of [['', true], [' disabled', false], [' aria-disabled="true"', false]] as const) {
      document.body.innerHTML = page(true, attrs)
      expect(canClose(findSubScreen(document)!)).toBe(answers)
    }
  })
})

describe('watching and going back', () => {
  it('marks the screen, its list and its close button, says when a task was pushed over the list, and unmarks on close', async () => {
    hideList()
    document.body.innerHTML = '<div id="center"></div>'
    const center = document.getElementById('center')!
    center.innerHTML = page(false)
    const seen: [string | null, boolean][] = []
    const watch = watchSubScreen(center, (sub, pushed) => { seen.push([sub?.screen.id ?? null, pushed]) })
    // React adds the task to the page already on show.
    const open = document.createElement('div')
    open.innerHTML = page(true)
    document.getElementById('page')!.append(open.querySelector('aside')!)
    await Promise.resolve()
    expect(seen.at(-1)).toEqual(['screen', true])
    expect(document.getElementById('screen')!.hasAttribute('data-vesta-sub-screen')).toBe(true)
    expect(document.getElementById('list')!.hasAttribute('data-vesta-sub-list')).toBe(true)
    expect(document.getElementById('close')!.hasAttribute('data-vesta-sub-close')).toBe(true)
    center.querySelector('aside')!.remove()
    await Promise.resolve()
    expect(seen.at(-1)).toEqual([null, false])
    expect(document.getElementById('list')!.hasAttribute('data-vesta-sub-list')).toBe(false)
    watch.stop()
  })

  it('does not push a task already open when the page arrives', async () => {
    hideList()
    document.body.innerHTML = '<div id="center"></div>'
    const center = document.getElementById('center')!
    const seen: boolean[] = []
    const watch = watchSubScreen(center, (_sub, pushed) => { seen.push(pushed) })
    center.innerHTML = page(true)
    await Promise.resolve()
    expect(seen).toEqual([false])
    watch.stop()
  })

  it('slides the screen out first, then presses DSH\'s close; a held close is left alone', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    hideList()
    document.body.innerHTML = `<div id="center">${page(true)}</div>`
    const center = document.getElementById('center')!
    const close = vi.fn()
    document.getElementById('close')!.addEventListener('click', close)
    expect(popSubScreen(center, findSubScreen(center)!)).toBe(true)
    expect(center.getAttribute('data-vesta-sub-phase')).toBe('leave')
    expect(close).not.toHaveBeenCalled()
    vi.advanceTimersByTime(SUB_MOTION_MS)
    expect(close).toHaveBeenCalledTimes(1)
    expect(center.hasAttribute('data-vesta-sub-phase')).toBe(false)

    document.getElementById('close')!.setAttribute('aria-disabled', 'true')
    expect(popSubScreen(center, findSubScreen(center)!)).toBe(false)
    expect(center.hasAttribute('data-vesta-sub-phase')).toBe(false)
  })

  it('closes at once under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    hideList()
    document.body.innerHTML = `<div id="center">${page(true)}</div>`
    const center = document.getElementById('center')!
    const close = vi.fn()
    document.getElementById('close')!.addEventListener('click', close)
    popSubScreen(center, findSubScreen(center)!)
    expect(close).toHaveBeenCalledTimes(1)
    expect(center.hasAttribute('data-vesta-sub-phase')).toBe(false)
  })
})

describe('the frame on the phone', () => {
  function frame(showList = vi.fn()) {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const state: FrameState = { width: 390, listOpen: false, sidebarOpen: false, rightbar: { shown: false, track: false, fullscreen: false }, panel: 'schedules' }
    const props = {
      renderSlot: (name: string) => name === 'main' ? <div dangerouslySetInnerHTML={{ __html: page(true) }} /> : null,
      useFrame: (select: (value: FrameState) => unknown) => select(state),
      usePanelInfo: (select: (value: { activePanelId: string }) => unknown) => select({ activePanelId: 'schedules' }),
      useSessions: (select: (value: { byId: object }) => unknown) => select({ byId: {} }),
      setWidth: () => {}, showList, productTitle: 'Vesta', backLabel: 'Back to chats', backToLabel: (name: string) => `Back to ${name}`,
    } as unknown as FrameProps
    return render(<Frame {...props} />)
  }

  it('sends the back button to the page\'s list while a task shows alone, then to the chats again', async () => {
    hideList()
    const showList = vi.fn()
    const view = frame(showList)
    await act(async () => { await Promise.resolve() })
    const back = view.container.querySelector<HTMLButtonElement>('[data-vesta-back]')!
    expect(back.getAttribute('aria-label')).toBe('Back to Automation tasks')
    // The bare chevron: a page title would be cut short in the corner.
    expect(back.hasAttribute('data-named')).toBe(false)
    expect(view.container.querySelector('[data-vesta-sub]')).not.toBeNull()
    const close = vi.fn(() => { view.container.querySelector('aside')!.remove() })
    view.container.querySelector('#close')!.addEventListener('click', close)
    fireEvent.click(back)
    expect(close).toHaveBeenCalledTimes(1)
    expect(showList).not.toHaveBeenCalled()
    await act(async () => { await Promise.resolve() })
    expect(back.getAttribute('aria-label')).toBe('Back to chats')
    fireEvent.click(back)
    expect(showList).toHaveBeenCalledTimes(1)
  })
})

describe('the motion', () => {
  it('moves the screen by --vesta-sp on the push time and spring, the list drifting 30% and dimmed under it', () => {
    expect(rule('.center[data-vesta-sub] :global([data-vesta-sub-screen])')).toMatch(/transform: translateX\(calc\(var\(--vesta-sp\) \* 100%\)\);[\s\S]*transition: transform var\(--vesta-push-time\) var\(--vesta-ease-spring\);/)
    const list = rule(".center[data-vesta-sub]:is([data-vesta-swiping], [data-vesta-settling], [data-vesta-sub-phase]) :global([data-vesta-sub-list])")
    expect(list).toMatch(/display: flex !important;/)
    expect(list).toMatch(/transform: translateX\(calc\(\(var\(--vesta-sp\) - 1\) \* 30%\)\);/)
    expect(rule(".center[data-vesta-sub][data-vesta-swiping]")).toMatch(/--vesta-sp: var\(--vesta-swipe, 0\);/)
    expect(rule(".center[data-vesta-sub][data-vesta-sub-phase='leave']")).toMatch(/--vesta-sp: 1;/)
    // DSH's own close gives way to the frame's back button.
    expect(rule('.center[data-vesta-sub] :global([data-vesta-sub-close])')).toMatch(/display: none;/)
  })
})

/** DSH's Plugins page (ui-plugin-manager): the list, or in its place a plugin's page with its "‹ Plugins" button. */
const plugins = (view: 'list' | 'detail' | 'entry' | 'more') => `<section class="A_page" data-plugin-panel="true" id="plugins">
  ${view === 'more' ? '<header class="A_moreHead" id="more-head"><button class="A_moreBack" aria-label="Back to plugins" id="more-back"></button><h1>Experimental plugins</h1></header>' : ''}
  <div class="A_pageBody" data-plugin-body="true">
    ${view === 'list' || view === 'more' ? '<div class="A_installedPanel"><ul class="A_cards"><li data-plugin-item="shell"><button class="A_cardOpen">Shell</button></li></ul></div>' : ''}
    ${view === 'detail' ? '<div class="A_detail" data-plugin-detail="@deepseek-ai/dsh-shell" id="detail"><div class="A_detailTop"><button class="A_crumb" aria-label="Back to plugins" id="crumb"><svg></svg><span>Plugins</span></button></div><h3>Shell</h3></div>' : ''}
    ${view === 'entry' ? '<div class="A_tabPanel"><div data-plugin-tab="discover"><div class="B_detail" data-market-detail="dsh-plan-note" id="entry"><button class="B_crumb" id="entry-crumb"><svg></svg><span>Discover</span></button><h3>dsh-plan-note</h3></div></div></div>' : ''}
  </div>
</section>`

describe('the Plugins page: DSH swaps its list out for the page it opens', () => {
  it('finds a plugin\'s page, Discover\'s entry page and the More list, each with its own back button and no list', () => {
    document.body.innerHTML = plugins('detail')
    let sub = findSubScreen(document)
    expect(sub?.screen.id).toBe('detail')
    expect(sub?.close.id).toBe('crumb')
    expect(sub?.list).toBeNull()
    expect(sub?.title).toBe('Plugins')
    document.body.innerHTML = plugins('entry')
    sub = findSubScreen(document)
    expect([sub?.screen.id, sub?.close.id, sub?.title]).toEqual(['entry', 'entry-crumb', 'Discover'])
    document.body.innerHTML = plugins('more')
    sub = findSubScreen(document)
    expect([sub?.screen.id, sub?.close.id, sub?.title]).toEqual(['more-head', 'more-back', null])
    document.body.innerHTML = plugins('list')
    expect(findSubScreen(document)).toBeNull()
  })

  it('does not slide (no list under it) and goes back by pressing the page\'s own button at once', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    document.body.innerHTML = `<div id="center">${plugins('list')}</div>`
    const center = document.getElementById('center')!
    const seen: [string | null, boolean][] = []
    const watch = watchSubScreen(center, (sub, pushed) => { seen.push([sub?.screen.id ?? null, pushed]) })
    document.getElementById('plugins')!.outerHTML = plugins('detail')
    await Promise.resolve()
    expect(seen.at(-1)).toEqual(['detail', false])
    expect(document.getElementById('crumb')!.hasAttribute('data-vesta-sub-close')).toBe(true)
    const crumb = vi.fn()
    document.getElementById('crumb')!.addEventListener('click', crumb)
    expect(popSubScreen(center, findSubScreen(center)!)).toBe(true)
    expect(crumb).toHaveBeenCalledTimes(1)
    expect(center.hasAttribute('data-vesta-sub-phase')).toBe(false)
    watch.stop()
  })
})

describe('the frame on the Plugins page', () => {
  function frame(view: 'detail' | 'more', showList = vi.fn()) {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const state: FrameState = { width: 390, listOpen: false, sidebarOpen: false, rightbar: { shown: false, track: false, fullscreen: false }, panel: 'plugins' }
    const props = {
      renderSlot: (name: string) => name === 'main' ? <div dangerouslySetInnerHTML={{ __html: plugins(view) }} /> : null,
      useFrame: (select: (value: FrameState) => unknown) => select(state),
      usePanelInfo: (select: (value: { activePanelId: string }) => unknown) => select({ activePanelId: 'plugins' }),
      useSessions: (select: (value: { byId: object }) => unknown) => select({ byId: {} }),
      setWidth: () => {}, showList, productTitle: 'Vesta', backLabel: 'Back to chats', backToLabel: (name: string) => `Back to ${name}`,
    } as unknown as FrameProps
    return render(<Frame {...props} />)
  }

  it('sends the back button to the Plugins list from a plugin\'s page, at once, pressing DSH\'s "‹ Plugins"', async () => {
    const showList = vi.fn()
    const view = frame('detail', showList)
    await act(async () => { await Promise.resolve() })
    const back = view.container.querySelector<HTMLButtonElement>('[data-vesta-back]')!
    expect(back.getAttribute('aria-label')).toBe('Back to Plugins')
    const crumb = vi.fn()
    view.container.querySelector('#crumb')!.addEventListener('click', crumb)
    fireEvent.click(back)
    expect(crumb).toHaveBeenCalledTimes(1)
    expect(showList).not.toHaveBeenCalled()
  })

  it('names the More list\'s way back with DSH\'s own label', async () => {
    const view = frame('more')
    await act(async () => { await Promise.resolve() })
    expect(view.container.querySelector('[data-vesta-back]')!.getAttribute('aria-label')).toBe('Back to plugins')
  })
})
