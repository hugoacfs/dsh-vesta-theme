/**
 * The icon packs: Phosphor (the default), Solar (line), Liquid glass (full colour), and DSH
 * (DSH's own drawing). A pack draws both DSH's product icons (through the replacements the theme registers with DSH's
 * theme service) and the icons Vesta's own components draw (through {@link iconArt}). The chosen pack is held here for the
 * page, so every `Icon` follows it. Phosphor and Solar are in the bundle; Liquid glass is fetched when chosen (it is
 * several times their size) and kept by the browser, so a later page load has it at once.
 * @module
 */
import { DSH_GLYPHS, DSH_ICON_MAP, ICON_PACK_BODIES, ICON_PACK_FILES, type LiquidPackData } from './icons.generated.ts'

/** An icon pack's id, as the theme setting `iconPack` keeps it. */
export type IconPackId = 'phosphor' | 'solar' | 'liquid' | 'dsh'

/** The packs in the order the Icons row shows them. */
export const ICON_PACKS: readonly IconPackId[] = ['phosphor', 'solar', 'liquid', 'dsh']

/** The pack a harness starts with. */
export const DEFAULT_ICON_PACK: IconPackId = 'solar'

/** Weight: regular for most uses, bold for emphasis, fill for selected states. */
export type IconWeight = 'regular' | 'bold' | 'fill'

/** SVG presentation attributes, in React's spelling. */
export interface IconAttributes {
  fill?: string
}

/** One drawing, ready for an `<svg>`: its viewBox, root attributes and inner markup. */
export interface IconArt {
  viewBox: string
  attributes: IconAttributes
  body: string
  /** The drawing carries its own colours (and element ids for its gradients): it does not take the text colour. */
  colour?: boolean
}

/**
 * Read a stored pack id.
 * @param value - the setting's value.
 * @returns a known pack, else the default.
 */
export function asIconPack(value: unknown): IconPackId {
  return ICON_PACKS.includes(value as IconPackId) ? value as IconPackId : DEFAULT_ICON_PACK
}

/**
 * Liquid glass's tint: its own colours (original), every colour moved to the
 * palette's accent hue (amber), or the blues to the accent, the purples to gold and the pinks kept (sunset). White and
 * black, the glass's highlights and shadows, are never changed. The other packs paint with the text colour and are not
 * tinted.
 */
export type IconTint = 'original' | 'amber' | 'sunset'

/** The tints in the order the Icons row shows them. */
export const ICON_TINTS: readonly IconTint[] = ['original', 'amber', 'sunset']

/** The tint a harness starts with. */
export const DEFAULT_ICON_TINT: IconTint = 'sunset'

/**
 * Read a stored tint.
 * @param value - the setting's value.
 * @returns a known tint, else the default.
 */
export function asIconTint(value: unknown): IconTint {
  return ICON_TINTS.includes(value as IconTint) ? value as IconTint : DEFAULT_ICON_TINT
}

/** A tint as drawn: which, and the palette's accent colour it follows. */
export interface TintSpec { tint: IconTint; accent: string }

/** No tint. */
export const NO_TINT: TintSpec = { tint: 'original', accent: '#000000' }

type Hsl = readonly [hue: number, saturation: number, lightness: number]

/**
 * A `#rgb` or `#rrggbb` colour as hue (degrees), saturation and lightness (0 to 1).
 * @param hex - the colour.
 * @returns its HSL.
 */
export function hexToHsl(hex: string): Hsl {
  const full = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex
  const [r, g, b] = [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16) / 255) as [number, number, number]
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

/**
 * HSL as a `#rrggbb` colour.
 * @param hsl - hue (degrees), saturation and lightness (0 to 1).
 * @returns the colour.
 */
