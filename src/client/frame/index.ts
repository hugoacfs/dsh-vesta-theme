/**
 * The frame part: stands in for DSH's page layout (`ui-layout`, switched off by the bundle's patch). It provides the
 * same contract DSH's plugins rely on, with its own implementation:
 * - the `layout` service (`selectPanel`, `beginNavigation`, `toggleSidebar`, `openRightbar`, `closeRightbar`, `panelInfo`);
 * - the `usePanelInfo` standard prop;
 * - the `root` registration declaring the six regions;
 * - putting the active theme on the page (the theme presenter), which DSH's layout otherwise does, with the status bar
 *   coloured like the screen in front;
 * - running the page edge to edge (`viewport-fit=cover`), so each screen paints its own safe areas;
 * - the phone's screens in the browser's history (system back goes from the right panel to its
 *   chat and from a chat to the list), and the keyboard commands
 *   Search chats (⌘K) and New chat (⌘⇧O).
 */
import type { Context } from '@deepseek-ai/cordis'
import type { LayoutService } from '../dsh.ts'
import { Frame, type FrameInjected } from './Frame.tsx'
import { ThemePresenter, presentTheme } from './presenter.ts'
import { coverViewport } from '../theme/viewport.ts'
import { FrameController, PHONE_MAX, statusSurface, type StatusSurface } from './state.ts'
import { trackHistory } from './history.ts'
import { closePanel, openPanel } from './side-panel.ts'
import { installShortcuts, isMac } from './shortcuts.ts'
import type { FrameLink } from './link.ts'
import { en } from './locales.ts'

/** The regions the frame declares, as DSH's layout does (DSH 0.2.2-rc.5). */
export const FRAME_REGIONS = {
  'sidebar': { kind: 'single', scope: 'root' },
  'main': { kind: 'keyed', scope: 'root' },
  'rightbar': { kind: 'single', scope: 'root' },
  'shell.bottom': { kind: 'single', scope: 'root' },
  'shell.overlay': { kind: 'list', scope: 'root' },
  'shell.leading': { kind: 'single', scope: 'root' },
} as const

/** DSH's Settings window (the same handle styles/settings.css keys on). */
export const SETTINGS_WINDOW = '[data-shortcut-modal="settings"]'

/** Frame options from the theme's settings. */
export interface FrameOptions {
  /** The product title in the browser tab. */
  productTitle: () => string
  /** The link to the chat list (the folder the back button names; the sidebar's state). */
  link?: FrameLink | undefined
}

/**
 * Install the frame.
 * @param ctx - the theme's context.
 * @param options - frame options.
 */
export function applyFrame(ctx: Context, options: FrameOptions): void {
  ctx.effect(() => ctx.locale.register('vesta-frame', { en, zh: en }), 'vesta-theme: frame copy')
  const t = ctx.locale.bind('vesta-frame')
  // The status bar follows the frame's front screen; the presenter (below) paints it once it exists.
  let surface: StatusSurface = 'canvas'
  let presenter: ThemePresenter | null = null

  ctx.effect(() => {
    const controller = new FrameController(typeof window === 'undefined' ? 1024 : window.innerWidth)
    // DSH's Settings window is a child of a layer DSH adds to body; on the phone it covers the screen in its own colour.
    const body = typeof document === 'undefined' ? undefined : document.body
    const settingsOpen = (): boolean => body?.querySelector(`:scope > * > ${SETTINGS_WINDOW}`) != null
    const paintSurface = (): void => {
      surface = statusSurface(controller.frame.getSnapshot(), settingsOpen())
      presenter?.setSurface(surface)
    }
    surface = statusSurface(controller.frame.getSnapshot(), settingsOpen())
    const offFrame = controller.frame.subscribe(paintSurface)
    const layers = body === undefined || typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(paintSurface)
    if (body !== undefined) layers?.observe(body, { childList: true })
    const offSurface = (): void => { offFrame(); layers?.disconnect() }
    if (options.link !== undefined) options.link.sidebarOpen = () => controller.frame.getSnapshot().sidebarOpen
    const mainKeys = (): string[] => ctx.slots.entries('main').flatMap(entry => entry.options.key === undefined ? [] : [entry.options.key])
    const layout: LayoutService = {
      panelInfo: controller.panelInfo,
      selectPanel(panelId) {
        if (panelId !== null && !mainKeys().includes(panelId)) throw new Error(`layout.selectPanel: main panel "${panelId}" is not registered`)
        controller.beginNavigation()
        controller.selectPanel(panelId)
      },
      beginNavigation: () => controller.beginNavigation(),
      toggleSidebar: () => { controller.toggleSidebar() },
      openRightbar: (track, fullscreen) => { controller.openRightbar(track, fullscreen) },
      closeRightbar: () => { controller.closeRightbar() },
    }
    const disposeHooks = ctx.slots.provideRoot({ hooks: { panelInfo: controller.panelInfo } })
    const disposeService = ctx.reflect.provide('layout', layout)
    const disposeRoot = ctx.slots.register({
      name: 'root',
      locale: 'vesta-frame',
      children: FRAME_REGIONS,
      inject: (): FrameInjected => ({
        hooks: { frame: controller.frame, ...options.link === undefined ? {} : { backTitle: options.link.backTitle } },
        setWidth: (width) => { controller.setWidth(width) },
        showList: () => { controller.showList() },
        productTitle: options.productTitle(),
        backLabel: t('back'),
        backToLabel: (name: string) => t('backTo', { name }),
        panelBackLabel: t('backToChat'),
      }),
    }, Frame)
    const disposePanels = ctx.slots.subscribe('main', () => { controller.retainPanels(mainKeys()) })
    const browser = typeof window === 'undefined' ? undefined : window
    const offHistory = browser === undefined ? undefined : trackHistory(controller, browser, {
      open: () => { openPanel(browser.document) },
      close: () => { closePanel(browser.document) },
    })
    const offShortcuts = browser === undefined ? undefined : installShortcuts(browser, {
      search: () => {
        // The list comes forward first (a hidden list is inert and cannot take focus), then its field takes the caret.
        if (controller.frame.getSnapshot().width < PHONE_MAX) controller.showList()
        else controller.openSidebar()
        const focus = (): boolean => {
          const field = browser.document.querySelector<HTMLInputElement>('[data-vesta-chats] input[type="search"]')
          if (field === null || field.closest('[inert]') !== null) return false
          field.focus()
          field.select()
          return true
        }
        if (!focus()) browser.requestAnimationFrame(() => { focus() })
        return browser.document.querySelector('[data-vesta-chats] input[type="search"]') !== null
      },
      newChat: () => {
        const start = options.link?.newChat
        if (start === undefined) return false
        start()
        return true
      },
    }, isMac(browser.navigator))
    return () => {
      offShortcuts?.()
      offHistory?.()
      offSurface()
      disposePanels()
      disposeRoot()
      disposeHooks()
      void disposeService()
      controller.dispose()
    }
  }, 'vesta-theme: frame and layout service')

  if (typeof document !== 'undefined') {
    ctx.effect(() => {
      const current = new ThemePresenter()
      presenter = current
      current.setSurface(surface)
      // Only settled snapshots reach the page: DSH drops the Vesta palette on any settings change and the theme part
      // switches back a microtask later (see presentTheme).
      const off = presentTheme(ctx, current)
      return () => { off(); current.dispose(); if (presenter === current) presenter = null }
    }, 'vesta-theme: theme presenter')
    ctx.effect(() => coverViewport(document), 'vesta-theme: edge-to-edge viewport')
  }
}
