/**
 * A DSH page's own second screen on the phone. DSH's Tasks page, once narrower than its breakpoint, hides its list while a task is open and shows the task
 * alone, with a close button in the task's bar. On the phone the frame then treats the task as a screen pushed over the
 * page: its back button (and the swipe from the left edge) returns to the list, the task pushes in from the right and
 * goes back out to the right, and the list drifts under it as the chat list does under a chat.
 *
 * Found by the page's markup, never its code: a page (a DSH panel's root), its list and its second screen, and the
 * second screen's close button, which is what going back presses. The frame marks what it found
 * (`data-vesta-sub-screen`, `data-vesta-sub-list`, `data-vesta-sub-close`) for Frame.module.css, which draws the motion.
 * If the markup is not found, or the list still shows beside the screen (a wider window), nothing changes: back goes to
 * the chat list as before.
 *
 * DSH's Plugins page swaps its list out for a plugin's page (and for the More list, and Discover's entry page) instead of
 * hiding it, at every width. Its entries name no list: the screen is alone whenever it shows, nothing slides (there is
 * no list to show under it), and going back presses the page's own back button at once.
 */

/** Where one DSH page keeps its list, its second screen and the screen's close button. */
export interface SubScreenSpec {
  /** The page's root. */
  page: string
  /** Its list (hidden by DSH while the second screen shows); none when DSH takes the list away instead. */
  list?: string
  /** The second screen. */
  screen: string
  /** The second screen's close button. */
  close: string
  /** The page's title, which the back button names. */
  title: string
}

/** DSH's Plugins page (ui-plugin-manager, with ui-plugin-market's Discover tab). */
const PLUGINS = 'section[data-plugin-panel]'

/**
 * The pages that have one. DSH's Tasks page (ui-schedule): the task <aside> beside or over the list. DSH's Plugins page:
 * a plugin's page, a component's page, Discover's entry page (each with its "‹ Plugins" or "‹ Discover" button) and the
 * More list (with its back button).
 */
export const SUB_SCREENS: readonly SubScreenSpec[] = [{
  page: 'section[data-testid="task-manager-page"]',
  list: ':scope > [class*="_listPane"]',
  screen: ':scope > aside',
  // The close button is the bar's only direct button child (pause and ⋯ sit in wrappers).
  close: ':scope > :first-child > :last-child > button',
  title: 'h1',
}, {
  page: PLUGINS,
  screen: '[data-plugin-body] > :is([data-plugin-detail], [data-plugin-item-detail], [data-plugin-row-detail])',
  close: 'button[class*="_crumb"]',
  title: '[data-plugin-body] > * > [class*="_detailTop"] > button[class*="_crumb"] > span',
}, {
  page: PLUGINS,
  screen: '[data-plugin-tab="discover"] > [data-market-detail]',
  close: ':scope > button[class*="_crumb"]',
  title: '[data-market-detail] > button[class*="_crumb"] > span',
}, {
  page: PLUGINS,
  screen: ':scope > [class*="_moreHead"]',
  close: 'button[class*="_moreBack"]',
  // The More list's back button has no words; the frame's button then takes its label ("Back to plugins").
  title: 'button[class*="_moreBack"] > span',
}]

/** A second screen on show. */
export interface SubScreen {
  page: HTMLElement
  /** The list under the screen, or null when DSH takes it away (nothing then slides). */
  list: HTMLElement | null
  screen: HTMLElement
  close: HTMLButtonElement
  /** The page's title, for the back button. */
  title: string | null
}

/**
 * Find a second screen in front of its page's list.
 * @param root - where to look (the frame's centre).
 * @param specs - the pages to look for.
 * @returns the screen, or null when none shows alone.
 */
export function findSubScreen(root: ParentNode, specs: readonly SubScreenSpec[] = SUB_SCREENS): SubScreen | null {
  for (const spec of specs) {
    const page = root.querySelector<HTMLElement>(spec.page)
    if (page === null) continue
    const list = spec.list === undefined ? null : page.querySelector<HTMLElement>(spec.list)
    const screen = page.querySelector<HTMLElement>(spec.screen)
    const close = screen?.querySelector<HTMLButtonElement>(spec.close) ?? null
    if ((spec.list !== undefined && list === null) || screen === null || close === null) continue
    // Alone: DSH has hidden the list (its own narrow layout), or has no list beside the screen at all.
    const view = page.ownerDocument.defaultView
    if (list !== null && view !== null && view.getComputedStyle(list).display !== 'none') continue
    const title = page.querySelector(spec.title)?.textContent?.trim() ?? ''
    return { page, list, screen, close, title: title === '' ? null : title }
  }
  return null
}

/**
 * Mark a second screen for the frame's stylesheet, and unmark the last one.
 * @param next - the screen on show, or null.
 * @param previous - the one marked before.
 */
