/**
 * Shows the kit gallery over the app while the page address ends in
 * `#vesta-gallery` and the harness has the `gallery` setting on. The setting is read live: the theme's settings
 * often arrive after the first render, and the gallery opens as soon as they do.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Gallery } from '../kit/index.ts'

/** Address fragment that opens the gallery. */
export const GALLERY_HASH = '#vesta-gallery'

/** Injected face: whether this harness offers the gallery. */
export interface GalleryOverlayInjected {
  enabled: () => boolean
  /** Calls back when the settings change; returns the unsubscribe. */
  subscribe?: ((listener: () => void) => () => void) | undefined
}

const never = (): (() => void) => () => undefined

/**
 * Render the gallery overlay when asked for.
 * @param props - injected face.
 * @returns the gallery, or null.
 */
export function GalleryOverlay({ enabled, subscribe }: GalleryOverlayInjected) {
  const on = useSyncExternalStore(subscribe ?? never, enabled, () => false)
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash))
  useEffect(() => {
    const onHash = (): void => { setHash(location.hash) }
    window.addEventListener('hashchange', onHash)
    return () => { window.removeEventListener('hashchange', onHash) }
  }, [])
  if (hash !== GALLERY_HASH || !on) return null
  return <Gallery onClose={() => { history.replaceState(null, '', location.pathname + location.search); setHash('') }} />
}
