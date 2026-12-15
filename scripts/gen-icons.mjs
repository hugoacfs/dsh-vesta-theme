// Generate the theme's icon packs for every DSH product icon the theme replaces, every icon Vesta's
// own components draw, and the icons DSH and other plugins draw inline:
// - src/client/kit/icons.generated.ts, bundled: Phosphor (@phosphor-icons/core, MIT) and Solar (@iconify-json/solar,
//   CC BY 4.0, by 480 Design);
// - lib/icons/liquid-<hash>.json, fetched only when chosen: Liquid glass (@iconify-json/withicons-liquid, MIT, by Evergrow),
//   with the same icons' one-colour drawings (@iconify-json/withicons, MIT) where colour would be wrong.
// The fourth pack, DSH, is DSH's own drawing and needs nothing here. `pnpm run build` runs this first; run it alone with
// `pnpm run icons`. A name a pack does not have fails the run, so no pack ships with gaps.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INLINE_ICONS } from '../src/client/kit/inline-icons.data.ts'

const here = dirname(fileURLToPath(import.meta.url))
const modules = join(here, '../node_modules')
const version = pkg => JSON.parse(readFileSync(join(modules, pkg, 'package.json'), 'utf8')).version

/**
 * DSH glyph (ui-primitives ICON_ARTWORK) -> icon meaning (a key of NAMES); `!key` uses the fill weight for both DSH
 * weights. tree-corner stays DSH's: it is a file tree's connecting line, not an icon.
 */
const DSH = {
  'layers-outline': 'stack', 'save-outline': 'floppy-disk', 'new-chat-outline': 'note-pencil',
  'search-outline': 'magnifying-glass', 'eye-outline': 'eye', 'eye-off-outline': 'eye-slash',
  'globe-outline': 'globe', 'settings-outline': 'gear-six', 'panel-left-outline': 'sidebar-simple',
  'ellipsis-outline': 'dots-three', 'plus-outline': 'plus', 'check-outline': 'check',
  'branch-outline': 'git-branch', 'chevron-down-outline': 'caret-down', 'chevron-left-outline': 'caret-left',
  'chevron-right-outline': 'caret-right', 'chevron-up-outline': 'caret-up', 'close-outline': 'x',
  'close-circle-fill': '!x-circle', 'copy-outline': 'copy', 'refresh-outline': 'arrow-clockwise',
  'like-outline': 'thumbs-up', 'like-fill': '!thumbs-up', 'dislike-outline': 'thumbs-down', 'dislike-fill': '!thumbs-down',
  'share-outline': 'share-network', 'deliver-doc': 'file-text', 'edit-outline': 'pencil-simple',
  'think-outline': 'lightbulb', 'agent-preset-outline': 'robot',
  'browse-outline': 'compass', 'context-injection-outline': 'tray-arrow-down', 'link-outline': 'link-simple',
  'right-up-outline': 'arrow-up-right', 'enhance-outline': 'magic-wand', 'trash-outline': 'trash',
  'warning-outline': 'warning-circle', 'check-circle-fill': '!check-circle', 'warning-triangle-outline': 'warning',
  'user-outline': 'user', 'users-outline': 'users', 'paper-plane-outline': 'paper-plane-tilt',
  'stop-fill': '!stop', 'paperclip-outline': 'paperclip', 'loading-outline': 'circle-notch',
  'download-outline': 'download-simple', 'upload-outline': 'upload-simple', 'play-outline': 'play',
  'pause-outline': 'pause', 'fullscreen-outline': 'arrows-out', 'code-outline': 'code',
  'cordis-plugin-outline': 'puzzle-piece', 'api-outline': 'plugs-connected', 'personalization-outline': 'user-circle-gear',
  'project-add-outline': 'folder-plus', 'folder-open-outline': 'folder-open', 'folder-open': '!folder-open',
  'folder-close': '!folder', 'light-outline': 'sun', 'dark-outline': 'moon', 'followsystem-outline': 'circle-half',
  'data-outline': 'brain', 'database-outline': 'database', 'clock-outline': 'clock', 'gauge-outline': 'gauge',
  'send-outline': 'arrow-up', 'queue-outline': 'queue', 'checklist-outline': 'list-checks', 'list-pen-outline': 'notepad',
  'goal-outline': 'target', 'sparkle': 'sparkle', 'inspect-outline': 'binoculars', 'skill-outline': 'lightning',
  'question-outline': 'question', 'info-outline': 'info', 'plugin-pinwheel-outline': 'pinwheel',
  'alarm-clock-outline': 'alarm', 'archive-outline': 'archive', 'compare-split-outline': 'columns',
  'plan-outline': 'clipboard-text', 'compact-outline': 'arrows-in-simple', 'shield-outline': 'shield',
  'check-circle-outline': 'check-circle', 'pin-outline': 'push-pin', 'pin-fill': '!push-pin',
  'flat-list-outline': 'list', 'workspace-tree-outline': 'tree-structure', 'chevrons-up-down-outline': 'caret-up-down',
  'drag-handle-outline': 'dots-six-vertical', 'sliders-two-outline': 'sliders-horizontal',
  'microphone-outline': 'microphone', 'apps-add-outline': 'squares-four', 'apps-add-compact-outline': 'squares-four',
  'archive-check-outline': 'archive', 'archive-off-outline': 'archive-off', 'unarchive-outline': 'unarchive',
  'brain-outline': 'brain', 'close-fill': 'x', 'triangle-right-fill': '!caret-right', 'wrap-fill': 'text-wrap',
  'wrap-lines-outline': 'text-wrap', 'nowrap-fill': 'text-nowrap',
}