export function hslToHex([h, s, l]: Hsl): string {
  const channel = (n: number): string => {
    const k = (n + ((h % 360) + 360) % 360 / 30) % 12
    const a = s * Math.min(l, 1 - l)
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

/** Liquid glass's own colours and their part in the sunset tint (the few others follow the hue rules). */
const SUNSET: Readonly<Record<string, (accent: Hsl) => Hsl>> = {
  '#4a9dff': accent => accent, // the glass's main blue: the accent itself
  '#b9e6ff': ([h, s]) => [h, Math.min(1, s + 0.1), 0.88], // light blue: a pale peach of the accent
  '#1c3f9e': ([h]) => [h, 0.7, 0.31], // navy: a deep rust of the accent
  '#0c1a3a': ([h]) => [h, 0.65, 0.1], // deep navy: near-black brown
  '#a77bff': ([h]) => [h + 22, 0.9, 0.58], // purple: gold
}

/**
 * One colour in a tint.
 * @param hex - the colour (lower case).
 * @param spec - the tint.
 * @returns the tinted colour.
 */
function tintColour(hex: string, spec: TintSpec): string {
  const [h, s, l] = hexToHsl(hex)
  if (s < 0.08) return hex
  const accent = hexToHsl(spec.accent)
  if (spec.tint === 'amber') return hslToHex([accent[0], s, l])
  const known = SUNSET[hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex]
  if (known !== undefined) return hslToHex(known(accent))
  // Others: blues and cyans to the accent, violets to gold, pinks, reds, oranges and greens kept.
  if (h >= 170 && h < 245) return hslToHex([accent[0], s, l])
  if (h >= 245 && h < 300) return hslToHex([accent[0] + 22, s, l])
  return hex
}

const tinted = new Map<string, string>()

/**
 * A drawing in a tint: its colours recoloured, white and black kept.
 * @param body - the drawing.
 * @param spec - the tint.
 * @returns the tinted drawing.
 */
export function tintBody(body: string, spec: TintSpec): string {
  if (spec.tint === 'original') return body
  const key = `${spec.tint}${spec.accent}${body}`
  let out = tinted.get(key)
  if (out === undefined) {
    out = body.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, hex => tintColour(hex.toLowerCase(), spec))
    if (tinted.size > 2000) tinted.clear()
    tinted.set(key, out)
  }
  return out
}

const lookup = (pack: 'phosphor' | 'solar', key: string): string | undefined =>
  (ICON_PACK_BODIES[pack] as Readonly<Record<string, string>>)[key]

/** Liquid glass, once fetched (or restored from this browser's copy). */
let liquid: LiquidPackData | undefined

/**
 * Whether a pack can draw now (the bundled packs always can; Liquid glass once fetched).
 * @param pack - the pack.
 * @returns true when it is ready.
 */
export function packReady(pack: IconPackId): boolean {
  return pack !== 'liquid' || liquid !== undefined
}

/**
 * Install a fetched pack's drawings.
 * @param data - the Liquid glass file's contents.
 * @throws when the data is not a Liquid glass file.
 */
export function installLiquidPack(data: unknown): void {
  const candidate = data as Partial<LiquidPackData> | null
  const table = (value: unknown): boolean => typeof value === 'object' && value !== null && Object.values(value).every(body => typeof body === 'string')
  if (candidate === null || typeof candidate !== 'object' || !table(candidate.colour) || !table(candidate.gloss) || !table(candidate.line)) {
    throw new TypeError('not a Liquid glass icon file')
  }
  liquid = candidate as LiquidPackData
}

/** Where this browser keeps a fetched pack, by file name (the name changes with its contents). */
const KEPT_PREFIX = 'vesta-theme.icon-pack:'

/**
 * Restore a fetched pack from this browser's copy, at once (no request): a page load then draws it from the start.
 * @param pack - the pack.
 * @returns whether it is ready now.
 */
export function restoreIconPack(pack: IconPackId): boolean {
  if (packReady(pack)) return true
  try {
    const kept = globalThis.localStorage?.getItem(KEPT_PREFIX + ICON_PACK_FILES.liquid)
    if (kept !== null && kept !== undefined) installLiquidPack(JSON.parse(kept))
  } catch {
    // No storage, or a damaged copy: the pack is fetched instead.
  }
  return packReady(pack)
}

let fetching: Promise<boolean> | undefined

/**
 * Fetch a pack the bundle does not carry, from the theme's Host half (vesta-theme/icons/), and keep a copy in this
 * browser. Repeated calls share one request.
 * @param pack - the pack.
 * @returns whether it is ready.
 */
export function loadIconPack(pack: IconPackId): Promise<boolean> {
  if (restoreIconPack(pack)) return Promise.resolve(true)
  if (typeof fetch === 'undefined' || typeof document === 'undefined') return Promise.resolve(false)
  const file = ICON_PACK_FILES.liquid
  fetching ??= fetch(new URL(`vesta-theme/icons/${file}`, document.baseURI).href, { credentials: 'same-origin' })
    .then(response => response.ok ? response.text() : Promise.reject(new Error(`HTTP ${response.status}`)))
    .then((text) => {
      installLiquidPack(JSON.parse(text))
      try {
        const storage = globalThis.localStorage
        for (let index = storage.length - 1; index >= 0; index--) {
          const key = storage.key(index)
          if (key?.startsWith(KEPT_PREFIX) && key !== KEPT_PREFIX + file) storage.removeItem(key)
        }
        storage.setItem(KEPT_PREFIX + file, text)
      } catch {
        // No room: the browser's HTTP cache still keeps the file.
      }
      return true
    }, () => { fetching = undefined; return false })
  return fetching
}

/**
 * Give a drawing's element ids a prefix, and its references to them (`url(#…)`, `href="#…"`), so one drawing can appear
 * many times on a page, and inside DSH's sprite under its symbol's id.
 * @param body - the drawing.
 * @param prefix - the prefix.
 * @returns the drawing with its own ids.
 */
export function scopeIds(body: string, prefix: string): string {
  if (!/\sid="/.test(body)) return body
  return body
    .replace(/(\sid=")([^"]+)"/g, `$1${prefix}-$2"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
    .replace(/(href=")#([^"]+)"/g, `$1#${prefix}-$2"`)
}

/**
 * A Phosphor drawing.
 * @param name - the icon meaning.
 * @param weight - the weight.
 * @returns the drawing, or undefined when Phosphor has none.
 */
function phosphorArt(name: string, weight: IconWeight): IconArt | undefined {
  const body = lookup('phosphor', `${name}:${weight}`)
  return body === undefined ? undefined : { viewBox: '0 0 256 256', attributes: { fill: 'currentColor' }, body }
}

/**
 * One icon in one pack.
 * - Solar draws regular as its line style (Linear), bold as the same line heavier, and fill (selected states) as its
 *   solid style; line-only icons (chevrons, arrows, close, tick) stay lines. Its two-tone style is not used: at the
 *   16 to 20px the theme draws icons, the half-strength part merges into a grey blob. Each drawing carries its own paint.
 * - Liquid glass draws regular and bold in full colour, every icon included, and fill as Withicons' one-colour glossy
 *   solid (a selected state takes the control's colour). Until its file arrives, Phosphor stands in.
 * - The DSH pack draws DSH's own glyph from its icon sprite where DSH has one for the meaning, and otherwise Phosphor's
 *   thin outline, the nearest to DSH's own 1px line.
 * @param pack - the pack.
 * @param name - the icon meaning (a kit name, or any meaning DSH's icons map to).
 * @param weight - the weight.
 * @param tint - Liquid glass's tint (the others ignore it).
 * @returns the drawing, or undefined for an unknown meaning.
 */
export function iconArt(pack: IconPackId, name: string, weight: IconWeight = 'regular', tint: TintSpec = NO_TINT): IconArt | undefined {
  if (pack === 'phosphor') return phosphorArt(name, weight)
  if (pack === 'solar') {
    const body = lookup('solar', `${name}:${weight}`)
    return body === undefined ? undefined : { viewBox: '0 0 24 24', attributes: {}, body }
  }
  if (pack === 'liquid') {
    if (liquid === undefined) return phosphorArt(name, weight)
    const colour = weight === 'fill' ? undefined : liquid.colour[name]
    if (colour !== undefined) return { viewBox: '0 0 24 24', attributes: {}, body: tintBody(colour, tint), colour: true }
    const body = (weight === 'fill' ? liquid.gloss[name] : undefined) ?? liquid.line[name]
    return body === undefined ? undefined : { viewBox: '0 0 24 24', attributes: {}, body }
  }
  const glyphs = DSH_GLYPHS[name]
  const glyph = weight === 'fill' ? glyphs?.fill ?? glyphs?.line : glyphs?.line ?? glyphs?.fill
  if (glyph !== undefined) {
    // DSH's symbols carry their own viewBox (16 grid) and paint; the use element sizes the symbol to the 16 box.
    return { viewBox: '0 0 16 16', attributes: {}, body: `<use href="#dsw-icon-${glyph}-${weight === 'regular' ? 'regular' : 'medium'}" width="16" height="16"/>` }
  }
  return phosphorArt(name, weight)
}

const KEBAB: Record<keyof IconAttributes, string> = { fill: 'fill' }

/**
 * A drawing as a complete SVG document (what DSH's theme service takes for a product icon).
 * @param art - the drawing.
 * @returns the SVG document.
 */
export function svgDocument(art: IconArt): string {
  const attributes = (Object.entries(art.attributes) as [keyof IconAttributes, string | number][])
    .map(([key, value]) => ` ${KEBAB[key]}="${value}"`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${art.viewBox}"${attributes}>${art.body}</svg>`
}

/** Replacements for DSH's product icons, keyed by sprite symbol id (`dsw-icon-<glyph>-<regular|medium>`). */
export type PackReplacements = Record<string, string>

/**
 * A pack's replacements for DSH's product icons: DSH's regular weight takes the pack's regular, DSH's medium weight its
 * bold; fill glyphs take the fill. The DSH pack replaces nothing; a fetched pack not yet ready gives Phosphor's.
 * @param pack - the pack.
 * @param known - whether this DSH build has a symbol id (DSH's theme service rejects unknown ids).
 * @param tint - Liquid glass's tint, for the palette the replacements are registered with.
 * @returns symbol id to SVG document for every mapped DSH glyph present in this DSH build.
 */
export function packReplacements(pack: IconPackId, known: (id: string) => boolean, tint: TintSpec = NO_TINT): PackReplacements {
  const out: PackReplacements = {}
  if (pack === 'dsh') return out
  for (const [glyph, target] of Object.entries(DSH_ICON_MAP)) {
    const fill = target.startsWith('!')
    const name = fill ? target.slice(1) : target
    for (const [dshWeight, weight] of [['regular', fill ? 'fill' : 'regular'], ['medium', fill ? 'fill' : 'bold']] as const) {
      const id = `dsw-icon-${glyph}-${dshWeight}`
      const art = iconArt(pack, name, weight, tint)
      // A glyph this DSH build no longer ships is skipped; the theme service rejects unknown ids.
      if (art === undefined || !known(id)) continue
      // DSH requires a replacement's element ids to start with its symbol's id.
      out[id] = svgDocument({ ...art, body: scopeIds(art.body, id) })
    }
  }
  return out
}

/** What every icon on the page draws with: the pack shown and Liquid glass's tint for the palette shown. */
export interface IconPackState { pack: IconPackId; tint: TintSpec }

let state: IconPackState = { pack: DEFAULT_ICON_PACK, tint: NO_TINT }
const listeners = new Set<() => void>()
const publish = (next: IconPackState): void => {
  state = next
  for (const listener of [...listeners]) listener()
}

/** The page's pack and tint, for every `Icon` (a `useSyncExternalStore` source: `snapshot` changes only with them). */
export const iconPackStore = {
  get: (): IconPackId => state.pack,
  tint: (): TintSpec => state.tint,
  snapshot: (): IconPackState => state,
  set: (pack: IconPackId): void => {
    if (pack !== state.pack) publish({ ...state, pack })
  },
  setTint: (tint: TintSpec): void => {
    if (tint.tint !== state.tint.tint || tint.accent !== state.tint.accent) publish({ ...state, tint })
  },
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}
