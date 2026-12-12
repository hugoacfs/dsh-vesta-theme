/** English copy of the Vesta conversation look. */

/** Copy keys of the `vesta-conversation` locale namespace. */
export type VestaConversationKey = keyof typeof en

/** English dictionary. */
export const en = {
  'turn.done': 'Done',
  'turn.failed': 'Stopped by an error',
  'turn.stopped': 'Stopped',
  'summary.thought': 'Thought it through',
  'summary.tool': 'Used 1 tool',
  'summary.tools': 'Used {tools} tools',
  'summary.helper': 'Asked 1 helper',
  'summary.helpers': 'Asked {helpers} helpers',
  'summary.toolsHelpers': 'Used tools and helpers',
  'summary.failed': 'Stopped by an error',
  'summary.stopped': 'Stopped',
  'live.writing': 'Writing the reply · {count} words',
  'live.for': 'for {time}',
  'live.speed': '~{rate} tok/s',
  'capabilities.title': 'Capabilities in this conversation',
  'capabilities.working': 'Changing capabilities…',
  'capabilities.count.on': '{count} on',
  'capabilities.count.off': '{count} off',
  'capabilities.count.locked': '{count} always on',
  'capabilities.state.on': 'On',
  'capabilities.state.off': 'Off',
  'capabilities.state.locked': 'Always on',
  'capabilities.inherited': 'Off in the conversation that started this one',
  'capabilities.next.on': 'On from your next message',
  'capabilities.next.off': 'Off from your next message',
  'capabilities.showIds': 'Show command IDs',
  'goal.title': 'Goal',
  'goal.empty': 'No goal set',
  'goal.working': 'Checking goal…',
} as const