/** Icon meanings Vesta's own components draw (each in regular, bold and fill). */
const KIT = [
  'globe', 'file-text', 'newspaper', 'push-pin', 'archive', 'bell', 'check', 'x', 'warning', 'warning-circle', 'lightbulb', 'sparkle', 'terminal-window',
  'magnifying-glass', 'pencil-simple', 'folder', 'folder-open', 'folder-plus', 'brain', 'shield', 'shield-warning', 'arrow-up', 'stop',
  'plus', 'paperclip', 'microphone', 'waveform', 'caret-down', 'caret-right', 'caret-left', 'dots-three', 'note-pencil',
  'gear-six', 'sidebar-simple', 'chat-circle', 'calendar-blank', 'clock', 'robot', 'database', 'image', 'link-simple',
  'code', 'list-checks', 'target', 'tray-arrow-down', 'arrow-clockwise', 'circle-notch', 'copy', 'trash', 'user',
  'user-circle', 'house', 'compass', 'books', 'flow-arrow', 'puzzle-piece', 'squares-four', 'swatches', 'text-aa',
  'upload-simple', 'check-circle', 'x-circle', 'arrow-square-out', 'cloud-sun', 'music-notes', 'graph',
  'sun', 'moon', 'moon-stars', 'circle-half', 'sliders-horizontal', 'arrow-counter-clockwise', 'dots-three-outline',
  'laptop', 'desktop', 'hard-drives', 'eye', 'toolbox', 'radio', 'vinyl-record', 'git-branch',
]

/**
 * Every icon meaning -> its name in each pack: 'solar withicons', or 'phosphor solar withicons' where the meaning's key
 * is not itself a Phosphor name. Solar draws each weight in its own style (SOLAR_STYLES); Liquid glass is described at
 * its own loader below.
 */
