// @vitest-environment jsdom
/** A newly opened chat stays at its end while it settles, until the reader scrolls (QA E2). */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SETTLE_MS, holdChatsAtEnd } from '../src/client/conversation/open-at-end.ts'

let callbacks: Array<() => void> = []
class FakeResizeObserver {
  constructor(callback: () => void) { callbacks.push(callback) }
  observe(): void {}
  disconnect(): void {}
}
const resized = () => { for (const callback of callbacks) callback() }

let stop: (() => void) | undefined
let now = 0
beforeEach(() => {
  callbacks = []
  now = 0
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
})
afterEach(() => {
  stop?.()
  stop = undefined
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function scroller(height: number) {
  const element = document.createElement('div')
  element.setAttribute('data-conversation-scroll', '')
  element.appendChild(document.createElement('div'))
  let scrollHeight = height
  Object.defineProperty(element, 'clientHeight', { value: 500 })
  Object.defineProperty(element, 'scrollHeight', { get: () => scrollHeight })
  document.body.appendChild(element)
  return { element, grow: (by: number) => { scrollHeight += by } }
}

it('puts the chat back at its end when its content grows after it opened', () => {
  const { element, grow } = scroller(2000)
  element.scrollTop = 1500
  stop = holdChatsAtEnd(document, () => now)
  // A late relayout moves the view up.
  element.scrollTop = 1400
  grow(40)
  resized()
  expect(element.scrollTop).toBe(1540)
})

it('hands control back as soon as the reader scrolls, and after the settling time', () => {
  const { element, grow } = scroller(2000)
  element.scrollTop = 1500
  stop = holdChatsAtEnd(document, () => now)
  element.dispatchEvent(new Event('wheel'))
  element.scrollTop = 900
  grow(40)
  resized()
  expect(element.scrollTop).toBe(900)

  stop()
  stop = holdChatsAtEnd(document, () => now)
  now = SETTLE_MS + 1
  element.scrollTop = 900
  grow(40)
  resized()
  expect(element.scrollTop).toBe(900)
})
