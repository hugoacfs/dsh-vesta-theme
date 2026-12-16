// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { fitHero } from '../src/client/hero/layout.ts'

it('hides a whole row when any of its cards is clipped and restores it when space returns', () => {
  const root = document.createElement('div')
  const greeting = document.createElement('div')
  const composer = document.createElement('div')
  const cards = document.createElement('nav')
  greeting.append(cards)
  root.append(greeting, composer)

  let bottom = 240
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 500))
  vi.spyOn(composer, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 260, 400, 240))
  vi.spyOn(greeting, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 400, bottom))

  const buttons = [[70, 64], [70, 72], [155, 65], [155, 87]].map(([top, height]) => {
    const button = document.createElement('button')
    cards.append(button)
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 160, height))
    vi.spyOn(button, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList)
    return button
  })
  const visible = () => buttons.map(button => !button.hidden)

  fitHero(root, greeting, composer, cards)
  expect(greeting.style.getPropertyValue('--vesta-hero-composer-reserve')).toBe('252px')
  expect(visible()).toEqual([true, true, false, false])
  expect(cards.hidden).toBe(false)

  bottom = 140
  fitHero(root, greeting, composer, cards)
  expect(visible()).toEqual([false, false, false, false])
  expect(cards.hidden).toBe(true)

  bottom = 255
  fitHero(root, greeting, composer, cards)
  expect(visible()).toEqual([true, true, true, true])
  expect(cards.hidden).toBe(false)
})

it('keeps the last available card when its row fits', () => {
  const root = document.createElement('div')
  const greeting = document.createElement('div')
  const cards = document.createElement('nav')
  const button = document.createElement('button')
  cards.append(button)
  vi.spyOn(greeting, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 250))
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 70, 160, 70))
  vi.spyOn(button, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList)

  fitHero(root, greeting, null, cards)
  expect(button.hidden).toBe(false)
  expect(cards.hidden).toBe(false)
})

it('with two strips the lower one (the starters) gives way first, and each strip hides only when all its rows are gone', () => {
  const root = document.createElement('div')
  const greeting = document.createElement('div')
  const now = document.createElement('nav')
  const starters = document.createElement('nav')
  greeting.append(now, starters)
  root.append(greeting)

  let bottom = 250
  vi.spyOn(greeting, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 400, bottom))
  const place = (strip: HTMLElement, top: number) => {
    const button = document.createElement('button')
    strip.append(button)
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 160, 60))
    vi.spyOn(button, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList)
    return button
  }
  const card = place(now, 60)
  const first = [place(starters, 140), place(starters, 140)]
  const second = [place(starters, 210), place(starters, 210)]

  fitHero(root, greeting, null, [now, starters])
  expect([card, ...first].every(button => !button.hidden)).toBe(true)
  expect(second.every(button => button.hidden)).toBe(true)
  expect(starters.hidden).toBe(false)

  bottom = 180
  fitHero(root, greeting, null, [now, starters])
  expect(card.hidden).toBe(false)
  expect(now.hidden).toBe(false)
  expect(starters.hidden).toBe(true)

  bottom = 400
  fitHero(root, greeting, null, [now, starters])
  expect([card, ...first, ...second].every(button => !button.hidden)).toBe(true)
  expect(starters.hidden).toBe(false)
})

it('puts the content on the composer card\'s two edges, and falls back to the stylesheet\'s column without a card', () => {
  const root = document.createElement('div')
  const greeting = document.createElement('div')
  const composer = document.createElement('div')
  const card = document.createElement('div')
  card.setAttribute('data-composer-card', '')
  composer.append(card)
  root.append(greeting, composer)
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 0, 980, 800))
  vi.spyOn(composer, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 600, 978, 200))
  const edges = vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(new DOMRect(429, 620, 720, 120))

  fitHero(root, greeting, composer, null)
  expect(greeting.style.getPropertyValue('--vesta-hero-column-left')).toBe('129px')
  expect(greeting.style.getPropertyValue('--vesta-hero-column-right')).toBe('131px')

  edges.mockReturnValue(new DOMRect(0, 0, 0, 0))
  fitHero(root, greeting, composer, null)
  expect(greeting.style.getPropertyValue('--vesta-hero-column-left')).toBe('')
  expect(greeting.style.getPropertyValue('--vesta-hero-column-right')).toBe('')
})