const NAMES = {
  'stack': 'layers layers', 'floppy-disk': 'diskette save', 'note-pencil': 'pen-new-square edit',
  'magnifying-glass': 'magnifer search', 'eye': 'eye eye', 'eye-slash': 'eye-closed eye-off', 'globe': 'global globe',
  'gear-six': 'settings settings', 'sidebar-simple': 'sidebar-minimalistic sidebar',
  'dots-three': 'menu-dots more-horizontal', 'plus': 'add plus', 'check': 'check check',
  'git-branch': 'git-branch git-branch', 'caret-down': 'alt-arrow-down chevron-down',
  'caret-left': 'alt-arrow-left chevron-left', 'caret-right': 'alt-arrow-right chevron-right',
  'caret-up': 'alt-arrow-up chevron-up', 'x': 'close close', 'x-circle': 'close-circle x-circle', 'copy': 'copy copy',
  'arrow-clockwise': 'restart rotate-cw', 'thumbs-up': 'like thumbs-up', 'thumbs-down': 'dislike thumbs-down',
  'share-network': 'share share-2', 'file-text': 'file-text file-text', 'pencil-simple': 'pen pencil',
  'lightbulb': 'lightbulb lightbulb', 'robot': 'bot bot', 'compass': 'compass compass',
  'tray-arrow-down': 'inbox-in inbox', 'link-simple': 'link link', 'arrow-up-right': 'arrow-right-up arrow-up-right',
  'magic-wand': 'magic-stick-3 wand-sparkles', 'trash': 'trash-bin-trash trash-2',
  'warning-circle': 'danger-circle alert-circle', 'check-circle': 'check-circle check-circle',
  'warning': 'danger-triangle alert-triangle', 'user': 'user user', 'users': 'users-group-rounded users',
  'paper-plane-tilt': 'plain send', 'stop': 'stop square', 'paperclip': 'paperclip paperclip',
  'circle-notch': 'refresh loader-circle', 'download-simple': 'download-minimalistic download',
  'upload-simple': 'upload-minimalistic upload', 'play': 'play play', 'pause': 'pause pause',
  'arrows-out': 'maximize maximize-2', 'code': 'code code', 'puzzle-piece': 'puzzle puzzle-piece',
  'plugs-connected': 'plug-circle plug-zap', 'user-circle-gear': 'user-cog user-cog',
  'folder-plus': 'add-folder folder-plus', 'folder-open': 'folder-open folder-open', 'folder': 'folder folder',
  'sun': 'sun sun', 'moon': 'moon moon', 'circle-half': 'monitor sun-moon', 'brain': 'brain brain',
  'database': 'database database', 'clock': 'clock-circle clock', 'gauge': 'speedometer-middle gauge',
  'arrow-up': 'arrow-up arrow-up', 'queue': 'list-down list-ordered', 'list-checks': 'checklist list-checks',
  'notepad': 'notebook notebook-pen', 'target': 'target target', 'sparkle': 'stars sparkles',
  'binoculars': 'eye-scan binoculars', 'lightning': 'bolt zap', 'question': 'question-circle help-circle',
  'info': 'info-circle info-circle', 'pinwheel': 'wind fan', 'alarm': 'alarm alarm-clock',
  'archive': 'archive archive', 'columns': 'columns-2 columns', 'clipboard-text': 'clipboard-text clipboard-list',
  'arrows-in-simple': 'minimize minimize-2', 'shield': 'shield shield', 'push-pin': 'pin pin', 'list': 'list list',
  'tree-structure': 'structure network', 'caret-up-down': 'sort-vertical chevrons-up-down',
  'dots-six-vertical': 'reorder drag-handle', 'sliders-horizontal': 'tuning-2 sliders',
  'microphone': 'microphone microphone', 'squares-four': 'widget grid-2x2', 'newspaper': 'document-text newspaper',
  'bell': 'bell bell', 'terminal-window': 'programming square-terminal',
  'shield-warning': 'shield-warning shield-alert', 'waveform': 'soundwave audio-waveform',
  'chat-circle': 'chat-round message-circle', 'calendar-blank': 'calendar calendar', 'image': 'gallery image',
  'user-circle': 'user-circle user-circle', 'house': 'home-smile home', 'books': 'book-bookmark library',
  'flow-arrow': 'route workflow', 'swatches': 'palette palette', 'text-aa': 'text-square type',
  'arrow-square-out': 'square-arrow-right-up external-link', 'cloud-sun': 'cloud-sun cloud-sun',
  'music-notes': 'music-notes music-note', 'graph': 'atom chart-network', 'moon-stars': 'moon-stars moon-star',
  'arrow-counter-clockwise': 'undo-left-round rotate-ccw', 'dots-three-outline': 'menu-dots more-horizontal',
  'sign-out': 'logout-2 log-out', 'shield-check': 'shield-check shield-check',
  'shield-star': 'shield-star shield-half', 'shield-slash': 'shield-cross shield-off',
  'hard-drives': 'server-2 server', 'minus': 'minus-circle minus', 'repeat': 'repeat repeat', 'file': 'file file',
  'quotes': 'quote quote', 'wrench': 'wrench wrench', 'toolbox': 'toolbox toolbox',
  'radio': 'radio radio', 'vinyl-record': 'vinyl-record disc', 'git-branch': 'git-branch git-branch', 'cube': 'cube box cube',
  'graduation-cap': 'square-academic-cap graduation-cap',
  'archive-off': 'archive archive-minimalistic-x file-archive',
  'unarchive': 'box-arrow-up archive-up archive-restore', 'text-wrap': 'arrow-u-down-left undo-left wrap-text',
  'text-nowrap': 'arrow-line-right arrow-right-to-line arrow-right-to-line',
  'crosshair': 'crosshair-simple target crosshair', 'funnel': 'filter filter', 'laptop': 'laptop-minimalistic laptop', 'desktop': 'monitor monitor',
}

