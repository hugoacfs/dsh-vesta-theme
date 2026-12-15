/**
 * The Vesta | This Mac switch, inside a desktop app that offers the theme its mode bridge (`window.vestaNative`, a
 * native wrapper holding two views: the server's harness and a local one). A row the
 * size of New chat and Search under the brand, one button in two parts, the server always on the left and This Mac on
 * the right; the side in use takes about three quarters with its icon and name, the other shows its icon alone, faded;
 * "Clicking anywhere in the button should make the swap". This Mac's icon (a laptop or a desktop, the `localIcon`
 * setting) sits in a blue square; the accent stays the theme's. The app's own menu and shortcuts switch too; the bridge
 * reports every switch, so the row always shows the mode in use. In a browser there is no bridge and nothing shows.
 */
import { useEffect, useMemo, useState } from 'react'
import type { Translate } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import type { VestaChatsKey } from './locales.ts'
import css from './ChatList.module.css'

/** The two views a native app can show. */
export type NativeMode = 'server' | 'local'

/** What a native app offers the page (`window.vestaNative`). */
export interface VestaNativeBridge {
  /** Switch view; resolves the mode then in use. */
  switchMode(mode: NativeMode): Promise<NativeMode>
  /** The mode in use. */
  mode(): Promise<NativeMode>
  /** Follow switches made anywhere (the app's menu, its shortcuts); may return an unsubscribe. */
  onMode(listener: (mode: NativeMode) => void): unknown
}

/**
 * The page's mode bridge, if a native app put one there.
 * @param scope - where to look (the window).
 * @returns the bridge, or undefined in a browser (or for a partial one).
 */
export function nativeBridge(scope: object = globalThis): VestaNativeBridge | undefined {
  const bridge = (scope as { vestaNative?: Partial<VestaNativeBridge> }).vestaNative
  if (bridge === undefined || bridge === null) return undefined
  return typeof bridge.switchMode === 'function' && typeof bridge.mode === 'function' && typeof bridge.onMode === 'function'
    ? bridge as VestaNativeBridge
    : undefined
}

/**
 * Which of a native app's pages this is (`window.vestaNative.page`): the server's view or This Mac's.
 * @param scope - where to look (the window).
 * @returns 'server' or 'local', or undefined in a browser or an app that does not say.
 */
export function nativePage(scope: object = globalThis): NativeMode | undefined {
  const page = (scope as { vestaNative?: { page?: unknown } | null }).vestaNative?.page
  return page === 'server' || page === 'local' ? page : undefined
}

/**
 * Read a reported mode.
 * @param value - what the app reported.
 * @returns the mode, or null for anything else.
 */
function asMode(value: unknown): NativeMode | null {
  return value === 'server' || value === 'local' ? value : null
}

/**
 * The mode in use, followed through the bridge; null until the app has said (and always in a browser).
 * @param bridge - the app's bridge, if any.
 * @returns the mode and a switch that shows the settled mode (or the one still in use after a failure).
 */
export function useNativeMode(bridge: VestaNativeBridge | undefined): [NativeMode | null, (next: NativeMode) => void] {
  const [mode, setMode] = useState<NativeMode | null>(null)
  useEffect(() => {
    if (bridge === undefined) return undefined
    let alive = true
    const show = (value: unknown): void => { const next = asMode(value); if (alive && next !== null) setMode(next) }
    void bridge.mode().then(show, () => { /* the app did not answer: the badge waits for its next report */ })
    const off = bridge.onMode(show)
    return () => { alive = false; if (typeof off === 'function') (off as () => void)() }
  }, [bridge])
  const choose = (next: NativeMode): void => {
    if (bridge === undefined || next === mode) return
    const before = mode
    setMode(next)
    bridge.switchMode(next).then(
      (settled) => { const value = asMode(settled); if (value !== null) setMode(value) },
      () => { void bridge.mode().then((value) => { const now = asMode(value); if (now !== null) setMode(now) }, () => { setMode(before) }) },
    )
  }
  return [mode, choose]
}

/**
 * The switch row.
 * @param props - the local icon and the copy.
 * @returns the row, or nothing outside a native app (or until it has said which mode is in use).
 */
export function ModeRow({ t, localIcon = 'laptop' }: { t: Translate<VestaChatsKey>; localIcon?: 'laptop' | 'desktop' | undefined }) {
  const bridge = useMemo(() => nativeBridge(), [])
  const [mode, choose] = useNativeMode(bridge)
  if (bridge === undefined || mode === null) return null
  const other: NativeMode = mode === 'server' ? 'local' : 'server'
  const name = (side: NativeMode): string => side === 'server' ? t('mode.server') : t('mode.local')
  const part = (side: NativeMode) => (
    <span className={css.modePart} data-side={side} data-on={side === mode || undefined}>
      <span className={css.rowTile} data-mode-tile={side}><Icon name={side === 'server' ? 'hard-drives' : localIcon} /></span>
      {side === mode ? <span className={css.modePartName}>{name(side)}</span> : null}
    </span>
  )
  return (
    <button type="button" className={css.modeRow} data-vesta-mode={mode}
      aria-label={t('mode.switch', { current: name(mode), other: name(other) })}
      onClick={(e) => { if (e.detail > 0) e.currentTarget.blur(); choose(other) }}>
      {part('server')}
      {part('local')}
    </button>
  )
}
