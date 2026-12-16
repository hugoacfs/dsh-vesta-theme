/**
 * The three Vesta palettes (OLED, Dark, Light) and their mapping onto DSH's
 * `--dsw-*` token names. Each palette is a small set of base colours; every
 * DSH token is derived from those, so all screens and plugin panels share one
 * colour language (THEME-REDESIGN-ARCHITECTURE §4). Every ink is pinned against
 * every ground it can sit on by `tests/palettes.spec.ts` (text 4.5:1, lines,
 * icons and control edges 3:1).
 *
 * The Hearth rules for colour:
 * 1. The accent means "act here" or "she is alive". It is never selection or decoration.
 * 2. Selection is a neutral grey (`selection` for rows, `selected` plus `controlEdge` for segments).
 * 3. Fills use `accent`, text uses `accentText`, lines, icons and focus rings use `accentInk`.
 * 4. A state hue has one meaning; white ink goes on the `*Fill` colours only.
 */
import type { ThemeTokens } from '../dsh.ts'

/** The palettes a harness can show. */
export type PaletteId = 'oled' | 'dark' | 'light'

/** The accent colours a harness can choose: Vesta's amber, or blue (Vesta's info blue, which a native app's Local mode uses). */
export type AccentId = 'amber' | 'blue'

/** The kinds of tool step that have a tinted icon circle. */
export type ToolTintId = 'search' | 'read' | 'edit' | 'run' | 'web' | 'think'

/** One accent's colours for one scheme. */
export interface AccentColours {
  /** Fill, hover fill, accent text, ink on accent fills, soft wash. */
  readonly accent: string
  readonly accentHover: string
  readonly accentText: string
  readonly onAccent: string
  readonly accentSoft: string
  /** The accent for lines, icons and focus rings: 3:1 or better on every ground (the fill itself in dark schemes). */
  readonly accentInk: string
  /** A switch's "on" track: 3:1 against the grounds a row sits on and against the white thumb. */
  readonly switchOn: string
  /**
   * The brand's ember steps either side of the fill (title gradient, mark glow). `ember1` is the bright end of the
   * greeting: in Light the brightest amber that still reaches 3:1 as large text on the canvas, never a brown.
   */
  readonly ember1: string
  readonly ember3: string
  /** Action text on the dark toast Light shows. */
  readonly toastAction: string
}

/** The accents, per scheme. Amber is the theme's own; blue is its info blue, the fill deepened in Light to carry white ink. */
export const ACCENTS: Readonly<Record<AccentId, { readonly dark: AccentColours; readonly light: AccentColours }>> = {
  amber: {
    dark: { accent: '#f39462', accentHover: '#f7a77c', accentText: '#f6a173', onAccent: '#1c1310', accentSoft: 'rgba(243, 148, 98, 0.14)', accentInk: '#f39462', switchOn: '#dd6a30', ember1: '#efbd76', ember3: '#e87350', toastAction: '#f6a173' },
    light: { accent: '#e8743b', accentHover: '#d9662e', accentText: '#984211', onAccent: '#1c1310', accentSoft: 'rgba(232, 116, 59, 0.1)', accentInk: '#c45a22', switchOn: '#c45a22', ember1: '#d6652b', ember3: '#a23627', toastAction: '#f6a173' },
  },
  blue: {
    dark: { accent: '#6cb2ff', accentHover: '#8cc3ff', accentText: '#7dbbff', onAccent: '#0d1a2b', accentSoft: 'rgba(108, 178, 255, 0.14)', accentInk: '#6cb2ff', switchOn: '#3f82e6', ember1: '#a9d3ff', ember3: '#4f8fe0', toastAction: '#7dbbff' },
    light: { accent: '#1a63c4', accentHover: '#1657ad', accentText: '#1a5cb8', onAccent: '#ffffff', accentSoft: 'rgba(26, 99, 196, 0.1)', accentInk: '#1a63c4', switchOn: '#1a63c4', ember1: '#2472d6', ember3: '#123f7a', toastAction: '#7dbbff' },
  },
}

/**
 * Read a saved accent.
 * @param value - the saved value.
 * @returns the accent, amber for anything else.
 */
export function asAccent(value: unknown): AccentId {
  return value === 'blue' ? 'blue' : 'amber'
}

