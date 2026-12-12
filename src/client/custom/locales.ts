/** English copy of the theme's customisation row. */

/** Copy keys of the `vesta-custom` locale namespace. */
export type VestaCustomKey = keyof typeof en

/** English dictionary. */
export const en = {
  'title': 'Theme',
  'hint': 'Your own font and mark, kept by this harness. Choose one to use it everywhere; the defaults are always here.',
  'font': 'Font',
  'mark': 'Mark',
  'font.system': 'From the font pack',
  'pack.title': 'Font',
  'pack.hint': 'Fonts for text, titles and code on this harness. A font you add under Theme still comes first.',
  'pack.plex': 'IBM Plex',
  'pack.fira': 'Fira',
  'pack.geist': 'Geist',
  'pack.system': 'System',
  'mark.default': 'Vesta',
  'upload.font': 'Add a font…',
  'upload.mark': 'Add an image…',
  'uploading': 'Adding…',
  'remove': 'Remove {name}',
  'sample': 'The quick brown fox',
  'report': 'Not available on this harness',
  'error.list': 'Your fonts and images could not be loaded.',
} as const
