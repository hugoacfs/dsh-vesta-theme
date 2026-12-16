// @vitest-environment jsdom
/** Message times in the theme's one date format, drawn over DSH's "11/18 14:57". */
import { afterEach, describe, expect, it } from 'vitest'
import { TIME_ATTRIBUTE, messageTime, parseDshTime, watchMessageTimes } from '../src/client/conversation/message-time.ts'

const NOW = new Date(2026, 11, 15, 10, 30).getTime()
const at = (m: number, d: number, h: number, min: number, y = 2026) => new Date(y, m - 1, d, h, min).getTime()

describe('reading and writing times', () => {
  it('reads DSH\'s month-first label, in the most recent year it can be', () => {
    expect(parseDshTime('11/18 14:57', NOW)).toBe(at(11, 18, 14, 57))
    expect(parseDshTime(' 12/15 09:05 ', NOW)).toBe(at(12, 15, 9, 5))
    // A December date read in January belongs to last year.
    expect(parseDshTime('12/31 23:00', new Date(2027, 0, 2).getTime())).toBe(at(12, 31, 23, 0, 2026))
    expect(parseDshTime('Usage 383K tok', NOW)).toBeUndefined()
    expect(parseDshTime('13/40 25:99', NOW)).toBeUndefined()
  })

  it('writes today, yesterday, this week, this year and earlier years', () => {
    expect(messageTime(at(12, 15, 9, 5), NOW)).toBe('09:05')
    expect(messageTime(at(12, 14, 22, 10), NOW)).toBe('Yesterday 22:10')
    expect(messageTime(at(12, 11, 8, 0), NOW)).toBe('Fri 08:00')
    expect(messageTime(at(11, 18, 14, 57), NOW)).toBe('18 Nov, 14:57')
    expect(messageTime(at(11, 18, 14, 57, 2025), NOW)).toBe('18 Nov 2025, 14:57')
  })
})

describe('the watcher', () => {
  let stop: (() => void) | undefined
  afterEach(() => { stop?.(); stop = undefined; document.body.replaceChildren() })

  it('labels DSH\'s time spans in chat nodes, follows changes and cleans up', async () => {
    document.body.innerHTML = '<div data-slot="conversation.chat.node"><div data-clock="start"><span class="t">11/18 14:57</span><span>Usage 1K tok</span></div></div><span>11/18 14:57</span>'
    stop = watchMessageTimes(document, () => NOW)
    const [time, usage] = document.querySelectorAll('[data-slot] span')
    expect(time!.getAttribute(TIME_ATTRIBUTE)).toBe('18 Nov, 14:57')
    expect(time!.textContent).toBe('11/18 14:57')
    expect(usage!.hasAttribute(TIME_ATTRIBUTE)).toBe(false)
    // Outside a chat node nothing is touched.
    expect(document.body.lastElementChild!.hasAttribute(TIME_ATTRIBUTE)).toBe(false)
    time!.textContent = '12/15 09:05'
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(time!.getAttribute(TIME_ATTRIBUTE)).toBe('09:05')
    stop()
    stop = undefined
    expect(time!.hasAttribute(TIME_ATTRIBUTE)).toBe(false)
  })
})
