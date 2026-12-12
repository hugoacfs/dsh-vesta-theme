/**
 * The font packs: IBM Plex, Fira, Geist (the default), and System (the system fonts the theme
 * used before the packs). A pack sets DSH's built-in text and code stacks and the theme's title stack, so DSH's own
 * font lists (Settings) and a font uploaded in the Theme row still lead it. The packaged files are served by the
 * theme's Host half at /vesta-theme/fonts/ (self-hosted, no font service); every pack's faces are declared, so the
 * Font row can draw each name in its own font, and a browser only downloads the faces a page actually uses.
 */
import { FONT_PACK_FACES } from './fonts.generated.ts'
import { FONT_CODE, FONT_DISPLAY, FONT_TEXT } from './palettes.ts'

/** A font pack's id, as the theme setting `fontPack` keeps it. */
export type FontPackId = 'plex' | 'fira' | 'geist' | 'system'

/** The packs in the order the Font row shows them. */
export const FONT_PACKS: readonly FontPackId[] = ['plex', 'fira', 'geist', 'system']

/** The pack a harness starts with. */
export const DEFAULT_FONT_PACK: FontPackId = 'geist'

/**
 * Where the Host half serves a packaged file, under the page's base (the harness may sit under a path).
 * @param file - the file's name.
 * @returns its address.
 */
export function fontUrl(file: string): string {
  return new URL(`vesta-theme/fonts/${file}`, document.baseURI).href
}

/**
 * Read a stored pack id.
 * @param value - the setting's value.
 * @returns a known pack, else the default.
 */
export function asFontPack(value: unknown): FontPackId {
  return FONT_PACKS.includes(value as FontPackId) ? value as FontPackId : DEFAULT_FONT_PACK
}

/** The three stacks a pack sets. */
export interface PackStacks { text: string; code: string; display: string }

/**
 * A pack's stacks, each falling back to the system stacks (shown while the files load, or if they cannot).
 * @param pack - the pack.
 * @returns the text, code and title stacks.
 */
export function packStacks(pack: FontPackId): PackStacks {
  if (pack === 'system') return { text: FONT_TEXT, code: FONT_CODE, display: FONT_DISPLAY }
  const { text, code } = FONT_PACK_FACES[pack]
  return { text: `'${text}', ${FONT_TEXT}`, code: `'${code}', ${FONT_CODE}`, display: `'${text}', ${FONT_DISPLAY}` }
}

/**
 * The family a pack's name is drawn in, in the Font row.
 * @param pack - the pack.
 * @returns a font-family value.
 */
export function packPreviewFamily(pack: FontPackId): string {
  return packStacks(pack).text
}

/**
 * The stylesheet for the packs: every packaged face, then the chosen pack's stacks. It is the start of the theme's font
 * sheet, so an uploaded font's rules (later in the same sheet) win over it.
 * @param pack - the chosen pack.
 * @returns CSS text.
 */
export function packSheet(pack: FontPackId): string {
  const faces = Object.values(FONT_PACK_FACES).flatMap(({ faces: list }) => list.map(face =>
    `@font-face{font-family:'${face.family}';src:url('${fontUrl(face.file)}') format('woff2');font-weight:${face.weight};font-style:${face.style};font-display:swap;unicode-range:${face.range}}`))
  const stacks = packStacks(pack)
  const use = pack === 'system'
    ? ''
    : `body{--dsh-font-family-text-default:${stacks.text} !important;--dsh-font-family-code-default:${stacks.code} !important;--vesta-font-display:${stacks.display} !important}`
  return [...faces, use].filter(rule => rule !== '').join('\n')
}
