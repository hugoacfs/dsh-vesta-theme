/** English copy of the composer's controls. */

/** Copy keys of the `vesta-composer` locale namespace. */
export type VestaComposerKey = keyof typeof en

/** English dictionary. */
export const en = {
  'access.title': 'Access',
  'access.mode.read-only': 'Read only',
  'access.mode.workspace-write': 'Workspace write',
  'access.mode.danger-full-access': 'Full access',
  'access.mode.auto': 'Automatic review',
  'access.mode.custom': 'Custom',
  'access.label': 'Access: {name}',
  'access.confirmTitle': 'Turn on {name}?',
  'access.confirm': 'This mode lets the agent act beyond its usual limits in this chat. Only turn it on for work you trust.',
  'access.turnOn': 'Turn on',
  'access.failed': 'The access mode could not be changed.',
  'model.title': 'Model',
  'model.label': 'Model: {name}',
  'model.choose': 'Choose a model',
  'model.effort': 'Thinking',
  'model.loading': 'Loading models…',
  'model.failed': 'The model could not be changed.',
  'cancel': 'Cancel',
} as const
