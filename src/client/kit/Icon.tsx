/**
 * Icons for Vesta components. The drawings come from the chosen icon pack
 * (`icon-packs.ts`) and paint with `currentColor`, so their colour follows the text colour of their context, except
 * Liquid glass's full-colour drawings, which keep their own colours.
 */
import { useId, useSyncExternalStore } from 'react'
import { DSH_ICON_MAP, KIT_ICON_NAMES } from './icons.generated.ts'
import { DEFAULT_ICON_PACK, iconArt, iconPackStore, scopeIds, type IconPackId, type IconWeight } from './icon-packs.ts'

/** An icon meaning Vesta components may draw. */
export type IconName = typeof KIT_ICON_NAMES[number]

export type { IconWeight }

/**
 * The inner markup of one icon in a pack.
 * @param name - icon name.
 * @param weight - weight.
 * @param pack - the pack (Phosphor by default).
 * @returns the drawing's inner markup.
 */
export function iconBody(name: IconName, weight: IconWeight = 'regular', pack: IconPackId = DEFAULT_ICON_PACK): string {
  const art = iconArt(pack, name, weight)
  /* v8 ignore next -- the generator guarantees every kit name in every pack */
  if (art === undefined) throw new Error(`vesta icon ${name}:${weight} missing from the ${pack} pack`)
  return art.body
}

/** Icon props. */
export interface IconProps {
  name: IconName
  weight?: IconWeight | undefined
  /** Edge in px; defaults to 1em so the icon follows the surrounding text size. */
  size?: number | undefined
  className?: string | undefined
  /** Accessible label; without one the icon is decorative. */
  label?: string | undefined
  /** Draw in this pack rather than the page's chosen one (the Icons row's previews). */
  pack?: IconPackId | undefined
}

/**
 * Render one icon in the chosen pack.
 * @param props - icon props.
 * @returns an inline SVG element.
 */
export function Icon({ name, weight = 'regular', size, className, label, pack }: IconProps) {
  const { pack: chosen, tint } = useSyncExternalStore(iconPackStore.subscribe, iconPackStore.snapshot, iconPackStore.snapshot)
  // A colour drawing's gradient ids are made this icon's own, so the same drawing can show many times on a page.
  const scope = `vi${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const which = pack ?? chosen
  const art = iconArt(which, name, weight, tint)
  /* v8 ignore next -- the generator guarantees every kit name in every pack */
  if (art === undefined) throw new Error(`vesta icon ${name}:${weight} missing from the ${which} pack`)
  const edge = size === undefined ? '1em' : `${size}px`
  return (
    <svg
      className={className}
      width={edge}
      height={edge}
      viewBox={art.viewBox}
      {...art.attributes}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      focusable="false"
      data-vesta-icon-pack={which}
      style={{ flex: 'none' }}
      dangerouslySetInnerHTML={{ __html: art.colour === true ? scopeIds(art.body, scope) : art.body }}
    />
  )
}

export { DSH_ICON_MAP, KIT_ICON_NAMES }
