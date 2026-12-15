/**
 * The host schema declares every setting the browser half reads: an undeclared key cannot be saved in the profile's
 * patch and never reaches the browser. `starters` (the new-chat screen's suggestions) is declared with the generic
 * list as its default, the same four the browser half falls back to.
 */
import { describe, expect, it } from 'vitest'
import { Config, DEFAULT_STARTERS } from '../src/index.ts'
import { en as heroEn } from '../src/client/hero/locales.ts'
import { MAX_STARTERS } from '../src/client/hero/source.ts'

const read = (input: object, key: keyof ReturnType<typeof Config>): unknown => {
  const value = Config(input as never)[key] as unknown
  return typeof (value as { get?: unknown }).get === 'function' ? (value as { get(): unknown }).get() : value
}

describe('settings schema: starters', () => {
  it('defaults to none (the home shows the latest chats); the generic list stays as the theme\'s copy for matching', () => {
    expect(read({}, 'starters')).toEqual([])
    expect(DEFAULT_STARTERS).toEqual([heroEn['starter.1'], heroEn['starter.2'], heroEn['starter.3'], heroEn['starter.4']])
    expect(DEFAULT_STARTERS.length).toBeLessThanOrEqual(MAX_STARTERS)
  })

  it('keeps a configured list', () => {
    expect(read({ starters: ['Check my calendar', 'Write a note'] }, 'starters')).toEqual(['Check my calendar', 'Write a note'])
  })

  it('takes a starter with a description and an icon beside plain ones', () => {
    const starters = ['Check my calendar', { text: 'Write a note', description: 'A quick thought, kept', icon: 'note-pencil' }, { text: 'Bare' }]
    expect(read({ starters }, 'starters')).toEqual(starters)
  })
})
