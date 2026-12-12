/** English copy for the Vesta theme's settings. */

/** Copy keys of the `vesta-theme` locale namespace. */
export type VestaThemeKey = keyof typeof en

/** English dictionary. */
export const en = {
  'appearance.title': 'Appearance',
  'appearance.hint': "System follows your device's light or dark mode, using the dark style you picked last (OLED or Dark).",
  'appearance.system': 'System',
  'appearance.oled': 'OLED',
  'appearance.dark': 'Dark',
  'appearance.light': 'Light',
  'icons.title': 'Icons',
  'icons.hint': 'The icon set drawn everywhere on this harness.',
  'icons.phosphor': 'Phosphor',
  'icons.solar': 'Solar',
  'icons.liquid': 'Liquid',
  'icons.dsh': 'DSH',
  'icons.tint.title': 'Tint',
  'icons.tint.hint': 'Liquid glass in its own colours, or tinted toward the accent colour.',
  'icons.tint.original': 'Original',
  'icons.tint.amber': 'Amber',
  'icons.tint.sunset': 'Sunset',
} as const
