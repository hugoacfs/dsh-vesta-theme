/**
 * Shows the kit gallery over the app while the page address ends in
 * `#vesta-gallery` and the harness has the `gallery` setting on.
 */
import { useEffect, useState } from 'react'
import { Gallery } from '../kit/index.ts'

/** Address fragment that opens the gallery. */
export const GALLERY_HASH = '#vesta-gallery'

/** Injected face: whether this harness offers the gallery. */
export interface GalleryOverlayInjected {
  enabled: () => boolean
}

/**
 * Render the gallery overlay when asked for.
 * @param props - injected face.
 * @returns the gallery, or null.
 */
export function GalleryOverlay({ enabled }: GalleryOverlayInjected) {
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash))
  useEffect(() => {
    const onHash = (): void => { setHash(location.hash) }
    window.addEventListener('hashchange', onHash)
    return () => { window.removeEventListener('hashchange', onHash) }
  }, [])
  if (hash !== GALLERY_HASH || !enabled()) return null
  return <Gallery onClose={() => { history.replaceState(null, '', location.pathname + location.search); setHash('') }} />
}
