/** English copy of the empty-chat screen. */

/** Copy keys of the `vesta-hero` locale namespace. */
export type VestaHeroKey = keyof typeof en

/** English dictionary. */
export const en = {
  'greeting.morning': 'Good morning',
  'greeting.afternoon': 'Good afternoon',
  'greeting.evening': 'Good evening',
  'greeting.night': 'Still up?',
  'prompt': 'What can I help with?',
  'cards': 'In motion and recent',
  'kind.running': 'Running',
  'kind.job': 'Background job',
  'kind.task': 'Scheduled',
  'kind.recent': 'Recent',
  'running.sub': 'Working now',
  'job.in': 'In: {chat}',
  'task.once': 'Once',
  'task.repeats': 'Repeats',
  'task.daily': 'Every day',
  'task.weekly': 'Every week',
  'top': 'No folder',
  'untitled': 'Untitled chat',
  'folder.chats': '{count} chats',
  'folder.chat': '1 chat',
} as const