/**
 * The drawing inside one SVG file: no comments, no root, whitespace collapsed.
 * @param file - the SVG file.
 * @returns the inner markup.
 */
const inner = (file) => {
  const svg = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '').trim()
  const body = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
    .replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim()
  if (/<style|<script|\sid=/.test(body)) throw new Error(`unexpected markup in ${file}`)
  return body
}

/**
 * Solar's style for each weight, each followed by the styles used where Solar lacks it for an icon. Every icon the theme
 * draws sits at 12 to 24px (most at 16 to 20), where Solar's two-tone and solid styles fill to grey or brown blobs (the
 * half-strength part merges with the line, and a solid shape loses its inner detail). So regular and bold take Solar's
 * line style (Linear, 1.5 on the 24 grid: crisp at 16px), and only fill, the selected state, takes the solid style,
 * where a filled shape is the meaning. One family per row: line icons and line-only icons now match. Bold is the same
 * line drawn heavier (2 rather than 1.5 on the 24 grid), as Phosphor's bold is.
 */
const SOLAR_STYLES = { regular: ['linear', 'line-duotone', 'bold-duotone'], bold: ['linear', 'line-duotone', 'bold'], fill: ['bold', 'bold-duotone', 'linear'] }
const SOLAR_LINE_STYLES = { regular: ['linear'], bold: ['linear'], fill: ['linear'] }
/** Meanings that are only a line (chevrons, arrows, close, tick, dot menus): Solar's solid styles cut them into half shapes. */
const SOLAR_LINE = new Set([
  'caret-down', 'caret-left', 'caret-right', 'caret-up', 'caret-up-down', 'arrow-up', 'arrow-up-right', 'arrow-clockwise',
  'arrow-counter-clockwise', 'circle-notch', 'x', 'check', 'dots-three', 'dots-three-outline', 'dots-six-vertical',
  'text-wrap', 'text-nowrap', 'plus', 'minus',
])
const solarSet = JSON.parse(readFileSync(join(modules, '@iconify-json/solar/icons.json'), 'utf8'))
if (solarSet.width !== 24 || solarSet.height !== 24) throw new Error('Solar is no longer drawn on a 24 grid')
/**
 * One Solar icon in a style, following Solar's aliases.
 * @param name - the icon's name without its style.
 * @param style - the style.
 * @returns its markup, or undefined.
 */
const solarBody = (name, style) => {
  let id = `${name}-${style}`
  for (let hops = 0; solarSet.aliases?.[id] !== undefined && hops < 4; hops++) id = solarSet.aliases[id].parent
  const icon = solarSet.icons[id]
  if (icon === undefined) return undefined
  if ((icon.width ?? 24) !== 24 || (icon.height ?? 24) !== 24) throw new Error(`Solar "${id}" is not on the 24 grid`)
  if (/<style|<script/.test(icon.body)) throw new Error(`unexpected markup in Solar "${id}"`)
  // A drawing with element ids (a few draw through masks) would clash when one icon shows twice on a page, and DSH's
  // sprite needs ids under each symbol's own: the weight takes its next style instead.
  if (/\sid=/.test(icon.body)) return undefined
  // Solar's coordinates carry five decimals; two are a hundredth of a unit on the 24 grid, far below a pixel.
  return icon.body.replace(/(\d+\.\d{2})\d+/g, '$1')
}

