/**
 * The frame: the page around every DSH part, registered into DSH's `root` slot in
 * place of DSH's layout. It renders the six regions DSH's plugins fill (`sidebar`, `main`, `rightbar`, `shell.bottom`,
 * `shell.overlay`, `shell.leading`).
 * - Desktop: the sidebar, the chat (or the selected panel) and the right panel as three columns; DSH's top-left controls
 *   (`shell.leading`) show while the sidebar is closed.
 * - Phone: two screens, as an iOS navigation stack: the chat list (the sidebar, full width) and the chat pushed in over
 *   it from the right, with a back button and a swipe from the chat's left edge back to the list.
 */
import { useCallback, useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { Observable, PanelInfo, RenderProps, SelectorHook, SessionsState } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import { EdgeSwipe } from './EdgeSwipe.tsx'
import { layoutOf, type FrameState } from './state.ts'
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
export function Frame({ renderSlot, useFrame, usePanelInfo, useSessions, useBackTitle, setWidth, showList, productTitle, backLabel, backToLabel }: FrameProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const backRef = useRef<HTMLButtonElement | null>(null)
  const state = useFrame(value => value)
  const layout = layoutOf(state)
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
  // A named back button is wider than the icon: the chat header's title starts after it (DSH's frame clearance).
  useLayoutEffect(() => {
    const frame = ref.current
    const button = backRef.current
    if (frame === null) return
    if (!onChat || backTitle === null || button === null) { frame.style.removeProperty('--dsh-frame-leading-clearance'); return }
    frame.style.setProperty('--dsh-frame-leading-clearance', `${Math.ceil(button.getBoundingClientRect().right - frame.getBoundingClientRect().left) + 6}px`)
  }, [onChat, backTitle, state.width])
  const sidebarHidden = phone ? !state.listOpen : !state.sidebarOpen
  const chatHidden = phone && state.listOpen
  const style = {
    '--vesta-sidebar-width': `${layout.sidebarWidth}px`,
    '--vesta-rightbar-width': `${layout.rightbarTrack ? layout.rightbarWidth : 0}px`,
  } as CSSProperties

  return (
    <div
      ref={ref}
      className={css.frame}
      style={style}
      data-vesta-shell=""
      data-vesta-phone={phone || undefined}
      data-list-open={(phone && state.listOpen) || undefined}
      data-sidebar-open={(!phone && state.sidebarOpen) || undefined}
      data-rightbar-shown={state.rightbar.shown || undefined}
      data-rightbar-fullscreen={state.rightbar.fullscreen || undefined}
    >
      <DocumentTitle useSessions={useSessions} usePanelInfo={usePanelInfo} productTitle={productTitle} />
      <div className={css.sidebar} {...{ inert: sidebarHidden ? '' : undefined }}>
        {renderSlot('sidebar', { collapsed: sidebarHidden, width: layout.sidebarWidth, drawer: phone })}
      </div>
      <div className={css.center} {...{ inert: chatHidden ? '' : undefined }}>
        <div className={css.main} data-global-panel={state.panel !== null || undefined}>
          {renderSlot('main', {}, { entryKey: state.panel ?? 'conversation' })}
        </div>
      </div>
      <div className={css.rightbar} {...{ inert: chatHidden ? '' : undefined }}>
        {renderSlot('rightbar', { width: layout.rightbarWidth, viewportWidth: state.width, canShow: layout.rightbarFits })}
      </div>
      <div className={css.bottom} {...{ inert: chatHidden ? '' : undefined }}>{renderSlot('shell.bottom', {})}</div>
      <div className={css.overlay}>{renderSlot('shell.overlay', {})}</div>
      {/* data-window-drag-controls: in DSH's macOS app the chat header's window-drag row lies under these controls; the
          mark makes each control carve itself out (DSH's base.css), as on DSH's own leading seat, so a click is a click. */}
      {!phone && !state.sidebarOpen && <div className={css.leading} data-shell-leading="" data-window-drag-controls="">{renderSlot('shell.leading', {})}</div>}
      {onChat && (
        <>
          <button ref={backRef} type="button" className={css.back} data-vesta-back="" data-named={backTitle === null ? undefined : ''}
            aria-label={backTitle === null || backToLabel === undefined ? backLabel : backToLabel(backTitle)} onClick={back}>
            <Icon name="caret-left" weight="bold" />
            {backTitle === null ? null : <span className={css.backTitle}>{backTitle}</span>}
          </button>
          <EdgeSwipe target={ref} onBack={back} />
        </>
      )}
    </div>
  )
}
