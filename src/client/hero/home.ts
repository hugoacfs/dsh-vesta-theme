/**
 * The new-chat screen's cards. Pure: the hero's source feeds it DSH's lists and draws what it returns.
 *
 * Order: chats with a turn running, then background jobs still running, then scheduled tasks due next, then the latest
 * chats fill what is left. A chat shows once, in its first kind.
 */

/** A chat as the cards read it. */
export interface HomeChat {
  id: string
  /** Empty for a chat never titled. */
  title: string
  updatedAt: number
  running: boolean
  /** The folder's title, for a chat in a folder (shown at the top level). */
  folder?: string | undefined
}

/** A background job as the cards read it (DSH's jobs service). */
export interface HomeJob {
  id: string
  label: string
  /** The chat that started it. */
  chatId: string
  startedAt: number
}

/** A scheduled task as the cards read it (DSH's schedule catalogue). */
export interface HomeTask {
  id: string
  title: string
  /** Next run, epoch milliseconds. */
  at: number
  /** How it repeats: DSH's timing kind (`daily`, `weekly`, `every`, `cron`, `rrule`, or once: `at`, `after`). */
  repeat: string
  /** The chat it delivers to, when it has one. */
  chatId?: string | undefined
}

/** One card. */
export type HomeCard =
  | { kind: 'running'; key: string; chatId: string; title: string; folder?: string | undefined; at: number }
  | { kind: 'job'; key: string; chatId: string; title: string; chatTitle: string; at: number }
  | { kind: 'task'; key: string; chatId?: string | undefined; title: string; at: number; repeat: string }
  | { kind: 'recent'; key: string; chatId: string; title: string; folder?: string | undefined; at: number }

/** How many of each kind at most, and in all. */
export const HOME_LIMITS = { running: 3, job: 2, task: 2, total: 6 } as const

/**
 * Build the cards.
 * @param input - the chats in scope (any order), their running jobs, the tasks in scope, and the time now.
 * @param input.chats - the chats in scope.
 * @param input.jobs - running background jobs of those chats.
 * @param input.tasks - active scheduled tasks in scope.
 * @param input.now - the time, epoch milliseconds.
 * @param input.untitled - the title shown for a chat never titled.
 * @returns the cards, in display order.
 */
export function homeCards(input: { chats: readonly HomeChat[]; jobs: readonly HomeJob[]; tasks: readonly HomeTask[]; now: number; untitled: string }): HomeCard[] {
  const byRecent = [...input.chats].sort((a, b) => b.updatedAt - a.updatedAt)
  const name = (chat: HomeChat): string => chat.title.trim() === '' ? input.untitled : chat.title
  const cards: HomeCard[] = []
  const shown = new Set<string>()

  for (const chat of byRecent.filter(c => c.running).slice(0, HOME_LIMITS.running)) {
    cards.push({ kind: 'running', key: `run:${chat.id}`, chatId: chat.id, title: name(chat), folder: chat.folder, at: chat.updatedAt })
    shown.add(chat.id)
  }
  const chatsById = new Map(input.chats.map(chat => [chat.id, chat]))
  for (const job of [...input.jobs].sort((a, b) => b.startedAt - a.startedAt).slice(0, HOME_LIMITS.job)) {
    const owner = chatsById.get(job.chatId)
    if (owner === undefined) continue
    cards.push({ kind: 'job', key: `job:${job.id}`, chatId: job.chatId, title: job.label, chatTitle: name(owner), at: job.startedAt })
    shown.add(job.chatId)
  }
  for (const task of input.tasks.filter(t => t.at >= input.now).sort((a, b) => a.at - b.at).slice(0, HOME_LIMITS.task)) {
    cards.push({ kind: 'task', key: `task:${task.id}`, chatId: task.chatId, title: task.title, at: task.at, repeat: task.repeat })
  }
  for (const chat of byRecent) {
    if (cards.length >= HOME_LIMITS.total) break
    if (shown.has(chat.id)) continue
    cards.push({ kind: 'recent', key: `chat:${chat.id}`, chatId: chat.id, title: name(chat), folder: chat.folder, at: chat.updatedAt })
  }
  return cards.slice(0, HOME_LIMITS.total)
}

/**
 * The date line: weekday, day and month ("Wednesday 9 December").
 * @param now - the time.
 * @param locale - the page's locale.
 * @returns the date as the screen shows it.
 */
export function homeDate(now: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
}

/**
 * A card's time: the clock today, the weekday within a week, else the day and month; a future time likewise.
 * @param at - epoch milliseconds.
 * @param now - the time now.
 * @param locale - the page's locale.
 * @returns the short time.
 */
export function homeTime(at: number, now: number, locale?: string): string {
  const day = (time: number): number => { const date = new Date(time); date.setHours(0, 0, 0, 0); return date.getTime() }
  const days = Math.round((day(at) - day(now)) / 86_400_000)
  if (days === 0) return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(at)
  if (Math.abs(days) < 7) {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(at)
    return days > 0 ? `${weekday} ${new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(at)}` : weekday
  }
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(at)
}