const file = {
  phosphor: (name, weight) => join(modules, '@phosphor-icons/core/assets', weight, weight === 'regular' ? `${name}.svg` : `${name}-${weight}.svg`),
}
const must = (path, what) => { if (!existsSync(path)) throw new Error(`${what} is missing (${path})`); return inner(path) }

// Every meaning a pack draws: DSH's sprite icons, the kit's, and the inline icons of DSH and other plugins.
const meanings = new Set([...Object.values(DSH).map(target => target.replace(/^!/, '')), ...KIT, ...INLINE_ICONS.map(icon => icon.name)])
/**
 * Liquid glass: Withicons' full-colour glass drawings for regular and bold, every icon included (line icons such as the
 * plus, the send arrow, close and the dot menus are glass too: drawn as plain lines they looked unchanged), and the same
 * icons' one-colour glossy solid, which paints with currentColor, for the fill weight (selected states take the control's
 * own colour). The plain line is kept as a fallback. The colour drawings keep their gradients, so they carry element ids; the runtime gives
 * every use its own ids.
 */
const withicons = {
  liquid: JSON.parse(readFileSync(join(modules, '@iconify-json/withicons-liquid/icons.json'), 'utf8')),
  mono: JSON.parse(readFileSync(join(modules, '@iconify-json/withicons/icons.json'), 'utf8')),
}
/**
 * One Withicons drawing.
 * @param set - the liquid or the one-colour set.
 * @param id - the icon's name (with its style for the one-colour set).
 * @returns its markup, or undefined.
 */
