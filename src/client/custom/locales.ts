/** English copy of the theme's customisation row. */

/** Copy keys of the `vesta-custom` locale namespace. */
export type VestaCustomKey = keyof typeof en

/** English dictionary. */
export const en = {
  'title': 'Your font and mark',
  'hint': 'Kept on this server. Choose one to use it everywhere; the defaults are always here.',
  'font': 'Font',
  'mark': 'Mark',
  'font.system': 'From the font pack',
  'pack.title': 'Font',
  'pack.hint': 'Used for text, headings and code. A font you add below comes first.',
  'pack.plex': 'IBM Plex',
  'pack.fira': 'Fira',
  'pack.geist': 'Geist',
  'pack.system': 'System',
  'pack.specimen': 'Aa',
  'reading.title': 'Answers',
  'reading.serif': 'Serif',
  'reading.sans': 'Sans',
  'reading.hint': 'Answers in a reading serif, or in the same font as the rest of the app.',
  'mark.default': 'Vesta',
  'upload.font': 'Add a font…',
  'upload.mark': 'Add an image…',
  'uploading': 'Adding…',
  'remove': 'Remove {name}',
  'sample': 'The quick brown fox',
  'report': 'Not available here',
  'error.list': 'Your fonts and images could not be loaded.',
} as const
