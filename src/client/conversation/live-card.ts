/**
 * The live card:
 * while a turn runs, its step card works. A slow amber light circles the card's edge, and the card's last row is a live
 * one: what she is thinking or doing now, how long she has been at it in plain words, and her speed while she writes.
 * DSH's own running line ("Deep diving for 12s") is for screen readers only (conversation.css), in every state. When
 * the turn ends the light and the row go, and the card settles as before.
 *
 * DSH draws the card and gives it no slot for this, so the part reads DSH's markup, as the stylesheet already does for
 * the live card's tint: the card is the running turn's last `[data-step-process]`, its rows are `[data-chat-flow-kind]`
 * (the last one is the live step), the reply streams as the `assistant-step` row after the card, and DSH's running line
 * (`[data-chat-running]`) carries the exact elapsed time. The row is the theme's own element, added at the end of the
 * card and removed when the turn ends. If that markup changes, the card keeps DSH's look and DSH's line shows.
 *
 * The turn settles instead of cutting: when the card stops being the working one it is marked
 * settling for {@link SETTLE_MS}, while the light, the card's tint and the row fade and fold away together
 * (conversation.css), and only then are the marks and the row removed. The turn header grows in a beat later
 * (TurnHeader.module.css). The end of a turn is seen at once, not at the next refresh: a watch on the page's changes
 * checks, once a frame at most, whether DSH's running line came or went (a cheap lookup; the full refresh stays on
 * its timer).
 */
import type { Context } from '@deepseek-ai/cordis'
import { en } from './locales.ts'

/** The running turn's step card (the stylesheet's selector for the live card). */
export const LIVE_CARD = "[data-step-process]:not(:has(~ [data-step-process], ~ [data-chat-flow-kind='user'])):has(~ [data-chat-running])"
/** The theme's marks: on the working card, and on its live row. */
export const LIVE_ATTRIBUTE = 'data-vesta-live'
export const ROW_ATTRIBUTE = 'data-vesta-live-row'
export const SETTLING_ATTRIBUTE = 'data-vesta-settling'
/** How long a card takes to settle: the stylesheet's --vesta-dur-slow. */
export const SETTLE_MS = 320
/** How often the row is refreshed while a turn runs. */
export const TICK_MS = 400
/** Characters per token, for the speed estimate from the text on screen. */
const CHARS_PER_TOKEN = 4
/** Text that has not grown for this long is not streaming: the speed hides (a tool is working). */
const QUIET_MS = 1500
/** The window the speed is measured over. */
const WINDOW_MS = 2500

/**
 * Seconds in DSH's running label ("Deep diving for 1m 5s ···", "for 12s", "for 1h 2m").
 * @param label - the running line's text.
 * @returns the elapsed seconds, or undefined when the label carries no time.
 */
export function runSeconds(label: string): number | undefined {
  const units = [...label.matchAll(/(\d+)\s*(h|m|s)\b/g)]
  if (units.length === 0) return undefined
  return units.reduce((total, [, n, unit]) => total + Number(n) * (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1), 0)
}

/**
 * Elapsed time in plain words, short: "a few seconds", "24 seconds", "1 min 20 s", "about 6 min", "about 1 h 5 min".
 * @param seconds - elapsed seconds.
 * @returns the words.
 */
export function plainTime(seconds: number): string {
  if (seconds < 10) return 'a few seconds'
  if (seconds < 60) return `${seconds} seconds`
  if (seconds < 300) {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return s === 0 ? `${m} min` : `${m} min ${s} s`
  }
  if (seconds < 3600) return `about ${Math.round(seconds / 60)} min`
  const h = Math.floor(seconds / 3600)
  const m = Math.round((seconds % 3600) / 60)
  return m === 0 ? `about ${h} h` : `about ${h} h ${m} min`
}

/** Row labels DSH draws around a step's own words. */
const LABELS = new Set(['Running', 'Think', 'Thinking', 'Thought', 'Tool call', 'Failed', 'Done', 'Stopped', 'Called tools'])

/**
 * A tool's name as words: an MCP prefix dropped, separators as spaces ("mcp__wikipedia__wikipedia-search" → "wikipedia
 * search").
 * @param name - the tool name.
 * @returns the words.
 */
