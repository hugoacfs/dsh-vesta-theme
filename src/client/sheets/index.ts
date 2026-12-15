/**
 * The theme's layer over other plugins' sheets and menus (styles/menus.css draws them): drag to close, the scrim and
 * its tap guard, the ⋯ cards and the phone menus' exit, Close buttons with modal focus, and the pickers that open at
 * the composer pill that opened them.
 */
import type { Context } from '@deepseek-ai/cordis'
import { applyPickerAnchors } from './anchor.ts'
import { applySheetDrag } from './drag.ts'
import { applyMenus } from './menus.ts'
import { applySheetAccess } from './modal.ts'
import { applyScrim } from './scrim.ts'

/**
 * Install every part of the sheets layer.
 * @param ctx - the theme's context.
 */
export function applySheets(ctx: Context): void {
  applySheetDrag(ctx)
  applyScrim(ctx)
  applyMenus(ctx)
  applySheetAccess(ctx)
  applyPickerAnchors(ctx)
}