/** Base colours of one palette, with its accent's colours. */
export interface Palette extends AccentColours {
  readonly id: PaletteId
  readonly scheme: 'light' | 'dark'
  /** Desktop sidebar and grouped-list background. */
  readonly sidebar: string
  /** Main background. */
  readonly canvas: string
  /** Cards, composer, list groups. */
  readonly surface: string
  /** Sheets, menus, chips. */
  readonly raised: string
  /** Controls that sit on a surface (composer chips, the add button): the raised colour where it stands out, a light grey in Light, where raised is white. */
  readonly control: string
  /** Pressed and selected fills; inactive send; segmented-control track. */
  readonly fill: string
  /** The selected segment and similar raised selections: lighter than the fill in dark palettes. Carries label 1 and 2 only, and a `controlEdge` ring. */
  readonly selected: string
  /** The selected row (open chat, current item): a neutral, opaque grey that shows on the sidebar, the canvas and a card. */
  readonly selection: string
  /** The edge of a control (field, off switch, segment group, selected segment): 3:1 against every ground a control sits on. */
  readonly controlEdge: string
  /** The hairline edge of every raised surface (card, composer, sheet, menu, field, pill): `--vesta-edge`. */
  readonly edge: string
  /** The 1px top inner highlight of every raised surface, the light catching a machined edge: `--vesta-highlight`. */
  readonly highlight: string
  /** A card's hairline: holds a white card's edge on the Light canvas; nothing in dark schemes, where the grey step does it. */
  readonly cardEdge: string
  /** The desktop sidebar's edge against the canvas: a hairline where the two are the same colour (OLED), nothing elsewhere. */
  readonly sidebarEdge: string
  /** A code block's hairline: with the grey step it holds the block's edge on the canvas and on a card. */
  readonly codeEdge: string
  /** How strongly the accent washes selected text (`--vesta-text-selection`): warm, and every ink stays readable on it. */
  readonly textSelectionAlpha: number
  /** User message bubble (DSH's own neutral bubble token). */
  readonly bubble: string
  /** How strongly the accent tints the user's bubble over the canvas (`--vesta-bubble-user`, an opaque mix): quiet, a large area never reads loud. */
  readonly bubbleUserAlpha: number
  /** Answer text: a shade softer than label 1 for long reading, still 7:1 and up on the canvas and a card. */
  readonly readingInk: string
  /** Fills of the tool-step icon circles: washes over the canvas or a card. Warm neutrals plus quiet honey, clay and olive; the live step uses the accent. */
  readonly toolTints: Readonly<Record<ToolTintId, string>>
  /** Hairline separators and the four border steps. */
  readonly separator: string
  readonly border2: string
  readonly border3: string
  readonly border4: string
  /** Text levels: primary, secondary, tertiary (captions), quaternary (chevrons, decoration and disabled marks: 3:1, never running text). */
  readonly label1: string
  readonly label2: string
  readonly label3: string
  readonly label4: string
  /** States. */
  readonly done: string
  readonly doneSoft: string
  readonly warn: string
  readonly warnSoft: string
  readonly error: string
  readonly errorSoft: string
  readonly info: string
  /** Solid state fills that carry `onFill` ink (swipe actions, destructive buttons, badges). */
  readonly infoFill: string
  readonly warnFill: string
  readonly dangerFill: string
  readonly onFill: string
  /** The inverse surface (toast, tooltip) and its text. */
  readonly inverse: string
  readonly onInverse: string
  /** Hover and pressed washes over any surface: +4% and +8% of the palette's ink, the same on every control. */
  readonly hover: string
  readonly pressed: string
  /** Modal mask. */
  readonly mask: string
  /** Code blocks. */
  readonly code: string
  readonly codeBanner: string
}

const DARK_INK = {
  // Warm ivory inks: the same hue family as the grounds, so text reads as lamplight on wood, not white on grey.
  label1: '#f7f1e8', label2: '#cfc6b9', label3: '#b0a698', label4: '#8a8073',
  ...ACCENTS.amber.dark,
  done: '#4cd480', doneSoft: 'rgba(76, 212, 128, 0.14)', warn: '#f2c94c', warnSoft: 'rgba(242, 201, 76, 0.14)',
  error: '#ff8578', errorSoft: 'rgba(255, 133, 120, 0.12)', info: '#6cb2ff',
  infoFill: '#2f6fd6', warnFill: '#a35f00', dangerFill: '#cf3327', onFill: '#ffffff',
  edge: 'rgba(255, 236, 214, 0.1)', highlight: 'rgba(255, 255, 255, 0.04)',
  controlEdge: '#92887b', cardEdge: 'rgba(255, 236, 214, 0)', sidebarEdge: 'rgba(255, 236, 214, 0)', codeEdge: 'rgba(255, 236, 214, 0.1)',
  textSelectionAlpha: 0.24, bubbleUserAlpha: 0.13,
  separator: 'rgba(255, 236, 214, 0.09)', border2: 'rgba(255, 236, 214, 0.14)', border3: 'rgba(255, 236, 214, 0.2)', border4: 'rgba(255, 236, 214, 0.28)',
  hover: 'rgba(255, 236, 214, 0.04)', pressed: 'rgba(255, 236, 214, 0.08)',
  readingInk: '#e8e0d3',
  // Tool circles: sand for the quiet tools, a breath of honey, clay and olive for search, edit and run. Shibui: the
  // warmth lives in the greys, so each hue is a few steps off sand, never a colour of its own, and none is the accent.
  toolTints: {
    search: 'rgba(216, 186, 134, 0.17)', read: 'rgba(214, 190, 158, 0.16)', edit: 'rgba(214, 164, 146, 0.17)',
    run: 'rgba(194, 188, 142, 0.17)', web: 'rgba(204, 176, 148, 0.16)', think: 'rgba(196, 180, 160, 0.13)',
  },
} as const