const withiconsBody = (set, id) => {
  for (let hops = 0; set.aliases?.[id] !== undefined && hops < 4; hops++) id = set.aliases[id].parent
  const icon = set.icons[id]
  if (icon === undefined) return undefined
  if ((icon.width ?? set.width ?? 24) !== 24 || (icon.height ?? set.height ?? 24) !== 24) throw new Error(`Withicons "${id}" is not on the 24 grid`)
  if (/<style|<script|<image|href="http/.test(icon.body)) throw new Error(`unexpected markup in Withicons "${id}"`)
  // Two decimals are a hundredth of a unit on the 24 grid, far below a pixel.
  return icon.body.replace(/(\d+\.\d{2})\d+/g, '$1')
}
const liquid = { colour: {}, gloss: {}, line: {} }

const packs = { phosphor: {}, solar: {} }
for (const key of meanings) {
  const parts = NAMES[key]?.split(' ')
  if (parts === undefined) throw new Error(`no pack names for "${key}"`)
  const [phosphor, solar, glass] = parts.length === 3 ? parts : [key, ...parts]
  for (const weight of ['regular', 'bold', 'fill']) {
    packs.phosphor[`${key}:${weight}`] = must(file.phosphor(phosphor, weight), `Phosphor ${weight} "${phosphor}"`)
    const body = (SOLAR_LINE.has(key) ? SOLAR_LINE_STYLES : SOLAR_STYLES)[weight].map(style => solarBody(solar, style)).find(found => found !== undefined)
    if (body === undefined) throw new Error(`Solar ${weight} "${solar}" is missing`)
    packs.solar[`${key}:${weight}`] = weight === 'bold' ? body.replace(/stroke-width="1\.5"/g, 'stroke-width="2"') : body
  }
  const line = withiconsBody(withicons.mono, glass)
  const gloss = withiconsBody(withicons.mono, `${glass}-gloss`)
  if (line === undefined || gloss === undefined) throw new Error(`Withicons "${glass}" is missing`)
  liquid.line[key] = line
  const colour = withiconsBody(withicons.liquid, glass)
  if (colour === undefined) throw new Error(`Withicons Liquid "${glass}" is missing`)
  liquid.colour[key] = colour
  liquid.gloss[key] = gloss
}

// The Liquid glass file, named by its content so a browser may keep it for good; older copies are removed.
const liquidJson = JSON.stringify(liquid)
const liquidFile = `liquid-${createHash('sha256').update(liquidJson).digest('hex').slice(0, 10)}.json`
const iconsDir = join(here, '../lib/icons')
mkdirSync(iconsDir, { recursive: true })
for (const old of readdirSync(iconsDir)) if (/^liquid-[0-9a-f]{10}\.json$/.test(old) && old !== liquidFile) rmSync(join(iconsDir, old))
writeFileSync(join(iconsDir, liquidFile), liquidJson)
writeFileSync(join(iconsDir, 'LICENSE-withicons.txt'), `Liquid glass icons: withicons by Evergrow (https://github.com/withevergrow/withicons), MIT licence:
https://github.com/withevergrow/withicons/blob/main/LICENSE (packaged as @iconify-json/withicons-liquid ${version('@iconify-json/withicons-liquid')}
and @iconify-json/withicons ${version('@iconify-json/withicons')}).
`)

// DSH's own drawing for each meaning, for the DSH pack, outline and fill apart: the glyph named after the meaning
// (brain-outline for brain, not data-outline, which DSH's model control uses), else the first that maps to it.
const dshGlyphs = {}
for (const [glyph, target] of Object.entries(DSH)) {
  const key = target.replace(/^!/, '')
  const kind = target.startsWith('!') ? 'fill' : 'line'
  dshGlyphs[key] ??= {}
  const held = dshGlyphs[key][kind]
  if (held === undefined || (!held.startsWith(`${key}-`) && glyph.startsWith(`${key}-`))) dshGlyphs[key][kind] = glyph
}

const out = `/**
 * Generated by scripts/gen-icons.mjs from @phosphor-icons/core ${version('@phosphor-icons/core')} (MIT, https://phosphoricons.com),
 * @iconify-json/solar ${version('@iconify-json/solar')} (CC BY 4.0, Solar by 480 Design, https://www.figma.com/community/file/1166831539721848736)
 * and, in lib/icons, @iconify-json/withicons-liquid ${version('@iconify-json/withicons-liquid')} with @iconify-json/withicons ${version('@iconify-json/withicons')}
 * (MIT, withicons by Evergrow, https://github.com/withevergrow/withicons).
 * Do not edit by hand; change the maps in the script and run it again.
 * @module
 */

/**
 * Each pack's drawings (inner SVG markup) keyed by \`meaning:variant\`. Phosphor: \`regular\`, \`bold\` and \`fill\` on a
 * 256 grid, filled with currentColor. Solar: \`regular\`, \`bold\` and \`fill\` on a 24 grid, each carrying its own paint
 * (currentColor; regular and bold are lines, fill solid). Liquid glass is not here: it is fetched (ICON_PACK_FILES).
 */
export const ICON_PACK_BODIES = ${JSON.stringify(packs, null, 2)} as const satisfies Record<string, Readonly<Record<string, string>>>

/** DSH product icon glyph to icon meaning; a leading \`!\` selects the fill weight for both DSH weights. */
export const DSH_ICON_MAP: Readonly<Record<string, string>> = ${JSON.stringify(DSH, null, 2)}

/** DSH's own glyph for a meaning (outline and fill), for the DSH pack. */
export const DSH_GLYPHS: Readonly<Record<string, { line?: string; fill?: string }>> = ${JSON.stringify(dshGlyphs, null, 2)}

/** Packs fetched only when chosen: the file in lib/icons, served at vesta-theme/icons/. */
export const ICON_PACK_FILES = { liquid: ${JSON.stringify(liquidFile)} } as const

/**
 * A fetched Liquid glass file: per meaning, the colour drawing (regular and bold; meanings that are only a line have
 * none), the one-colour glossy solid (fill) and the one-colour line.
 */
export interface LiquidPackData {
  colour: Readonly<Record<string, string>>
  gloss: Readonly<Record<string, string>>
  line: Readonly<Record<string, string>>
}

/** Meanings Vesta components may draw, each available in regular, bold and fill in every pack. */
export const KIT_ICON_NAMES = ${JSON.stringify(KIT)} as const
`
writeFileSync(join(here, '../src/client/kit/icons.generated.ts'), out)
console.log(`icons: ${Object.keys(DSH).length} DSH glyphs, ${KIT.length} kit icons, ${meanings.size} meanings; lib/icons/${liquidFile} (${Math.round(liquidJson.length / 1024)} kB)`)