export function markSubScreen(next: SubScreen | null, previous: SubScreen | null): void {
  if (previous !== null && previous.screen !== next?.screen) {
    previous.screen.removeAttribute('data-vesta-sub-screen')
    previous.close.removeAttribute('data-vesta-sub-close')
  }
  if (previous?.list != null && previous.list !== next?.list) previous.list.removeAttribute('data-vesta-sub-list')
  if (next === null) return
  next.screen.setAttribute('data-vesta-sub-screen', '')
  next.list?.setAttribute('data-vesta-sub-list', '')
  next.close.setAttribute('data-vesta-sub-close', '')
}

/**
 * Whether going back would close the screen now: DSH holds its close button (disabled, or aria-disabled while a
 * request runs) when it would not.
 * @param sub - the screen.
 * @returns whether the close button answers.
 */
export function canClose(sub: SubScreen): boolean {
  return sub.close.isConnected && !sub.close.disabled && sub.close.getAttribute('aria-disabled') !== 'true'
}

/** The marks the frame's motion puts on the centre; while one is there the list shows for the motion, so no check. */
export const MOTION_MARKS = ['data-vesta-swiping', 'data-vesta-settling', 'data-vesta-sub-phase'] as const

/** A running watch. */
export interface SubScreenWatch {
  /** Look again now (the window changed size). */
  check: () => void
  /** Stop watching and unmark. */
  stop: () => void
}

/**
 * Watch a region for a second screen coming and going.
 * @param root - the frame's centre.
 * @param onChange - called with the screen on show (or null) whenever that changes.
 * @returns the watch.
 */
export function watchSubScreen(root: HTMLElement, onChange: (sub: SubScreen | null, pushed: boolean) => void, specs: readonly SubScreenSpec[] = SUB_SCREENS): SubScreenWatch {
  let current: SubScreen | null = null
  // The page on show at the last look: a screen that opens over it is pushed; one already open when it arrives is not.
  let page: Element | null = null
  const check = (): void => {
    if (MOTION_MARKS.some(name => root.hasAttribute(name))) return
    const next = findSubScreen(root, specs)
    const shown = next?.page ?? specs.map(spec => root.querySelector(spec.page)).find(found => found !== null) ?? null
    // Only a screen with its list under it slides in.
    const pushed = next !== null && next.list !== null && current === null && next.page === page
    page = shown
    if (next?.screen === current?.screen && next?.title === current?.title) return
    markSubScreen(next, current)
    current = next
    onChange(next, pushed)
  }
  const observer = new MutationObserver(check)
  // The page's own changes, and the end of the frame's motion (a mark taken off the centre).
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: [...MOTION_MARKS] })
  check()
  return {
    check,
    stop: () => {
      observer.disconnect()
      markSubScreen(null, current)
      if (current !== null) onChange(null, false)
      current = null
    },
  }
}

/** Longest a push or a pop waits for its transition before it finishes anyway (the push time is 320 ms). */
export const SUB_MOTION_MS = 400

/**
 * Whether the user asked for less motion.
 * @param view - the window.
 * @returns true under prefers-reduced-motion.
 */
function reducedMotion(view: Window | null): boolean {
  return view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * Push a screen in: the centre carries `data-vesta-sub-phase="enter"` for the push (the stylesheet animates it).
 * @param root - the frame's centre.
 */
export function pushSubScreen(root: HTMLElement): void {
  if (reducedMotion(root.ownerDocument.defaultView)) return
  root.setAttribute('data-vesta-sub-phase', 'enter')
  setTimeout(() => { if (root.getAttribute('data-vesta-sub-phase') === 'enter') root.removeAttribute('data-vesta-sub-phase') }, SUB_MOTION_MS)
}

/**
 * Go back from a screen to its list: the screen slides out to the right (`data-vesta-sub-phase="leave"`), then its close
 * button is pressed. A held close button (DSH is finishing a request) is left alone, and the screen stays.
 * @param root - the frame's centre.
 * @param sub - the screen.
 * @returns whether it went back.
 */
export function popSubScreen(root: HTMLElement, sub: SubScreen): boolean {
  if (!canClose(sub)) return false
  if (sub.list === null || reducedMotion(root.ownerDocument.defaultView)) { sub.close.click(); return true }
  root.setAttribute('data-vesta-sub-phase', 'leave')
  let done = false
  const finish = (): void => {
    if (done) return
    done = true
    sub.screen.removeEventListener('transitionend', onEnd)
    sub.close.click()
    root.removeAttribute('data-vesta-sub-phase')
  }
  const onEnd = (event: TransitionEvent): void => { if (event.target === sub.screen && event.propertyName === 'transform') finish() }
  sub.screen.addEventListener('transitionend', onEnd)
  setTimeout(finish, SUB_MOTION_MS)
  return true
}
