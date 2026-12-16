/** English copy of the composer's menus and attachments. */

/** Copy keys of the `vesta-composer-add` locale namespace. */
export type VestaAddKey = keyof typeof en

/** English dictionary. */
export const en = {
  'add.title': 'Add',
  'add.attach': 'Attach files',
  'add.attach.pointer': 'Or drop them on the chat, or paste',
  'add.attach.touch': 'Photos, the camera or any file',
  'add.search': 'Search commands',
  'add.commands': 'Commands',
  'add.loading': 'Loading commands…',
  'add.noMatch': 'No command matches “{query}”.',
  'menu.suggestions': 'Suggestions',
  'menu.path': 'Folder path',
  'menu.openFolder': 'Open {name}',
  'menu.loading': 'Loading…',
  'menu.keys.move': 'Move',
  'menu.keys.pick': 'Choose',
  'menu.keys.open': 'Open folder',
  'menu.keys.close': 'Close',
  'files.group': 'Attached files',
  'files.remove': 'Remove {name}',
  'files.open': 'View {name}',
  'files.retry': 'Try {name} again',
  'files.uploading': 'Uploading…',
  'files.uploadingPercent': 'Uploading {percent}%',
  'files.failed': 'Upload failed · Try again',
  'files.image': 'Image',
  'files.file': 'File',
  'files.preview': 'Preview',
  'files.close': 'Close',
  'drop.title': 'Drop to attach',
  'drop.limits': 'Up to {count} images, {size} each',
  'drop.blocked': 'Files cannot be added right now',
} as const
