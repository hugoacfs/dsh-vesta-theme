/**
 * The frame: the page around every DSH part, registered into DSH's `root` slot in
 * place of DSH's layout. It renders the six regions DSH's plugins fill (`sidebar`, `main`, `rightbar`, `shell.bottom`,
 * `shell.overlay`, `shell.leading`).
 * - Desktop: the sidebar, the chat (or the selected panel) and the right panel as three columns; DSH's top-left controls
 *   (`shell.leading`) show while the sidebar is closed.
 * - Phone: two screens, as an iOS navigation stack: the chat list (the sidebar, full width) and the chat pushed in over
 *   it from the right, with a back button and a swipe from the chat's left edge back to the list; the right panel is
 *   one more screen over the chat, with the same way back.
 * Each screen paints its own safe-area strips (status bar, home indicator) in its own colour, so they move with it; the
 * motion and the strips are all in Frame.module.css.
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Observable, PanelInfo, RenderProps, SelectorHook, SessionsState } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import { EdgeSwipe } from './EdgeSwipe.tsx'
import { PanelDivider, savedShare } from './PanelDivider.tsx'
import { CHAT_MIN, RIGHTBAR_MIN, layoutOf, SIDEBAR_WIDTH, type FrameState } from './state.ts'
import { closePanel, swipePanelAway } from './side-panel.ts'
import { popSubScreen, pushSubScreen, watchSubScreen, type SubScreen, type SubScreenWatch } from './sub-screen.ts'
import css from './Frame.module.css'

/** What the frame's registration injects. */
export interface FrameInjected {
  hooks: { frame: Observable<FrameState>; backTitle?: Observable<string | null> }
  /** The frame measured its width. */
  setWidth: (width: number) => void
  /** Phone: back to the chat list. */
  showList: () => void
  /** The product title the browser tab shows (with the chat's title before it). */
  productTitle: string
  /** Accessible name of the phone's back button. */
  backLabel: string
  /** Accessible name of the phone's back button when it names a folder. */
  backToLabel?: (name: string) => string
  /** Accessible name of the phone's back button while the right panel covers the chat. */
  panelBackLabel?: string
}

/** Props the frame receives. */
export interface FrameProps extends RenderProps, Omit<FrameInjected, 'hooks'> {
  useFrame: SelectorHook<FrameState>
  usePanelInfo: SelectorHook<PanelInfo>
  useSessions: SelectorHook<SessionsState>
  useBackTitle?: SelectorHook<string | null>
}

/**
 * The browser tab's title: the chat on screen, then the product.
 * @param props - session and panel selectors, and the product title.
 * @returns nothing rendered.
 */
function DocumentTitle({ useSessions, usePanelInfo, productTitle }: Pick<FrameProps, 'useSessions' | 'usePanelInfo' | 'productTitle'>): null {
  const onChat = usePanelInfo(info => info.activePanelId === null)
  const title = useSessions((state) => {
    if (!onChat) return undefined
    return Object.values(state.byId).find(session => (session.retainedBy.mainView ?? 0) > 0)?.title
  })
  useLayoutEffect(() => {
    document.title = title === undefined || title === '' ? productTitle : `${title} — ${productTitle}`
  }, [productTitle, title])
  useLayoutEffect(() => () => { document.title = productTitle }, [productTitle])
  return null
}

/**
 * Render the frame.
 * @param props - renderer, selectors and injected actions.
 * @returns the page frame.
 */
