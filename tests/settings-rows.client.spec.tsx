// @vitest-environment jsdom
/**
 * The theme's rows in Settings (Hearth): the Appearance row shows each palette as a miniature of the app, the Font row
 * draws each pack's name in its own face, and every radio group follows the WAI-ARIA pattern: one Tab stop on the
 * checked radio, arrow keys move and choose (wrapping), Home and End go to the ends.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { AppearanceRow, miniatureColours, type AppearanceRowProps } from '../src/client/theme/AppearanceRow.tsx'
import type { AppearanceChoice } from '../src/client/theme/appearance.ts'
import { PALETTES } from '../src/client/theme/palettes.ts'
import { en as themeEn } from '../src/client/theme/locales.ts'
import { FontRow, type FontRowProps } from '../src/client/custom/FontRow.tsx'
import { ThemeRow, type ThemeRowProps } from '../src/client/custom/ThemeRow.tsx'
import { Segments } from '../src/client/custom/Choices.tsx'
import { radioTabIndex, radioTarget } from '../src/client/custom/radio.ts'
import { packPreviewFamily } from '../src/client/theme/fontpacks.ts'
import { en as customEn } from '../src/client/custom/locales.ts'

afterEach(cleanup)

/** The Appearance row holding its own choice, as Settings does through the theme part. */
function Appearance({ chosen }: { chosen: AppearanceChoice[] }) {
  const [choice, setChoice] = useState<AppearanceChoice>('dark')
  const props = {
    useAppearance: (select: (value: AppearanceChoice) => unknown) => select(choice),
    choose: (next: AppearanceChoice) => { chosen.push(next); setChoice(next) },
    t: (key: keyof typeof themeEn) => themeEn[key],
  } as unknown as AppearanceRowProps
  return <AppearanceRow {...props} />
}

const radio = (name: string) => screen.getByRole('radio', { name })

describe('radio keys', () => {
  it('step with the arrows and wrap, and jump with Home and End', () => {
    expect(radioTarget('ArrowRight', 0, 4)).toBe(1)
    expect(radioTarget('ArrowDown', 3, 4)).toBe(0)
    expect(radioTarget('ArrowLeft', 0, 4)).toBe(3)
    expect(radioTarget('ArrowUp', 2, 4)).toBe(1)
    expect(radioTarget('Home', 2, 4)).toBe(0)
    expect(radioTarget('End', 1, 4)).toBe(3)
    expect(radioTarget('a', 1, 4)).toBeUndefined()
    expect(radioTarget('ArrowRight', -1, 4)).toBeUndefined()
    expect(radioTarget('ArrowRight', 0, 0)).toBeUndefined()
  })

  it('make the checked radio the Tab stop, or the first when none is checked', () => {
    expect([radioTabIndex(true), radioTabIndex(false), radioTabIndex(false, true)]).toEqual([0, -1, 0])
  })
})