/** Dark: espresso and umber. The canvas is roasted brown, the sidebar a shade deeper, each surface a warmer, lighter step. */
export const DARK: Palette = {
  id: 'dark', scheme: 'dark', ...DARK_INK,
  sidebar: '#161310', canvas: '#1c1815', surface: '#28221c', raised: '#302922', control: '#302922', fill: '#3b332b', selected: '#4e453b', bubble: '#2c2620',
  selection: '#352e27', inverse: '#3b332b', onInverse: '#f7f1e8',
  mask: 'rgba(8, 5, 2, 0.58)', code: '#14110e', codeBanner: '#28221c',
}

/** OLED: true black base for OLED screens, with warm near-black surfaces; Dark's text, accent and states. */
export const OLED: Palette = {
  id: 'oled', scheme: 'dark', ...DARK_INK,
  sidebar: '#000000', canvas: '#000000', surface: '#16120e', raised: '#1f1a15', control: '#1f1a15', fill: '#2d2620', selected: '#433a31', bubble: '#1f1a15',
  selection: '#26201a', inverse: '#2d2620', onInverse: '#f7f1e8',
  // The sidebar and the canvas are both black: a hairline parts them.
  sidebarEdge: 'rgba(255, 236, 214, 0.14)',
  mask: 'rgba(0, 0, 0, 0.7)', code: '#0c0a07', codeBanner: '#16120e',
}

/**
 * Light: cream paper canvas a clear step under warm white cards (the same step Dark has), a parchment sidebar, and
 * brown-black inks deep enough to read on the creams as well as on white. The amber fill keeps its fire; lines and
 * icons use the deeper ink.
 */
export const LIGHT: Palette = {
  id: 'light', scheme: 'light',
  sidebar: '#efe8dc', canvas: '#f5efe6', surface: '#fffdf9', raised: '#fffdf9', control: '#ede5d9', fill: '#e9e1d4', selected: '#fffdf9', bubble: '#ede5d8',
  edge: 'rgba(60, 40, 20, 0.1)', highlight: 'rgba(255, 255, 255, 0.7)',
  selection: '#dfd7c9', controlEdge: '#867d70', cardEdge: 'rgba(60, 40, 20, 0.1)', sidebarEdge: 'rgba(60, 40, 20, 0)', codeEdge: 'rgba(60, 40, 20, 0.1)',
  textSelectionAlpha: 0.22, bubbleUserAlpha: 0.13,
  separator: 'rgba(60, 40, 20, 0.09)', border2: 'rgba(60, 40, 20, 0.14)', border3: 'rgba(60, 40, 20, 0.22)', border4: 'rgba(60, 40, 20, 0.32)',
  label1: '#201b15', label2: '#4c443a', label3: '#645b4f', label4: '#80766a',
  ...ACCENTS.amber.light,
  done: '#146c36', doneSoft: 'rgba(20, 108, 54, 0.1)', warn: '#7d5300', warnSoft: 'rgba(125, 83, 0, 0.1)',
  error: '#b3261d', errorSoft: 'rgba(179, 38, 29, 0.1)', info: '#1a5cb8',
  infoFill: '#1a63c4', warnFill: '#8a5c00', dangerFill: '#bf2a20', onFill: '#ffffff',
  inverse: '#2d261f', onInverse: '#f7f1e8',
  // A hover is a light wash, a clear step short of the selected row's grey; a press is deeper than both.
  hover: 'rgba(60, 40, 20, 0.04)', pressed: 'rgba(60, 40, 20, 0.08)',
  // Code sits a clear step under the canvas (and further under a white card), with a hairline.
  mask: 'rgba(30, 20, 10, 0.32)', code: '#e9e2d5', codeBanner: '#e2dacc',
  readingInk: '#2e2720',
  toolTints: {
    search: 'rgba(160, 126, 66, 0.13)', read: 'rgba(120, 96, 64, 0.1)', edit: 'rgba(166, 108, 90, 0.12)',
    run: 'rgba(126, 120, 68, 0.13)', web: 'rgba(140, 110, 78, 0.11)', think: 'rgba(110, 96, 78, 0.08)',
  },
}

/** All palettes by id. */
export const PALETTES: Readonly<Record<PaletteId, Palette>> = { oled: OLED, dark: DARK, light: LIGHT }

/**
 * A palette with another accent.
 * @param p - the palette.
 * @param accent - the accent.
 * @returns the palette, its accent colours replaced (the same object for amber).
 */
export function withAccent(p: Palette, accent: AccentId): Palette {
  return accent === 'amber' ? p : { ...p, ...ACCENTS[accent][p.scheme] }
}