export function Frame({ renderSlot, useFrame, usePanelInfo, useSessions, useBackTitle, setWidth, showList, productTitle, backLabel, backToLabel, panelBackLabel }: FrameProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const backRef = useRef<HTMLButtonElement | null>(null)
  const state = useFrame(value => value)
  const [share, setShare] = useState(savedShare)
  const layout = layoutOf(state, share)
  const available = state.width - layout.sidebarWidth
  const canResize = layout.rightbarTrack && !state.rightbar.fullscreen && available > RIGHTBAR_MIN + CHAT_MIN
  // The folder the list is in, which the phone's back button names (iOS names the screen it returns to).
  const backTitle = useBackTitle?.(value => value) ?? null

  // The frame's own width (not the window's): the right panel and the phone stack follow it.
  useLayoutEffect(() => {
    const element = ref.current
    if (element === null) return
    let frame: number | null = null
    const measure = (): void => { setWidth(Math.round(element.getBoundingClientRect().width)) }
    measure()
    const observer = new ResizeObserver(() => { frame ??= requestAnimationFrame(() => { frame = null; measure() }) })
    observer.observe(element)
    return () => { observer.disconnect(); if (frame !== null) cancelAnimationFrame(frame) }
  }, [setWidth])

  const back = useCallback(() => { showList() }, [showList])
  const { phone } = layout
  const onChat = phone && !state.listOpen
  // The right panel on the phone is a screen over the chat: back and the edge swipe close it and leave the chat there.
  const rightbarRef = useRef<HTMLDivElement | null>(null)
  const onPanel = onChat && state.rightbar.shown
  const panelBack = useCallback(() => { if (rightbarRef.current === null || !closePanel(rightbarRef.current)) showList() }, [showList])
  const panelSwipe = useCallback(() => { if (rightbarRef.current === null || !swipePanelAway(rightbarRef.current)) showList() }, [showList])

  // A page's own second screen on the phone (DSH's Tasks page: a task over its list, frame/sub-screen.ts): back and the
  // edge swipe return to the page's list first, and the screen pushes in and out as a chat does.
  const centerRef = useRef<HTMLDivElement | null>(null)
  const watchRef = useRef<SubScreenWatch | null>(null)
  const [sub, setSub] = useState<SubScreen | null>(null)
  const watchSub = phone && state.panel !== null
  useLayoutEffect(() => {
    const center = centerRef.current
    if (!watchSub || center === null) { setSub(null); return }
    const watch = watchSubScreen(center, (next, pushed) => {
      if (pushed) pushSubScreen(center)
      setSub(next)
    })
    watchRef.current = watch
    return () => { watch.stop(); watchRef.current = null }
  }, [watchSub])
  useLayoutEffect(() => { watchRef.current?.check() }, [state.width])
  const subBack = useCallback(() => {
    const center = centerRef.current
    if (center !== null && sub !== null) popSubScreen(center, sub)
  }, [sub])
  // Over the right panel the button is the bare chevron too: it returns to the chat, not to the folder.
  // Over a page's screen the button stays the bare chevron (a page title such as "Automation tasks" would be cut
  // short in the corner) and names the page for screen readers.
  const named = sub === null && !onPanel ? backTitle : null
  const backName = sub === null ? backTitle : sub.title
  // A page's screen with no title to name (DSH's More list of plugins) says what the page's own back button says.
  const subLabel = onPanel ? panelBackLabel : sub !== null && sub.title === null ? sub.close.getAttribute('aria-label') : null
  // A named back button is wider than the icon: the chat header's title starts after it (DSH's frame clearance).
  useLayoutEffect(() => {
    const frame = ref.current
    const button = backRef.current
    if (frame === null) return
    if (!onChat || named === null || button === null) { frame.style.removeProperty('--dsh-frame-leading-clearance'); return }
    frame.style.setProperty('--dsh-frame-leading-clearance', `${Math.ceil(button.getBoundingClientRect().right - frame.getBoundingClientRect().left) + 6}px`)
  }, [onChat, named, state.width])
  // React 18 forwards inert as a string, while React 19 treats an empty string as false.
  // The attribute name is a valid HTML boolean value and truthy in both renderers.
  const sidebarHidden = phone ? !state.listOpen : !state.sidebarOpen
  const chatHidden = phone && state.listOpen
  const style = {
    '--vesta-sidebar-width': `${layout.sidebarWidth}px`,
    // The moving sidebar keeps its full width as the grid switches columns.
    '--vesta-sidebar-full-width': `${SIDEBAR_WIDTH}px`,
    '--vesta-rightbar-width': `${layout.rightbarTrack ? layout.rightbarWidth : 0}px`,
  } as CSSProperties

  return (
    <div
      ref={ref}
      className={css.frame}
      style={style}
      data-vesta-shell=""
      data-vesta-panel-resize=""
      data-vesta-phone={phone || undefined}
      data-list-open={(phone && state.listOpen) || undefined}
      data-sidebar-open={(!phone && state.sidebarOpen) || undefined}
      data-rightbar-shown={state.rightbar.shown || undefined}
      data-rightbar-fullscreen={state.rightbar.fullscreen || undefined}
    >
      <DocumentTitle useSessions={useSessions} usePanelInfo={usePanelInfo} productTitle={productTitle} />
      <div className={css.sidebar} {...{ inert: sidebarHidden ? 'inert' : undefined }}>
        <div className={css.sidebarInner}>
          {renderSlot('sidebar', { collapsed: sidebarHidden, width: layout.sidebarWidth, drawer: phone })}
        </div>
      </div>
      <div ref={centerRef} className={css.center} data-vesta-sub={sub === null ? undefined : ''} {...{ inert: chatHidden || onPanel ? 'inert' : undefined }}>
        <div className={css.main} data-global-panel={state.panel !== null || undefined}>
          {renderSlot('main', {}, { entryKey: state.panel ?? 'conversation' })}
        </div>
      </div>
      <div ref={rightbarRef} className={css.rightbar} {...{ inert: chatHidden ? 'inert' : undefined }}>
        {canResize && <PanelDivider width={layout.rightbarWidth} available={available} max={available - CHAT_MIN} change={setShare} />}
        {renderSlot('rightbar', { width: layout.rightbarWidth, viewportWidth: state.width, canShow: layout.rightbarFits })}
      </div>
      <div className={css.bottom} {...{ inert: chatHidden ? 'inert' : undefined }}>{renderSlot('shell.bottom', {})}</div>
      <div className={css.overlay}>{renderSlot('shell.overlay', {})}</div>
      {/* data-window-drag-controls: in DSH's macOS app the chat header's window-drag row lies under these controls; the
          mark makes each control carve itself out (DSH's base.css), as on DSH's own leading seat, so a click is a click. */}
      {!phone && !state.sidebarOpen && <div className={css.leading} data-shell-leading="" data-window-drag-controls="">{renderSlot('shell.leading', {})}</div>}
      {onChat && (
        <>
          <button ref={backRef} type="button" className={css.back} data-vesta-back="" data-named={named === null ? undefined : ''}
            aria-label={subLabel ?? (backName === null || backToLabel === undefined ? backLabel : backToLabel(backName))} onClick={onPanel ? panelBack : sub === null ? back : subBack}>
            <Icon name="caret-left" weight="bold" />
            {named === null ? null : <span className={css.backTitle}>{named}</span>}
          </button>
          {onPanel ? <EdgeSwipe key="panel" target={rightbarRef} onBack={panelSwipe} /> : sub === null ? <EdgeSwipe target={ref} onBack={back} /> : <EdgeSwipe target={centerRef} onBack={subBack} />}
        </>
      )}
    </div>
  )
}
