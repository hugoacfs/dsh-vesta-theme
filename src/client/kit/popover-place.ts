/**
 * Where a popover opens: under the control that opened it, kept inside the window, or above the control when there is
 * no room below. One rule for the kit Sheet's popover and for the pickers other plugins draw that the theme anchors
 * (sheets/anchor.ts).
 */

/** The popover's gap from its anchor, in px. */
export const POPOVER_GAP = 6
/** The popover's least distance from the window's edges, in px. */
export const POPOVER_MARGIN = 8

/** A popover's place: its top left corner in the window, and the corner it grows from. */
export interface PopoverPlace {
  left: number
  top: number
  origin: 'top left' | 'bottom left'
}

/**
 * Place a popover at its anchor.
 * @param anchor - the anchor's box in the window.
 * @param size - the popover's width and height.
 * @param viewport - the window's width and height.
 * @returns the popover's place.
 */
export function placePopover(anchor: { left: number; top: number; bottom: number }, size: { width: number; height: number }, viewport: { width: number; height: number }): PopoverPlace {
  const left = Math.max(POPOVER_MARGIN, Math.min(anchor.left, viewport.width - size.width - POPOVER_MARGIN))
  const below = anchor.bottom + POPOVER_GAP
  const above = anchor.top - POPOVER_GAP - size.height
  const up = below + size.height > viewport.height - POPOVER_MARGIN && above >= POPOVER_MARGIN
  return { left, top: up ? above : below, origin: up ? 'bottom left' : 'top left' }
}

/**
 * A place as the custom properties the popover styles read.
 * @param place - the popover's place.
 * @returns `--vesta-popover-left`, `--vesta-popover-top` and `--vesta-popover-origin`.
 */
export function popoverProperties(place: PopoverPlace): Record<'--vesta-popover-left' | '--vesta-popover-top' | '--vesta-popover-origin', string> {
  return { '--vesta-popover-left': `${String(place.left)}px`, '--vesta-popover-top': `${String(place.top)}px`, '--vesta-popover-origin': place.origin }
}