/**
 * A hex colour at an opacity.
 * @param hex - `#rrggbb`.
 * @param alpha - 0 to 1.
 * @returns the `rgba()` colour.
 */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/**
 * One opaque colour painted over another at an opacity.
 * @param top - `#rrggbb`, the colour on top.
 * @param ground - `#rrggbb`, the colour under it.
 * @param alpha - 0 to 1, the top colour's opacity.
 * @returns the opaque `#rrggbb` result.
 */
export function mix(top: string, ground: string, alpha: number): string {
  const channel = (hex: string, i: number): number => Number.parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map(i => Math.round(channel(top, i) * alpha + channel(ground, i) * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`
}

/**
 * The user's message bubble: the accent washed over the canvas, as one opaque colour (so it follows a chosen accent).
 * @param p - the palette.
 * @returns the bubble's fill.
 */
export function bubbleUser(p: Palette): string {
  return mix(p.accent, p.canvas, p.bubbleUserAlpha)
}

/** The system font: San Francisco on Apple devices (Text and Display chosen by size), Inter elsewhere (LOOK-9). */
export const FONT_TEXT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
/** Display stack for large titles. */
export const FONT_DISPLAY = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
/** Reading face for answers: Apple's serif (New York) where it exists, a system serif elsewhere. No download. */
export const FONT_READING = "ui-serif, 'New York', 'Iowan Old Style', Georgia, serif"
/** Code: SF Mono on Apple devices, JetBrains Mono elsewhere. */
export const FONT_CODE = "'SF Mono', ui-monospace, 'JetBrains Mono', Menlo, Consolas, 'Liberation Mono', monospace"

/**
 * Map a palette onto DSH's tokens plus the `--vesta-*` tokens Vesta packages read.
 * Fonts go through DSH's built-in-stack variables so the user's own font lists
 * (Settings, and later the Theme card) still lead them.
 * @param p - the palette.
 * @returns the complete token table for one registered theme.
 */
export function paletteTokens(p: Palette): ThemeTokens {
  // One lift for every floating thing (the composer included): a warm shadow in Light, never a grey one.
  // The hover wash's colour without its alpha.
  const stateInk = `rgb(${(p.hover.match(/\d+/g) ?? []).slice(0, 3).join(', ')})`
  const shadowFloat = p.scheme === 'dark' ? '0 8px 24px rgba(0, 0, 0, 0.3)' : '0 6px 20px rgba(60, 40, 20, 0.1)'
  return {
    // Type and shape.
    '--dsh-font-family-text-default': FONT_TEXT,
    '--dsh-font-family-code-default': FONT_CODE,
    '--vesta-font-display': FONT_DISPLAY,
    '--vesta-font-reading': FONT_READING,
    // Corners: cards and buttons everywhere follow the composer's. A card's corner is the composer bubble's, 16px; a
    // control's is about 30% of its height (10px at 34px). DSH's tokens map onto the same scale: sm and md are its
    // controls and rows, lg and xl its cards, panel its dialogs (the theme's sheets' 22px).
    '--vesta-radius-card': '16px',
    '--vesta-radius-control': '12px',
    '--dsw-radius-xs': '6px',
    '--dsw-radius-sm': '10px',
    '--dsw-radius-md': '12px',
    '--dsw-radius-lg': '16px',
    '--dsw-radius-xl': '16px',
    '--dsw-radius-panel': '22px',
    // Motion: an iOS-like curve for sheets, navigation and presses; off under reduce motion (component CSS).
    '--vesta-ease-spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
    '--vesta-duration-fast': '120ms',
    '--vesta-duration': '200ms',
    '--vesta-duration-slow': '320ms',

    // ── Hearth foundation: one scale for type, space, radius, icons,
    // elevation, layers and motion. Components use these names only; raw px, durations and curves outside this file
    // are being retired.
    '--vesta-font-rounded': `ui-rounded, 'SF Pro Rounded', ${FONT_DISPLAY}`,
    // Type, set by hand: size / line height / weight / tracking per role. Every line height
    // lands on the 4px grid. Only weights 400, 500, 600, and 700 for display and title-1.
    '--vesta-fs-display': '34px', '--vesta-lh-display': '40px', '--vesta-fw-display': '700', '--vesta-tr-display': '-0.022em',
    '--vesta-fs-title-1': '28px', '--vesta-lh-title-1': '36px', '--vesta-fw-title-1': '700', '--vesta-tr-title-1': '-0.02em',
    // The desktop greeting, title-1's large cut.
    '--vesta-fs-greeting': '48px', '--vesta-lh-greeting': '56px',
    '--vesta-fs-title-2': '22px', '--vesta-lh-title-2': '28px', '--vesta-fw-title-2': '600', '--vesta-tr-title-2': '-0.012em',
    '--vesta-fs-headline': '17px', '--vesta-lh-headline': '24px', '--vesta-fw-headline': '600', '--vesta-tr-headline': '-0.004em',
    // Body: 17/24 is phone chrome; desktop chrome uses the callout pair, 15/20 (`--vesta-fs-body-desktop` names it).
    '--vesta-fs-body': '17px', '--vesta-lh-body': '24px', '--vesta-fw-body': '400', '--vesta-tr-body': '0em',
    '--vesta-fs-body-desktop': '15px', '--vesta-lh-body-desktop': '20px',
    // Chrome body, whichever applies: 15/20 with a mouse, 17/24 on touch (theme.css sets the two `-device` properties on
    // a coarse pointer). Rows, menus, sheets and toasts read this pair.
    '--vesta-fs-chrome': 'var(--vesta-fs-chrome-device, 15px)', '--vesta-lh-chrome': 'var(--vesta-lh-chrome-device, 20px)',
    '--vesta-fs-callout': '15px', '--vesta-lh-callout': '20px',
    '--vesta-fs-subhead': '13px', '--vesta-lh-subhead': '16px', '--vesta-fw-subhead': '500', '--vesta-tr-subhead': '0em',
    '--vesta-fs-caption': '12px', '--vesta-lh-caption': '16px', '--vesta-fw-caption': '400', '--vesta-tr-caption': '0.01em',
    // Overline: uppercase section captions (set `text-transform: uppercase` with it).
    '--vesta-fs-overline': '11px', '--vesta-lh-overline': '16px', '--vesta-fw-overline': '600', '--vesta-tr-overline': '0.08em',
    // Not a role of the table; kept for the sheets that still read it (19/24, 600, title-2's tracking).
    '--vesta-fs-title-3': '19px', '--vesta-lh-title-3': '24px',
    // The weights by name.
    '--vesta-fw-regular': '400', '--vesta-fw-medium': '500', '--vesta-fw-semibold': '600', '--vesta-fw-bold': '700',
    // Space: a 4pt grid.
    '--vesta-space-2': '2px', '--vesta-space-4': '4px', '--vesta-space-6': '6px', '--vesta-space-8': '8px',
    '--vesta-space-12': '12px', '--vesta-space-16': '16px', '--vesta-space-20': '20px', '--vesta-space-24': '24px',
    '--vesta-space-32': '32px', '--vesta-space-40': '40px', '--vesta-space-48': '48px', '--vesta-space-64': '64px',
    // Radius: inner = outer - inset (derive with calc, never a new value).
    '--vesta-radius-xs': '4px', '--vesta-radius-sm': '8px', '--vesta-radius-md': '12px',
    '--vesta-radius-lg': '16px', '--vesta-radius-xl': '22px', '--vesta-radius-2xl': '24px', '--vesta-radius-full': '999px',
    // Every menu, picker and sheet, popover or bottom sheet, has this one corner; its rows sit 4
    // inside, so theirs is radius-md.
    '--vesta-radius-menu': '16px',
    // Icons.
    '--vesta-icon-12': '12px', '--vesta-icon-16': '16px', '--vesta-icon-20': '20px', '--vesta-icon-24': '24px',
    // Control heights (§1): 28 dense inline, 32 desktop controls, 36 desktop rows and pills, 44 every touch target and
    // phone row. Nothing else; `tests/kit-heights.spec.ts` holds the kit to them.
    '--vesta-h-28': '28px', '--vesta-h-32': '32px', '--vesta-h-36': '36px', '--vesta-h-44': '44px',
    // Touch target: the 44 height under its older name.
    '--vesta-target': '44px',
    // One column: the conversation, the composer card and the home content share this width and one left edge.
    '--vesta-column': '720px',
    // The sidebar's two lines: every icon centres on the first, every text starts on the second (from its inner left edge).
    '--vesta-sidebar-icon-x': '24px', '--vesta-sidebar-text-x': '48px',
    // Line is the signature (§3). A hairline is one device pixel: theme.css sets `--vesta-hairline-device` to 0.5px on a
    // 2x screen; 1px where it is not set (and on pages that only read the exported tokens).
    '--vesta-hairline': 'var(--vesta-hairline-device, 1px)',
    '--vesta-edge': p.edge,
    '--vesta-highlight': p.highlight,
    // The finish of every raised surface: the hairline edge plus the 1px top inner highlight, drawn inset so it never
    // shifts layout. `box-shadow: var(--vesta-finish)`, or `var(--vesta-finish), var(--vesta-shadow-float|menu|sheet)`
    // for a surface that floats.
    '--vesta-finish': `inset 0 0 0 var(--vesta-hairline-device, 1px) ${p.edge}, inset 0 1px 0 ${p.highlight}`,
    // States, identical everywhere (§4): hover is `--vesta-hover` (+4%) over 120ms; pressed is `--vesta-pressed` (+8%)
    // and, on buttons and pills only, this scale, over 80ms; disabled is this opacity with no hover.
    // The ink of those washes, opaque, for controls that have a fill of their own: hover is
    // `color-mix(in srgb, var(--vesta-state-ink) 4%, <fill>)`, pressed 8% (the same result as the wash over the fill,
    // and `background-color` can then ease). An open control (its menu or sheet is showing) holds the pressed wash.
    '--vesta-state-ink': stateInk,
    '--vesta-open': p.pressed,
    '--vesta-press-scale': '0.98',
    '--vesta-disabled-opacity': '0.4',
    // Keyboard focus: `outline: var(--vesta-focus-width) solid var(--vesta-focus); outline-offset: var(--vesta-focus-offset)`.
    '--vesta-focus-width': '2px', '--vesta-focus-offset': '2px',
    // A text field's focus (search, rename, the composer): a 1px accent hairline and a soft 3px glow, never a heavy ring.
    '--vesta-field-focus': `inset 0 0 0 1px ${p.accentInk}, 0 0 0 3px ${withAlpha(p.accent, 0.2)}`,
    // Elevation: depth comes from grey steps; one shadow scale (float, menu, sheet) and nothing else casts a shadow.
    '--vesta-shadow-float': shadowFloat,
    '--vesta-shadow-menu': p.scheme === 'dark' ? '0 12px 32px rgba(0, 0, 0, 0.4)' : '0 10px 28px rgba(60, 40, 20, 0.13)',
    '--vesta-shadow-sheet': p.scheme === 'dark' ? '0 -8px 40px rgba(0, 0, 0, 0.5)' : '0 -6px 32px rgba(60, 40, 20, 0.15)',
    // Layers.
    '--vesta-z-sticky': '10', '--vesta-z-float': '50', '--vesta-z-menu': '100', '--vesta-z-sheet': '1000', '--vesta-z-toast': '1100',
    // Motion, exact (§7): durations 80 / 120 / 200 / 320 only (press, fast, base, slow; also by number), one standard
    // curve for everything but sheets (the spring). `linger` is the one looping live element's period, not a transition.
    '--vesta-dur-press': '80ms', '--vesta-dur-fast': '120ms', '--vesta-dur-base': '200ms', '--vesta-dur-slow': '320ms',
    '--vesta-dur-80': '80ms', '--vesta-dur-120': '120ms', '--vesta-dur-200': '200ms', '--vesta-dur-320': '320ms',
    '--vesta-dur-linger': '800ms',
    '--vesta-ease-standard': 'cubic-bezier(0.2, 0, 0, 1)',
    '--vesta-ease-exit': 'cubic-bezier(0.4, 0, 1, 1)',
    // Accent ink: the accent for lines, icons and focus rings (3:1 and up on every ground); the fill itself on dark.
    '--vesta-accent-ink': p.accentInk,
    // The one focus ring colour (2px outline, 2px offset).
    '--vesta-focus': p.accentInk,
    // The pilot light: Vesta's one state dot (ready, working, listening, unread). A state mark, so it uses the ink.
    '--vesta-pilot': p.accentInk,
    '--vesta-pilot-glow': withAlpha(p.accent, p.scheme === 'dark' ? 0.45 : 0.35),
    // Selection is neutral: amber means act here or she is alive, never "this row is selected".
    '--vesta-selection': p.selection,
    // Selected text: a warm wash of the accent under the text, which keeps its own ink (never the browser's blue).
    '--vesta-text-selection': withAlpha(p.accent, p.textSelectionAlpha),
    // Control edges (fields, segment groups, the selected segment's ring) and the switch: 3:1 against their grounds.
    '--vesta-control-edge': p.controlEdge,
    '--vesta-switch-off': p.controlEdge,
    '--vesta-switch-on': p.switchOn,
    '--vesta-switch-thumb': p.onFill,
    // A card's hairline (Light only; transparent in dark schemes): `box-shadow: 0 0 0 1px var(--vesta-card-edge)`.
    '--vesta-card-edge': p.cardEdge,
    // The desktop sidebar's inner edge (a 1px line, OLED only) and a code block's hairline (`box-shadow: 0 0 0 1px …`).
    '--vesta-sidebar-edge': p.sidebarEdge,
    '--vesta-code-edge': p.codeEdge,
    // The composer's focus corner marks at rest: a quiet neutral, so the pilot light stays the one warm mark.
    '--vesta-composer-corner': p.label4,
    // Solid state fills with their ink (swipe actions, destructive buttons): never white ink on the plain state hues.
    '--vesta-info-fill': p.infoFill,
    '--vesta-warn-fill': p.warnFill,
    '--vesta-danger-fill': p.dangerFill,
    '--vesta-on-fill': p.onFill,
    // The inverse surface (toast, tooltip).
    '--vesta-inverse': p.inverse,
    '--vesta-on-inverse': p.onInverse,

    // Vesta semantic tokens (the kit, conversation, shell and brand packages read these).
    '--vesta-sidebar': p.sidebar,
    '--vesta-canvas': p.canvas,
    '--vesta-surface': p.surface,
    '--vesta-raised': p.raised,
    // A sheet's ground. Dark schemes: the raised grey, its grouped lists a step darker. Light: the cream canvas, so the
    // white group cards inside show (raised and surface are the same white there).
    '--vesta-sheet': p.scheme === 'dark' ? p.raised : p.canvas,
    // The one scrollbar (theme.css): a quiet thumb, a clearer one under the pointer.
    '--vesta-scrollbar': p.border4,
    '--vesta-scrollbar-hover': p.label4,
    '--vesta-fill': p.fill,
    '--vesta-selected': p.selected,
    '--vesta-control': p.control,
    '--vesta-bubble': p.bubble,
    // The user's message: an amber-tinted bubble with primary ink (links, captions and the focus ring hold on it too).
    '--vesta-bubble-user': bubbleUser(p),
    '--vesta-on-bubble-user': p.label1,
    // Answer text, for long reading in the reading face.
    '--vesta-reading-ink': p.readingInk,
    // Tool-step icon circles (the icon inside is label 2; the live step uses the accent wash and ink instead).
    '--vesta-tool-tint-search': p.toolTints.search,
    '--vesta-tool-tint-read': p.toolTints.read,
    '--vesta-tool-tint-edit': p.toolTints.edit,
    '--vesta-tool-tint-run': p.toolTints.run,
    '--vesta-tool-tint-web': p.toolTints.web,
    '--vesta-tool-tint-think': p.toolTints.think,
    '--vesta-separator': p.separator,
    '--vesta-label-1': p.label1,
    '--vesta-label-2': p.label2,
    '--vesta-label-3': p.label3,
    '--vesta-label-4': p.label4,
    '--vesta-accent': p.accent,
    '--vesta-accent-hover': p.accentHover,
    '--vesta-accent-text': p.accentText,
    '--vesta-on-accent': p.onAccent,
    '--vesta-accent-soft': p.accentSoft,
    '--vesta-done': p.done,
    '--vesta-done-soft': p.doneSoft,
    '--vesta-warn': p.warn,
    '--vesta-warn-soft': p.warnSoft,
    '--vesta-error': p.error,
    '--vesta-error-soft': p.errorSoft,
    '--vesta-info': p.info,
    '--vesta-hover': p.hover,
    '--vesta-pressed': p.pressed,
    // Brand tokens kept for ui-vesta-brand: the ember steps follow the accent.
    '--vesta-ember-1': p.ember1,
    '--vesta-ember-2': p.accent,
    '--vesta-ember-3': p.ember3,
    '--vesta-ember-gradient': p.scheme === 'dark'
      ? `linear-gradient(115deg, ${p.label1} 20%, ${p.ember1} 62%, ${p.accent} 88%)`
      // Light: the ink turns to fire within a letter or two and ends on the bright ember, so no word sits in the brown
      // between.
      : `linear-gradient(115deg, ${p.label1} 30%, ${p.accentInk} 48%, ${p.ember1} 100%)`,
    '--vesta-glow': p.accentSoft,
    // A floating surface's edge and lift (the composer): a hairline that holds the edge on the canvas, and a soft
    // shadow under it, lighter in Light.
    // (the older name of `--vesta-edge`)
    '--vesta-float-edge': p.edge,
    // Within the 32px under the composer (offset plus blur), so the window's bottom edge does not cut it.
    '--vesta-float-lift': shadowFloat,

    // Grounds and surfaces.
    '--dsw-alias-bg-base': p.canvas,
    '--dsw-alias-bg-layer-1': p.surface,
    '--dsw-alias-bg-layer-2': p.surface,
    '--dsw-alias-bg-layer-3': p.raised,
    '--dsw-alias-bg-overlay': p.raised,
    '--dsw-menu-surface-fill': p.raised,
    '--dsw-alias-menu-group-header-fill': p.raised,
    '--dsw-specific-menu': p.raised,
    '--dsw-alias-bg-module-platform': p.surface,
    '--dsw-alias-bg-multi-select': p.selection,
    '--dsw-alias-bg-skeleton': p.hover,
    '--dsw-alias-bg-mask-drop': p.mask,
    '--dsw-specific-sidebar-fill': p.sidebar,
    // Selection is neutral in DSH's own lists too.
    '--dsw-specific-sidebar-nav-item-active': p.selection,
    '--dsw-specific-sidebar-nav-item-active-accent': p.selection,
    '--dsw-specific-sidebar-nav-item-hover': p.hover,
    '--dsw-specific-input-major': p.surface,
    '--dsw-specific-login-input': p.surface,
    '--dsw-specific-selector': p.raised,
    '--dsw-specific-tip': p.surface,
    '--dsw-specific-bubble': p.bubble,
    '--dsw-specific-bubble-highlight': p.accentSoft,
    '--dsw-alias-card-fill': p.surface,
    '--dsw-alias-card-fill-hover': p.raised,
    '--dsw-alias-card-tile-fill': p.raised,
    '--dsw-alias-settings-card-fill': p.surface,
    '--dsw-alias-settings-card-stroke': p.scheme === 'dark' ? p.separator : p.cardEdge,
    '--dsw-alias-toast-bg': p.inverse,
    '--dsw-alias-toast-label': p.onInverse,
    '--dsw-alias-toast-action': p.toastAction,
    '--dsw-alias-tooltip-bg': p.inverse,
    '--dsw-alias-hovercard-bg': p.scheme === 'dark' ? p.raised : p.inverse,

    // Borders.
    '--dsw-alias-border-l1': p.separator,
    '--dsw-alias-border-l2': p.border2,
    '--dsw-alias-border-l2-darkmode-thin': p.border2,
    '--dsw-alias-border-l3': p.border3,
    '--dsw-alias-border-l4': p.border4,
    '--dsw-alias-border-inverted': p.separator,
    '--dsw-alias-border-inverted2': p.border2,
    // A selected option's border is neutral and strong.
    '--dsw-alias-border-selected': p.label1,

    // Text.
    '--dsw-alias-label-primary': p.label1,
    '--dsw-alias-label-primary-dimmed': p.label2,
    '--dsw-alias-label-primary-bluish': p.label1,
    '--dsw-alias-label-primary-foreground': p.onAccent,
    '--dsw-alias-label-primary-inverted': p.scheme === 'dark' ? LIGHT.label1 : DARK.label1,
    '--dsw-alias-label-on-color': p.onAccent,
    '--dsw-alias-label-secondary': p.label2,
    '--dsw-alias-label-tertiary': p.label3,
    '--dsw-alias-label-caption': p.label3,
    '--dsw-alias-label-dimmed': p.label3,
    '--dsw-alias-brand-text': p.label1,
    '--dsw-alias-link': p.accentText,
    '--dsw-alias-menu-icon': p.label2,
    '--dsw-focus-ring-color': p.accentInk,

    // Accent and buttons.
    '--dsw-alias-brand-primary': p.accent,
    '--dsw-alias-brand-primary-invert': p.accent,
    '--dsw-alias-brand-primary-new-colorprimary-new-color': p.accent,
    '--dsw-alias-button-primary-fill': p.accent,
    '--dsw-alias-button-primary-hover': p.accentHover,
    '--dsw-alias-button-primary-dimmed': p.accentSoft,
    '--dsw-alias-button-contrast-fill': p.label1,
    '--dsw-alias-button-elevated-fill': p.raised,
    '--dsw-alias-button-floating-fill': p.surface,
    '--dsw-alias-button-floating-hover': p.raised,
    '--dsw-alias-button-ghost-active-border': p.border4,
    '--dsw-alias-button-ghost-active-fill': p.fill,
    '--dsw-alias-button-ghost-active-hover': p.pressed,
    '--dsw-alias-button-info-fill': p.accent,
    '--dsw-alias-button-info-hover': p.accentHover,
    '--dsw-alias-interactive-bg-hover': p.hover,
    '--dsw-alias-interactive-bg-active': p.pressed,
    '--dsw-alias-interactive-bg-hover-accent': p.accentSoft,
    '--dsw-alias-interactive-bg-hover-solid': p.raised,
    '--dsw-alias-interactive-bg-hover-danger': p.errorSoft,
    '--dsw-alias-switch-thumb': p.onFill,

    // Markdown and code.
    '--dsw-alias-markdown-code-block': p.code,
    '--dsw-alias-markdown-code-block-banner': p.codeBanner,
    '--dsw-alias-markdown-inline-code': p.fill,
    '--dsw-alias-markdown-citation': p.fill,
    '--dsw-alias-markdown-code-segment-selected': p.raised,
    '--dsw-alias-markdown-code-segment-unselected': p.surface,
    '--dsw-alias-markdown-placeholder': p.surface,
    '--dsw-alias-markdown-tag': p.fill,
    '--dsw-alias-scrollbar-bg-l1': p.border3,
    '--dsw-alias-scrollbar-bg-l2': p.border4,
    '--dsw-alias-scrollbar-hover-l1': p.label4,
    '--dsw-alias-scrollbar-hover-l2': p.label3,

    // States.
    '--dsw-alias-state-business-primary': p.accent,
    '--dsw-alias-state-business-tertiary': p.accentSoft,
    '--dsw-alias-state-error-primary': p.error,
    '--dsw-alias-state-error-secondary': p.error,
    '--dsw-alias-state-success-primary': p.done,
    '--dsw-alias-state-success-secondary': p.done,
    '--dsw-alias-state-success-tertiary': p.doneSoft,
    '--dsw-alias-state-warn-primary': p.warn,
    '--dsw-alias-state-warn-secondary': p.warn,
    '--dsw-alias-state-warn-tertiary': p.warnSoft,
    '--dsw-alias-state-warn-label': p.warn,
    '--dsw-alias-state-idle-primary': p.label3,
  }
}
