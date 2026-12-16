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
  'now': 'Now',
  'continue': 'Continue',
  'starters': 'Suggestions',
  'starter.1': 'Plan my day',
  'starter.2': 'Draft a message',
  'starter.3': 'Summarise a document',
  'starter.4': 'Brainstorm ideas',
  'starter.1.description': 'Priorities and a realistic order',
  'starter.2.description': 'An email or a reply, in your voice',
  'starter.3.description': 'The key points of a file or page',
  'starter.4.description': 'Fresh angles on anything',
  'kind.running': 'Running',
  'kind.job': 'Background job',
  'kind.task': 'Scheduled',
  'kind.recent': 'Continue',
  'job.in': 'In: {chat}',
  'task.once': 'Once',
  'task.repeats': 'Repeats',
  'task.daily': 'Every day',
  'task.weekly': 'Every week',
  'top': 'No folder',
  'untitled': 'New chat',
  'folder.chats': '{count} chats',
  'folder.chat': '1 chat',
} as const
