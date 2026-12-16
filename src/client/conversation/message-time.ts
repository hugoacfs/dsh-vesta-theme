/**
 * Message times in the theme's one date format. DSH prints a message's time as plain text, month first
 * ("11/18 14:57"), with no machine-readable stamp and no extension point for its wording. The theme reads each such
 * label, puts its own text in `data-vesta-time` and the stylesheet draws that in place of DSH's (conversation.css,
 * "Message times"). DSH's text node is never touched, so React can keep updating it; the observer follows.
 *
 * Format (the lists' rule, chats/model.ts `rowTime`, with the clock kept because a message's time is a moment):
 * today "14:57"; yesterday "Yesterday 14:57"; within the last week "Mon 14:57"; this year "18 Nov, 14:57";
 * an earlier year "18 Nov 2025, 14:57".
 */

/** DSH's label: month/day, a space, 24-hour clock. */
const DSH_TIME = /^(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d{2})$/

/** The attribute that carries the theme's text. */
export const TIME_ATTRIBUTE = 'data-vesta-time'

const LOCALE = 'en-GB'
const DAY = 86_400_000

const startOfDay = (time: number): number => {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/**
 * Read DSH's label as a moment. It has no year: the most recent such date not after today is meant.
 * @param text - DSH's text, e.g. "11/18 14:57".
 * @param now - the current time.
 * @returns the moment, or undefined when the text is not DSH's time label.
 */
export function parseDshTime(text: string, now: number): number | undefined {
  const match = DSH_TIME.exec(text.trim())
  if (match === null) return undefined
  const [month, day, hour, minute] = match.slice(1).map(Number) as [number, number, number, number]
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return undefined
  const year = new Date(now).getFullYear()
  let date = new Date(year, month - 1, day, hour, minute)
  if (date.getTime() > startOfDay(now) + DAY) date = new Date(year - 1, month - 1, day, hour, minute)
  return date.getTime()
}

/**
 * A message's time in the theme's format.
 * @param time - the moment.
 * @param now - the current time.
 * @returns short text.
 */
export function messageTime(time: number, now: number): string {
  const date = new Date(time)
  const clock = date.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const today = startOfDay(now)
  if (time >= today) return clock
  if (time >= today - DAY) return `Yesterday ${clock}`
  if (time >= today - 6 * DAY) return `${date.toLocaleDateString(LOCALE, { weekday: 'short' })} ${clock}`
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  const day = date.toLocaleDateString(LOCALE, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
  return `${day}, ${clock}`
}

/** Where DSH draws message times: leaf spans inside a chat node. */
const CANDIDATES = "[data-slot='conversation.chat.node'] span"

/**
 * Label one span when its text is DSH's time.
 * @param span - a candidate.
 * @param now - the current time.
 */
function label(span: Element, now: number): void {
  if (span.childElementCount !== 0) return
  const time = parseDshTime(span.textContent ?? '', now)
  if (time === undefined) {
    if (span.hasAttribute(TIME_ATTRIBUTE)) span.removeAttribute(TIME_ATTRIBUTE)
    return
  }
  const text = messageTime(time, now)
  if (span.getAttribute(TIME_ATTRIBUTE) !== text) span.setAttribute(TIME_ATTRIBUTE, text)
  if (!span.hasAttribute('title')) span.setAttribute('title', new Date(time).toLocaleString(LOCALE, { dateStyle: 'full', timeStyle: 'short' }))
}

/**
 * Keep every message time on the page in the theme's format.
 * @param root - the document.
 * @param clock - the current time (tests).
 * @returns a function that stops watching and takes the labels away.
 */
export function watchMessageTimes(root: Document, clock: () => number = Date.now): () => void {
  let queued = false
  const run = (): void => {
    queued = false
    const now = clock()
    for (const span of root.querySelectorAll(CANDIDATES)) label(span, now)
  }
  const schedule = (): void => {
    if (queued) return
    queued = true
    queueMicrotask(run)
  }
  const observer = new MutationObserver(schedule)
  observer.observe(root.body, { subtree: true, childList: true, characterData: true })
  // "Today" becomes "Yesterday" at midnight: look again every minute.
  const timer = setInterval(schedule, 60_000)
  run()
  return () => {
    observer.disconnect()
    clearInterval(timer)
    for (const span of root.querySelectorAll(`[${TIME_ATTRIBUTE}]`)) span.removeAttribute(TIME_ATTRIBUTE)
  }
}
