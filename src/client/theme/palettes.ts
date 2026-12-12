/**
 * The three Vesta palettes (OLED, Dark, Light) and their mapping onto DSH's
 * `--dsw-*` token names. Each palette is a small set of base colours; every
 * DSH token is derived from those, so all screens and plugin panels share one
 * colour language (THEME-REDESIGN-ARCHITECTURE §4). Contrast of every text
 * colour against every surface is pinned by `tests/palettes.spec.ts`.
 */
import type { ThemeTokens } from '../dsh.ts'

/** The palettes a harness can show. */
export type PaletteId = 'oled' | 'dark' | 'light'

/** The accent colours a harness can choose: Vesta's amber, or blue (Vesta's info blue, which a native app's Local mode uses). */
export type AccentId = 'amber' | 'blue'

/** One accent's colours for one scheme. */
export interface AccentColours {
  /** Fill, hover fill, accent text, ink on accent fills, soft wash. */
  readonly accent: string
  readonly accentHover: string
  readonly accentText: string
  readonly onAccent: string
  readonly accentSoft: string
  /** The brand's ember steps either side of the fill (title gradient, mark glow). */
  readonly ember1: string
  readonly ember3: string
  /** Action text on the dark toast Light shows. */
  readonly toastAction: string
}

/** The accents, per scheme. Amber is the theme's own; blue is its info blue, the fill deepened in Light to carry white ink. */
export const ACCENTS: Readonly<Record<AccentId, { readonly dark: AccentColours; readonly light: AccentColours }>> = {
  amber: {
    dark: { accent: '#f39462', accentHover: '#f7a77c', accentText: '#f6a173', onAccent: '#1c1310', accentSoft: 'rgba(243, 148, 98, 0.14)', ember1: '#efbd76', ember3: '#e87350', toastAction: '#f6a173' },
    light: { accent: '#e8743b', accentHover: '#d9662e', accentText: '#ad4c1b', onAccent: '#1c1310', accentSoft: 'rgba(232, 116, 59, 0.12)', ember1: '#93501f', ember3: '#a23627', toastAction: '#f6a173' },
  },
  blue: {
    dark: { accent: '#6cb2ff', accentHover: '#8cc3ff', accentText: '#7dbbff', onAccent: '#0d1a2b', accentSoft: 'rgba(108, 178, 255, 0.14)', ember1: '#a9d3ff', ember3: '#4f8fe0', toastAction: '#7dbbff' },
    light: { accent: '#1a63c4', accentHover: '#1657ad', accentText: '#1a63c4', onAccent: '#ffffff', accentSoft: 'rgba(26, 99, 196, 0.1)', ember1: '#1d4f8f', ember3: '#123f7a', toastAction: '#7dbbff' },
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
  /** The selected segment and similar raised selections: lighter than the fill in dark palettes. */
  readonly selected: string
  /** User message bubble. */
  readonly bubble: string
  /** Hairline separators and the four border steps. */
  readonly separator: string
  readonly border2: string
  readonly border3: string
  readonly border4: string
  /** Text levels: primary, secondary, tertiary (captions), quaternary (decoration only). */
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
  /** Hover and pressed washes over any surface. */
  readonly hover: string
  readonly pressed: string
  /** Modal mask. */
  readonly mask: string
  /** Code blocks. */
  readonly code: string
  readonly codeBanner: string
}

const DARK_INK = {
  label1: '#f4f4f6', label2: '#c1c1c8', label3: '#9d9da5', label4: '#6e6e75',
  ...ACCENTS.amber.dark,
  done: '#4cd480', doneSoft: 'rgba(76, 212, 128, 0.14)', warn: '#f2c94c', warnSoft: 'rgba(242, 201, 76, 0.14)',
  error: '#ff6b5e', errorSoft: 'rgba(255, 107, 94, 0.14)', info: '#6cb2ff',
  separator: 'rgba(255, 255, 255, 0.09)', border2: 'rgba(255, 255, 255, 0.14)', border3: 'rgba(255, 255, 255, 0.2)', border4: 'rgba(255, 255, 255, 0.28)',
  hover: 'rgba(255, 255, 255, 0.06)', pressed: 'rgba(255, 255, 255, 0.11)',
} as const

/** Dark uses neutral grey surfaces. */
export const DARK: Palette = {
  id: 'dark', scheme: 'dark', ...DARK_INK,
  sidebar: '#18181a', canvas: '#1e1e20', surface: '#28282b', raised: '#303034', control: '#303034', fill: '#3a3a3f', selected: '#57575e', bubble: '#2c2c30',
  mask: 'rgba(0, 0, 0, 0.55)', code: '#18181a', codeBanner: '#28282b',
}

/** OLED: true black base for OLED screens; Dark's text, accent and states. */
export const OLED: Palette = {
  id: 'oled', scheme: 'dark', ...DARK_INK,
  sidebar: '#000000', canvas: '#000000', surface: '#141416', raised: '#1c1c1f', control: '#1c1c1f', fill: '#2a2a2e', selected: '#4a4a50', bubble: '#1c1c1f',
  mask: 'rgba(0, 0, 0, 0.7)', code: '#0e0e10', codeBanner: '#141416',
}

/** Light: near-white canvas, white surfaces, deeper amber for text. */
export const LIGHT: Palette = {
  id: 'light', scheme: 'light',
  sidebar: '#f2f2f4', canvas: '#fafafb', surface: '#ffffff', raised: '#ffffff', control: '#f0f0f3', fill: '#ebebee', selected: '#ffffff', bubble: '#eeeef1',
  separator: 'rgba(0, 0, 0, 0.08)', border2: 'rgba(0, 0, 0, 0.12)', border3: 'rgba(0, 0, 0, 0.18)', border4: 'rgba(0, 0, 0, 0.26)',
  label1: '#1c1c1f', label2: '#4a4a52', label3: '#6a6a72', label4: '#a3a3aa',
  ...ACCENTS.amber.light,
  done: '#18793f', doneSoft: 'rgba(24, 121, 63, 0.1)', warn: '#8a5f00', warnSoft: 'rgba(138, 95, 0, 0.1)',
  error: '#c22d24', errorSoft: 'rgba(194, 45, 36, 0.1)', info: '#1a63c4',
  hover: 'rgba(0, 0, 0, 0.04)', pressed: 'rgba(0, 0, 0, 0.08)',
  mask: 'rgba(0, 0, 0, 0.3)', code: '#f2f2f4', codeBanner: '#ebebee',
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

/** The system font: San Francisco on Apple devices (Text and Display chosen by size), Inter elsewhere. */
export const FONT_TEXT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
/** Display stack for large titles. */
export const FONT_DISPLAY = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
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
  return {
    // Type and shape.
    '--dsh-font-family-text-default': FONT_TEXT,
    '--dsh-font-family-code-default': FONT_CODE,
    '--vesta-font-display': FONT_DISPLAY,
    // Corners: a card's corner is the composer bubble's, 16px; a control's is about 30% of its height (10px at
    // 34px). DSH's tokens map onto the same scale: sm and md are its controls and rows, lg and xl its cards, panel its
    // dialogs (the theme's sheets' 22px).
    '--vesta-radius-card': '16px',
    '--vesta-radius-control': '10px',
    '--dsw-radius-xs': '6px',
    '--dsw-radius-sm': '10px',
    '--dsw-radius-md': '12px',
    '--dsw-radius-lg': '16px',
    '--dsw-radius-xl': '16px',
    '--dsw-radius-panel': '22px',
    // Motion: an iOS-like curve for sheets, navigation and presses; off under reduce motion (component CSS).
    '--vesta-ease-spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
    '--vesta-duration-fast': '0.15s',
    '--vesta-duration': '0.3s',
    '--vesta-duration-slow': '0.38s',

    // Vesta semantic tokens (the kit, conversation, shell and brand packages read these).
    '--vesta-sidebar': p.sidebar,
    '--vesta-canvas': p.canvas,
    '--vesta-surface': p.surface,
    '--vesta-raised': p.raised,
    '--vesta-fill': p.fill,
    '--vesta-selected': p.selected,
    '--vesta-control': p.control,
    '--vesta-bubble': p.bubble,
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
      : `linear-gradient(115deg, ${p.label1} 20%, ${p.ember1} 70%, ${p.accentText} 100%)`,
    '--vesta-glow': p.accentSoft,
    // A floating surface's edge and lift: a hairline that
    // holds the edge on the canvas, and a soft shadow under it, lighter in Light.
    '--vesta-float-edge': p.scheme === 'dark' ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)',
    // Within the 32px under the composer (offset plus blur), so the window's bottom edge does not cut it in the macOS app.
    '--vesta-float-lift': p.scheme === 'dark' ? '0 8px 24px rgba(0, 0, 0, 0.28)' : '0 6px 20px rgba(0, 0, 0, 0.08)',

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
    '--dsw-alias-bg-multi-select': p.fill,
    '--dsw-alias-bg-skeleton': p.hover,
    '--dsw-alias-bg-mask-drop': p.mask,
    '--dsw-specific-sidebar-fill': p.sidebar,
    '--dsw-specific-sidebar-nav-item-active': p.surface,
    '--dsw-specific-sidebar-nav-item-active-accent': p.accentSoft,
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
    '--dsw-alias-settings-card-stroke': p.separator,
    '--dsw-alias-toast-bg': p.scheme === 'dark' ? p.fill : '#2b2b2e',
    '--dsw-alias-toast-label': p.scheme === 'dark' ? p.label1 : '#f4f4f6',
    '--dsw-alias-toast-action': p.scheme === 'dark' ? p.accentText : p.toastAction,
    '--dsw-alias-tooltip-bg': p.scheme === 'dark' ? p.fill : '#2b2b2e',
    '--dsw-alias-hovercard-bg': p.scheme === 'dark' ? p.raised : '#2b2b2e',

    // Borders.
    '--dsw-alias-border-l1': p.separator,
    '--dsw-alias-border-l2': p.border2,
    '--dsw-alias-border-l2-darkmode-thin': p.border2,
    '--dsw-alias-border-l3': p.border3,
    '--dsw-alias-border-l4': p.border4,
    '--dsw-alias-border-inverted': p.separator,
    '--dsw-alias-border-inverted2': p.border2,
    '--dsw-alias-border-selected': p.accent,

    // Text.
    '--dsw-alias-label-primary': p.label1,
    '--dsw-alias-label-primary-dimmed': p.label2,
    '--dsw-alias-label-primary-bluish': p.label1,
    '--dsw-alias-label-primary-foreground': p.onAccent,
    '--dsw-alias-label-primary-inverted': p.scheme === 'dark' ? '#1c1c1f' : '#f4f4f6',
    '--dsw-alias-label-on-color': p.onAccent,
    '--dsw-alias-label-secondary': p.label2,
    '--dsw-alias-label-tertiary': p.label3,
    '--dsw-alias-label-caption': p.label3,
    '--dsw-alias-label-dimmed': p.label3,
    '--dsw-alias-brand-text': p.label1,
    '--dsw-alias-link': p.accentText,
    '--dsw-alias-menu-icon': p.label2,
    '--dsw-focus-ring-color': p.scheme === 'dark' ? p.accent : p.accentText,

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
    '--dsw-alias-switch-thumb': '#ffffff',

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
