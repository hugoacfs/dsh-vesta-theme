/**
 * The font packs: IBM Plex, Fira, Geist, and System (the system fonts the theme used before the
 * packs). Until someone chooses one, an Apple device shows System (San Francisco) and any other device Geist; a saved choice is never replaced. A pack sets DSH's built-in text and code stacks and the theme's title stack, so DSH's own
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

/** What `navigator` tells about the device, as far as the default needs it. */
export interface DeviceHint { readonly platform?: string | undefined; readonly userAgent?: string | undefined }

/**
 * Whether this is an Apple device (Mac, iPhone, iPad), whose system font is San Francisco.
 * @param device - the page's `navigator` (injectable for tests).
 * @returns true on Apple devices.
 */
export function isAppleDevice(device: DeviceHint | undefined = globalThis.navigator): boolean {
  return /Mac|iPhone|iPad|iPod/.test(`${device?.platform ?? ''} ${device?.userAgent ?? ''}`)
}

/**
 * The pack shown while no choice is saved: the system font on Apple devices, Geist elsewhere.
 * @param device - the page's `navigator` (injectable for tests).
 * @returns the default pack for this device.
 */
export function defaultFontPack(device: DeviceHint | undefined = globalThis.navigator): FontPackId {
  return isAppleDevice(device) ? 'system' : 'geist'
}

/**
 * Where the Host half serves a packaged file, under the page's base (the harness may sit under a path).
 * @param file - the file's name.
 * @returns its address.
 */
export function fontUrl(file: string): string {
  return new URL(`vesta-theme/fonts/${file}`, document.baseURI).href
}

/**
 * Read a stored pack id. A saved pack always stands; anything else (unset, or `auto`, the setting's default) gives
 * this device's default.
 * @param value - the setting's value.
 * @param device - the page's `navigator` (injectable for tests).
 * @returns a known pack, else the device's default.
 */
export function asFontPack(value: unknown, device: DeviceHint | undefined = globalThis.navigator): FontPackId {
  return FONT_PACKS.includes(value as FontPackId) ? value as FontPackId : defaultFontPack(device)
}

/** Her answers' face, as the theme setting `readingFont` keeps it: the reading serif, or the UI's sans. */
export type ReadingFont = 'serif' | 'sans'

/** The root attribute the stylesheet keys the answers' face on (`data-vesta-reading`). */
export const READING_ATTRIBUTE = 'data-vesta-reading'

/**
 * Read a stored reading face: `sans` when saved, the serif otherwise (the default).
 * @param value - the setting's value.
 * @returns the face.
 */
export function asReadingFont(value: unknown): ReadingFont {
  // Sans unless serif is chosen.
  return value === 'serif' ? 'serif' : 'sans'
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
