/**
 * The new-chat screen's cards. Pure: the hero's source feeds it DSH's lists and draws what it returns.
 *
 * The **Now** strip holds only what is in motion: chats with a turn running, then background jobs still running, then
 * the scheduled tasks due next; three at most, a chat once. The chat list already shows every chat, so the latest
 * chats are offered only as a few **Continue** cards, and never one without a title.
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

/** How many cards the Now strip holds, and how many Continue cards stand in for it. */
export const HOME_LIMITS = { now: 3, recent: 4 } as const

/** What the builders read. */
export interface HomeInput {
  /** The chats in scope (any order). */
  chats: readonly HomeChat[]
  /** Running background jobs of those chats. */
  jobs: readonly HomeJob[]
  /** Active scheduled tasks in scope. */
  tasks: readonly HomeTask[]
  /** The time, epoch milliseconds. */
  now: number
  /** The title of a running chat not titled yet (a chat that only rests is never shown without a title). */
  untitled: string
}

const titled = (chat: HomeChat): boolean => chat.title.trim() !== ''

/**
 * The Now strip: what is in motion.
 * @param input - the chats, jobs and tasks in scope, and the time now.
 * @returns up to three cards, in display order; empty when nothing is in motion.
 */
export function homeNow(input: HomeInput): HomeCard[] {
  const byRecent = [...input.chats].sort((a, b) => b.updatedAt - a.updatedAt)
  const name = (chat: HomeChat): string => titled(chat) ? chat.title : input.untitled
  const cards: HomeCard[] = []
  const shown = new Set<string>()

  for (const chat of byRecent.filter(c => c.running)) {
    cards.push({ kind: 'running', key: `run:${chat.id}`, chatId: chat.id, title: name(chat), folder: chat.folder, at: chat.updatedAt })
    shown.add(chat.id)
  }
  const chatsById = new Map(input.chats.map(chat => [chat.id, chat]))
  for (const job of [...input.jobs].sort((a, b) => b.startedAt - a.startedAt)) {
    const owner = chatsById.get(job.chatId)
    // A running chat already has its card: its job is part of that work.
    if (owner === undefined || shown.has(job.chatId)) continue
    cards.push({ kind: 'job', key: `job:${job.id}`, chatId: job.chatId, title: job.label, chatTitle: name(owner), at: job.startedAt })
    shown.add(job.chatId)
  }
  for (const task of input.tasks.filter(t => t.at >= input.now).sort((a, b) => a.at - b.at)) {
    cards.push({ kind: 'task', key: `task:${task.id}`, chatId: task.chatId, title: task.title, at: task.at, repeat: task.repeat })
  }
  return cards.slice(0, HOME_LIMITS.now)
}

/**
 * The Continue cards: the latest titled chats.
 * @param input - the chats in scope.
 * @param input.chats - the chats in scope (any order).
 * @returns up to three cards, latest first.
 */
export function homeContinue(input: { chats: readonly HomeChat[] }): HomeCard[] {
  return [...input.chats].filter(titled).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, HOME_LIMITS.recent)
    .map(chat => ({ kind: 'recent', key: `chat:${chat.id}`, chatId: chat.id, title: chat.title, folder: chat.folder, at: chat.updatedAt }))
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
