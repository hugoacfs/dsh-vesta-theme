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