describe('Appearance row', () => {
  it('shows the four palettes as miniatures of the app, System as Light and Dark together', () => {
    render(<Appearance chosen={[]} />)
    const minis = (id: string) => [...document.querySelectorAll(`[data-vesta-choice="${id}"] [data-vesta-miniature]`)].map(el => el.getAttribute('data-vesta-miniature'))
    expect(minis('system')).toEqual(['light', 'dark'])
    expect(minis('oled')).toEqual(['oled'])
    expect(minis('dark')).toEqual(['dark'])
    expect(minis('light')).toEqual(['light'])
    // A miniature is painted from the palette itself, so it cannot drift from the real colours.
    const oled = document.querySelector<HTMLElement>('[data-vesta-choice="oled"] [data-vesta-miniature]')!
    expect(oled.style.getPropertyValue('--mini-canvas')).toBe(PALETTES.oled.canvas)
    expect(miniatureColours('light')).toMatchObject({ '--mini-surface': PALETTES.light.surface, '--mini-ink': PALETTES.light.label1 })
    // The pictures are decoration: a radio's name is the palette's name alone.
    expect(radio('OLED').querySelector('[aria-hidden="true"] [data-vesta-miniature]')).not.toBeNull()
  })

  it('opens the Appearance group of Settings, with its caption', () => {
    render(<Appearance chosen={[]} />)
    const row = document.querySelector('[data-vesta-row="appearance"]')!
    expect(row.getAttribute('data-vesta-group')).toBe('start')
    expect(row.firstElementChild?.textContent).toBe('Appearance')
  })

  it('is one Tab stop and takes the arrow keys, Home and End', () => {
    const chosen: AppearanceChoice[] = []
    render(<Appearance chosen={chosen} />)
    const stops = () => screen.getAllByRole('radio').map(el => el.tabIndex)
    expect(stops()).toEqual([-1, -1, 0, -1])
    radio('Dark').focus()
    fireEvent.keyDown(radio('Dark'), { key: 'ArrowRight' })
    expect(chosen).toEqual(['light'])
    expect(document.activeElement).toBe(radio('Light'))
    expect(stops()).toEqual([-1, -1, -1, 0])
    fireEvent.keyDown(radio('Light'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(radio('System'))
    fireEvent.keyDown(radio('System'), { key: 'ArrowLeft' })
    fireEvent.keyDown(radio('Light'), { key: 'Home' })
    fireEvent.keyDown(radio('System'), { key: 'End' })
    fireEvent.keyDown(radio('Light'), { key: 'ArrowUp' })
    expect(chosen).toEqual(['light', 'system', 'light', 'system', 'light', 'dark'])
    // A shortcut with a modifier is not the group's.
    fireEvent.keyDown(radio('Dark'), { key: 'ArrowRight', metaKey: true })
    expect(chosen).toHaveLength(6)
  })
})

describe('Font row', () => {
  it('draws each pack\'s specimen and name in its own face', () => {
    const chosen: string[] = []
    const props = {
      useFontPack: (select: (value: 'geist') => unknown) => select('geist'),
      choosePack: (pack: string) => { chosen.push(pack) },
      useReadingFont: (select: (value: 'serif') => unknown) => select('serif'),
      chooseReading: () => undefined,
      t: (key: keyof typeof customEn) => customEn[key],
    } as unknown as FontRowProps
    render(<FontRow {...props} />)
    expect(radio('Geist').getAttribute('aria-checked')).toBe('true')
    const probe = document.createElement('span')
    for (const [id, name] of [['plex', 'IBM Plex'], ['fira', 'Fira'], ['geist', 'Geist'], ['system', 'System']] as const) {
      probe.style.fontFamily = packPreviewFamily(id)
      const faces = [...radio(name).querySelectorAll<HTMLElement>('span[style]')].map(el => el.style.fontFamily)
      expect(faces).toEqual([probe.style.fontFamily, probe.style.fontFamily])
    }
    radio('Geist').focus()
    fireEvent.keyDown(radio('Geist'), { key: 'ArrowLeft' })
    expect(chosen).toEqual(['fira'])
  })

  it('opens its own captioned card', () => {
    const props = { useFontPack: (select: (value: 'geist') => unknown) => select('geist'), choosePack: () => undefined, useReadingFont: (select: (value: 'serif') => unknown) => select('serif'), chooseReading: () => undefined, t: (key: keyof typeof customEn) => customEn[key] } as unknown as FontRowProps
    render(<FontRow {...props} />)
    const row = document.querySelector('[data-vesta-row="font"]')
    expect(row?.getAttribute('data-vesta-group')).toBe('start')
    expect(row?.firstElementChild?.textContent).toBe('Font')
  })
})

describe('Settings copy', () => {
  it('speaks plainly: no "harness" in anything the rows show', () => {
    for (const text of [...Object.values(customEn), ...Object.values(themeEn)]) expect(text).not.toMatch(/harness/i)
  })
})

describe('Segments', () => {
  it('is a radio group with arrow keys', () => {
    const picked: string[] = []
    render(<Segments label="Tint" value="b" onChange={(id) => { picked.push(id) }} choices={[{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]} />)
    expect(screen.getByRole('radiogroup', { name: 'Tint' })).not.toBeNull()
    radio('B').focus()
    fireEvent.keyDown(radio('B'), { key: 'ArrowRight' })
    fireEvent.click(radio('A'))
    expect(picked).toEqual(['c', 'a'])
  })
})

describe('Your font and mark row', () => {
  it('is a card of its own that closes the theme\'s cards, and its font choices take the arrow keys past the remove buttons', () => {
    const chosen: string[] = []
    const assets = { entries: [{ id: 'f1', kind: 'font', name: 'Mine', type: 'font/woff2' }], loading: false, error: null }
    const props = {
      useAssets: (select: (value: typeof assets) => unknown) => select(assets),
      useChoice: (select: (value: { font: string; mark: string }) => unknown) => select({ font: '', mark: '' }),
      useProblems: (select: (value: readonly never[]) => unknown) => select([]),
      choose: (kind: string, id: string) => { chosen.push(`${kind}:${id}`) },
      upload: () => undefined,
      remove: () => undefined,
      defaultMark: 'data:image/svg+xml,<svg/>',
      t: (key: keyof typeof customEn, values?: Record<string, string>) => customEn[key].replace('{name}', values?.name ?? ''),
    } as unknown as ThemeRowProps
    render(<ThemeRow {...props} />)
    expect(document.querySelector('[data-vesta-row="custom"]')?.getAttribute('data-vesta-group')).toBe('start end')
    // The card's caption is the row's title; Font and Mark are labels inside it.
    expect(document.querySelector('[data-vesta-row="custom"] > :first-child')?.textContent).toBe(customEn.title)
    const fonts = screen.getByRole('radiogroup', { name: 'Font' })
    const radios = [...fonts.querySelectorAll<HTMLElement>('[role="radio"]')]
    expect(radios.map(el => el.tabIndex)).toEqual([0, -1])
    radios[0]!.focus()
    fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' })
    expect(chosen).toEqual(['font:f1'])
    expect(document.activeElement).toBe(radios[1])
    // The remove button is not a radio: arrow keys on it do nothing.
    fireEvent.keyDown(screen.getByRole('button', { name: 'Remove Mine' }), { key: 'ArrowDown' })
    expect(chosen).toHaveLength(1)
  })
})