export function toolWords(name: string): string {
  return name.replace(/^mcp__[^_]+__/, '').replace(/[_-]+/g, ' ').trim()
}

/**
 * The words of the live step: a thinking row's text, or a tool row's tool and target, without DSH's labels.
 * @param row - the card's last `[data-chat-flow-kind]` row.
 * @returns the words, or empty.
 */
export function stepWords(row: Element | null): string {
  if (row === null) return ''
  const element = row as HTMLElement
  const text = typeof element.innerText === 'string' && element.innerText !== '' ? element.innerText : element.textContent ?? ''
  const lines = text.split('\n').map(line => line.trim()).filter(line => line !== '' && !LABELS.has(line))
  // Without line breaks (no layout), DSH's labels lead the text: strip them.
  let words = lines.join(' · ').replace(/^(Running|Failed)?\s*(Think|Tool call)?\s*/, '').replace(/\s+/g, ' ').trim()
  if (row.getAttribute('data-chat-flow-kind') === 'tool-call') {
    const [name, ...rest] = words.split(' · ')
    // A target named by an internal id and a path ("50e94998-…/Climate_of_Lisbon") reads as its last part.
    const targets = rest.map(part => part.replace(/^[0-9a-f]{8}-[0-9a-f-]{12,}\//i, '').replace(/_/g, ' '))
    words = [toolWords(name ?? ''), ...targets].filter(part => part !== '').join(' · ')
  }
  return words
}

/** A running estimate of the stream's speed in tokens a second, from the length of the text on screen. */
export class SpeedMeter {
  private samples: { at: number; chars: number }[] = []
  private lastGrowth = -Infinity

  /**
   * Record the length of the streaming text.
   * @param chars - its length now; a shorter text (a new step) starts afresh.
   * @param at - when, in milliseconds.
   */
  push(chars: number, at: number): void {
    const last = this.samples[this.samples.length - 1]
    if (last !== undefined && chars < last.chars) this.samples = []
    if (last !== undefined && chars > last.chars) this.lastGrowth = at
    this.samples.push({ at, chars })
    this.samples = this.samples.filter(sample => at - sample.at <= WINDOW_MS)
  }

  /**
   * The speed now.
   * @param at - now, in milliseconds.
   * @returns tokens a second, or null when the text is not streaming.
   */
  rate(at: number): number | null {
    if (at - this.lastGrowth > QUIET_MS || this.samples.length < 2) return null
    const first = this.samples[0]!
    const last = this.samples[this.samples.length - 1]!
    const seconds = (last.at - first.at) / 1000
    if (seconds <= 0) return null
    return Math.round((last.chars - first.chars) / CHARS_PER_TOKEN / seconds)
  }

  /** Forget everything (a new turn). */
  reset(): void { this.samples = []; this.lastGrowth = -Infinity }
}

/** The live row's text. */
export interface LiveRowText {
  words: string
  time: string
  speed: string | null
}

/**
 * Read the live state from the page.
 * @param card - the working card.
 * @param running - DSH's running line.
 * @param meter - the speed meter.
 * @param at - now.
 * @returns the row's text.
 */
export function readLive(card: Element, running: Element, meter: SpeedMeter, at: number): LiveRowText {
  // The reply streams as an assistant row after the card: she is writing. Otherwise the card's last row is the live step.
  let reply: Element | null = null
  for (let next = card.nextElementSibling; next !== null && next !== running; next = next.nextElementSibling) {
    if (next.getAttribute('data-chat-flow-kind') === 'assistant-step') reply = next
  }
  let words: string
  let streaming: string
  if (reply !== null) {
    streaming = (reply.textContent ?? '').trim()
    const count = streaming === '' ? 0 : streaming.split(/\s+/).length
    words = en['live.writing'].replace('{count}', String(count))
  } else {
    const rows = card.querySelectorAll('[data-chat-flow-kind]')
    const row = rows.length === 0 ? null : rows[rows.length - 1]!
    words = stepWords(row)
    // DSH shows her thinking as summaries that arrive in chunks, not as she produces it: no speed is read from it.
    streaming = ''
  }
  meter.push(streaming.length, at)
  const seconds = runSeconds(running.textContent ?? '')
  const rate = meter.rate(at)
  return {
    words,
    time: seconds === undefined ? '' : en['live.for'].replace('{time}', plainTime(seconds)),
    speed: rate === null || rate <= 0 ? null : en['live.speed'].replace('{rate}', String(rate)),
  }
}

/**
 * Write the row's text into its element (made on first use).
 * @param card - the working card.
 * @param text - the row's text.
 * @returns the row element.
 */
export function paintRow(card: Element, text: LiveRowText): HTMLElement {
  let row = card.querySelector<HTMLElement>(`:scope > [${ROW_ATTRIBUTE}]`)
  if (row === null) {
    row = card.ownerDocument.createElement('div')
    row.setAttribute(ROW_ATTRIBUTE, '')
    // DSH's running line keeps announcing the work; this row is for the eye.
    row.setAttribute('aria-hidden', 'true')
    row.innerHTML = '<span data-live-words><span></span></span><span data-live-meta><span data-live-time></span><span data-live-speed></span></span>'
    card.appendChild(row)
  }
  const words = row.querySelector<HTMLElement>('[data-live-words]')!
  words.firstElementChild!.textContent = text.words
  // Only a line too long to fit fades out at its start (the newest words stay in view).
  words.toggleAttribute('data-over', words.scrollWidth > words.clientWidth + 1)
  row.querySelector('[data-live-time]')!.textContent = text.time
  const speed = row.querySelector<HTMLElement>('[data-live-speed]')!
  if (text.speed !== null) speed.textContent = ` · ${text.speed}`
  speed.toggleAttribute('data-on', text.speed !== null)
  return row
}

/**
 * Install the live card: a light round the running turn's step card and its live row, refreshed while a turn runs.
 * @param ctx - the theme's context.
 */
export function applyLiveCard(ctx: Context): void {
  if (typeof document === 'undefined') return
  ctx.effect(() => {
    let card: Element | null = null
    const meter = new SpeedMeter()
    const settling = new Map<Element, ReturnType<typeof setTimeout>>()
    const clear = (target: Element): void => {
      target.removeAttribute(LIVE_ATTRIBUTE)
      target.removeAttribute(SETTLING_ATTRIBUTE)
      target.querySelector(`:scope > [${ROW_ATTRIBUTE}]`)?.remove()
    }
    const settle = (): void => {
      if (card === null) return
      const done = card
      done.setAttribute(SETTLING_ATTRIBUTE, '')
      settling.set(done, setTimeout(() => { settling.delete(done); clear(done) }, SETTLE_MS))
      card = null
      meter.reset()
    }
    const tick = (): void => {
      const running = document.querySelector('[data-chat-running]:not([data-holding])')
      const next = running === null ? null : document.querySelector(LIVE_CARD)
      if (next !== card) settle()
      if (next === null || running === null) return
      // A card that comes back to life while settling (a turn resumed) is live again at once.
      const pending = settling.get(next)
      if (pending !== undefined) { clearTimeout(pending); settling.delete(next); next.removeAttribute(SETTLING_ATTRIBUTE) }
      card = next
      card.setAttribute(LIVE_ATTRIBUTE, '')
      paintRow(card, readLive(card, running, meter, performance.now()))
    }
    const timer = setInterval(tick, TICK_MS)
    // The turn's start and end, at once: DSH's running line appearing or going changes the page.
    let frame = 0
    const check = (): void => {
      frame = 0
      const running = document.querySelector('[data-chat-running]:not([data-holding])') !== null
      if (running !== (card !== null)) tick()
    }
    const observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
      if (frame === 0) frame = requestAnimationFrame(check)
    })
    observer?.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer?.disconnect()
      if (frame !== 0) cancelAnimationFrame(frame)
      clearInterval(timer)
      if (card !== null) clear(card)
      card = null
      for (const [target, pending] of settling) { clearTimeout(pending); clear(target) }
      settling.clear()
    }
  }, 'vesta-theme: live card')
}
