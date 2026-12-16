// @vitest-environment jsdom
/** The icon packs: every icon drawn in every pack, DSH's icons replaced per pack, and a live switch on the page. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  DEFAULT_ICON_PACK, ICON_PACKS, Icon, KIT_ICON_NAMES, asIconPack, asIconTint, hexToHsl, iconArt, iconPackStore, installLiquidPack, packReplacements,
  scopeIds, svgDocument, tintBody, NO_TINT,
} from '../src/client/kit/index.ts'
import { DSH_ICON_MAP, ICON_PACK_FILES } from '../src/client/kit/icons.generated.ts'
import { themeIdOf } from '../src/client/theme/appearance.ts'
import { fakeDsh, settle } from './stubs/fake-dsh.ts'
import { inlineIconSelector, inlineIconSheet } from '../src/client/theme/inline-icons.ts'
import { INLINE_ICONS } from '../src/client/kit/inline-icons.data.ts'
import { IconRow, type IconRowProps } from '../src/client/theme/IconRow.tsx'
import { en } from '../src/client/theme/locales.ts'

// Liquid glass is fetched in the app; here its built file (pnpm run build, or pnpm run icons) is installed directly.
beforeAll(() => { installLiquidPack(JSON.parse(readFileSync(join(__dirname, '../lib/icons', ICON_PACK_FILES.liquid), 'utf8'))) })
afterEach(() => { cleanup(); iconPackStore.set('phosphor'); iconPackStore.setTint(NO_TINT) })

describe('the packs', () => {
  it('draws every kit icon in every pack and weight', () => {
    for (const pack of ICON_PACKS) {
      for (const name of KIT_ICON_NAMES) {
        for (const weight of ['regular', 'bold', 'fill'] as const) {
          const art = iconArt(pack, name, weight)
          expect(art, `${pack} ${name} ${weight}`).toBeDefined()
          expect(art!.body).not.toMatch(/<style|<script/)
          // Only full-colour drawings carry element ids (their gradients); they are scoped wherever they are drawn.
          if (art!.colour !== true) expect(art!.body).not.toMatch(/\sid=/)
        }
      }
    }
  })

  it('draws Liquid glass in full colour, with the one-colour glossy solid for fill and the plain line for line-only icons', () => {
    const regular = iconArt('liquid', 'folder', 'regular')!
    expect(regular).toMatchObject({ viewBox: '0 0 24 24', attributes: {}, colour: true })
    expect(regular.body).toMatch(/<linearGradient id="/)
    expect(iconArt('liquid', 'folder', 'bold')!.body).toBe(regular.body)
    const selected = iconArt('liquid', 'folder', 'fill')!
    expect(selected.colour).toBeUndefined()
    expect(selected.body).toMatch(/currentColor/)
    expect(selected.body).not.toMatch(/\sid=/)
    // A list is a shape, not a line: the Everyday working profile (DSH's queue icon) is glass like its neighbours.
    for (const name of ['queue', 'list']) expect(iconArt('liquid', name)!.colour, name).toBe(true)
    // Line icons are glass too (the composer's plus, the send arrow, close, dot menus, chevrons): drawn as plain lines they
    // looked unchanged. Selected, they take the one-colour glossy drawing like every other icon.
    for (const name of ['plus', 'arrow-up', 'x', 'dots-three-outline', 'caret-down']) {
      expect(iconArt('liquid', name)!.colour, name).toBe(true)
      expect(iconArt('liquid', name, 'bold')!.colour, name).toBe(true)
      const selected = iconArt('liquid', name, 'fill')!
      expect(selected.colour, name).toBeUndefined()
      expect(selected.body, name).toMatch(/currentColor/)
    }
  })

  it('gives a colour drawing\'s ids, and its references to them, a prefix of their own', () => {
    const body = '<defs><linearGradient id="a"/></defs><path fill="url(#a)"/><use href="#a"/>'
    expect(scopeIds(body, 'p')).toBe('<defs><linearGradient id="p-a"/></defs><path fill="url(#p-a)"/><use href="#p-a"/>')
    expect(scopeIds('<path d="M0 0"/>', 'p')).toBe('<path d="M0 0"/>')
  })

  it('draws Solar as its line style (crisp at 16 to 20px), heavier when bold, and solid only when selected', () => {
    const regular = iconArt('solar', 'folder', 'regular')!
    expect(regular.viewBox).toBe('0 0 24 24')
    expect(regular.attributes).toEqual({})
    expect(regular.body).toMatch(/stroke="currentColor"/)
    expect(regular.body).toMatch(/stroke-width="1\.5"/)
    expect(iconArt('solar', 'folder', 'bold')!.body).toMatch(/stroke-width="2"/)
    expect(iconArt('solar', 'folder', 'fill')!.body).toMatch(/fill="currentColor"/)
    expect(iconArt('solar', 'folder', 'fill')!.body).not.toMatch(/stroke=/)
    for (const weight of ['regular', 'bold', 'fill'] as const) expect(iconArt('solar', 'caret-down', weight)!.body).toMatch(/stroke="currentColor"/)
    // No two-tone at small sizes: a half-strength part merges with the line into a grey blob.
    for (const name of KIT_ICON_NAMES) {
      for (const weight of ['regular', 'bold'] as const) {
        const body = iconArt('solar', name, weight)!.body
        expect(body, `${name}:${weight}`).toMatch(/stroke="currentColor"/)
        expect(body, `${name}:${weight}`).not.toMatch(/opacity=/)
      }
      expect(iconArt('solar', name)!.body).not.toMatch(/\sid=|mask=/)
    }
  })

  it('draws DSH\'s own glyph in the DSH pack, and Phosphor\'s thin outline where DSH has none', () => {
    expect(iconArt('dsh', 'magnifying-glass')!.body).toBe('<use href="#dsw-icon-search-outline-regular" width="16" height="16"/>')
    expect(iconArt('dsh', 'push-pin', 'fill')!.body).toContain('#dsw-icon-pin-fill-medium')
    // The glyph named after the meaning wins over another that maps to it (DSH's data glyph also maps to brain).
    expect(iconArt('dsh', 'brain')!.body).toContain('#dsw-icon-brain-outline-regular')
    expect(iconArt('dsh', 'bell')).toEqual(iconArt('phosphor', 'bell'))
  })

  it('reads only known packs', () => {
    expect(asIconPack('liquid')).toBe('liquid')
    expect(asIconPack('tabler')).toBe(DEFAULT_ICON_PACK)
    expect(asIconPack('feather')).toBe(DEFAULT_ICON_PACK)
    expect(asIconPack(undefined)).toBe(DEFAULT_ICON_PACK)
  })
})

describe('Liquid glass\'s tint', () => {
  const DARK = '#f39462'
  const hue = (hex: string) => Math.round(hexToHsl(hex)[0])
  it('turns sunset: the main blue into the accent, purples gold, pinks kept, white and black untouched', () => {
    const sunset = { tint: 'sunset' as const, accent: DARK }
    expect(tintBody('<path fill="#4a9dff"/>', sunset)).toBe(`<path fill="${DARK}"/>`)
    expect(tintBody('<path fill="#ff7ec1" stroke="#fff"/><path fill="#000"/>', sunset)).toBe('<path fill="#ff7ec1" stroke="#fff"/><path fill="#000"/>')
    const gold = tintBody('<path fill="#a77bff"/>', sunset).match(/#[0-9a-f]{6}/)![0]
    expect(Math.abs(hue(gold) - (hue(DARK) + 22))).toBeLessThanOrEqual(2)
    // A blue outside Liquid glass's own palette still follows the accent.
    expect(Math.abs(hue(tintBody('<path fill="#3366cc"/>', sunset).match(/#[0-9a-f]{6}/)![0]) - hue(DARK))).toBeLessThanOrEqual(2)
  })

  it('turns amber: every colour to the accent\'s hue, keeping its lightness', () => {
    const out = tintBody('<stop stop-color="#ff7ec1"/>', { tint: 'amber', accent: DARK }).match(/#[0-9a-f]{6}/)![0]
    // Within a degree or two: a hex colour rounds each channel.
    expect(Math.abs(hue(out) - hue(DARK))).toBeLessThanOrEqual(2)
    expect(hexToHsl(out)[2]).toBeCloseTo(hexToHsl('#ff7ec1')[2], 2)
    expect(tintBody('<path fill="#4a9dff"/>', NO_TINT)).toBe('<path fill="#4a9dff"/>')
  })

  it('tints Liquid glass\'s colour drawings only, toward each palette\'s own accent', () => {
    const sunset = iconArt('liquid', 'folder', 'regular', { tint: 'sunset', accent: DARK })!
    expect(sunset.body).toContain(DARK)
    expect(sunset.body).not.toContain('#4a9dff')
    expect(iconArt('liquid', 'folder', 'fill', { tint: 'sunset', accent: DARK })!.body).toBe(iconArt('liquid', 'folder', 'fill')!.body)
    expect(iconArt('solar', 'folder', 'regular', { tint: 'sunset', accent: DARK })!.body).toBe(iconArt('solar', 'folder')!.body)
    const dark = packReplacements('liquid', () => true, { tint: 'sunset', accent: DARK })['dsw-icon-search-outline-regular']!
    const light = packReplacements('liquid', () => true, { tint: 'sunset', accent: '#e8743b' })['dsw-icon-search-outline-regular']!
    expect(dark).toContain(DARK)
    expect(light).toContain('#e8743b')
  })

  it('reads only known tints, sunset by default', () => {
    expect(asIconTint('amber')).toBe('amber')
    expect(asIconTint('neon')).toBe('sunset')
    expect(asIconTint(undefined)).toBe('sunset')
  })
})

describe('DSH\'s icons', () => {
  it('replaces both weights of every mapped icon, per pack', () => {
    const phosphor = packReplacements('phosphor', () => true)
    expect(Object.keys(phosphor).length).toBe(Object.keys(DSH_ICON_MAP).length * 2)
    expect(phosphor['dsw-icon-search-outline-regular']).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 256 256" fill="currentColor"><path /)
    const liquid = packReplacements('liquid', () => true)
    // DSH requires a replacement's ids to start with its symbol's id.
    const search = liquid['dsw-icon-search-outline-regular']!
    expect(search).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24">/)
    const ids = [...search.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]!)
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) expect(id.startsWith('dsw-icon-search-outline-regular-')).toBe(true)
    expect(search).not.toMatch(/url\(#(?!dsw-icon-search-outline-regular-)/)
    const solar = packReplacements('solar', () => true)
    expect(solar['dsw-icon-search-outline-regular']).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24">/)
    expect(solar['dsw-icon-search-outline-medium']).not.toBe(solar['dsw-icon-search-outline-regular'])
    for (const doc of [...Object.values(phosphor), ...Object.values(solar)]) expect(doc).not.toMatch(/<style|<script|\sid=/)
  })

  it('replaces nothing in the DSH pack and leaves out icons this DSH build does not have', () => {
    expect(packReplacements('dsh', () => true)).toEqual({})
    expect(Object.keys(packReplacements('solar', id => id === 'dsw-icon-search-outline-regular'))).toEqual(['dsw-icon-search-outline-regular'])
  })

  it('writes a document DSH can parse', () => {
    const doc = svgDocument(iconArt('phosphor', 'check')!)
    const root = new DOMParser().parseFromString(doc, 'image/svg+xml').documentElement
    expect(root.getAttribute('viewBox')).toBe('0 0 256 256')
    expect(root.getAttribute('fill')).toBe('currentColor')
  })

  it('keeps the plain theme ids for Phosphor and names the pack otherwise', () => {
    expect(themeIdOf('dark')).toBe('vesta-dark')
    expect(themeIdOf('oled', 'solar')).toBe('vesta-oled-solar')
  })
})

describe('Icon', () => {
  it('gives each colour icon its own gradient ids', () => {
    render(<><Icon name="folder" pack="liquid" /><Icon name="folder" pack="liquid" /></>)
    const ids = [...document.querySelectorAll('svg [id]')].map(node => node.id)
    expect(ids.length).toBeGreaterThan(1)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('follows the page\'s pack, unless given its own', () => {
    render(<><Icon name="globe" /><Icon name="globe" pack="solar" /></>)
    const [page, own] = document.querySelectorAll('svg')
    expect(page!.getAttribute('data-vesta-icon-pack')).toBe('phosphor')
    act(() => { iconPackStore.set('solar') })
    expect(page!.getAttribute('data-vesta-icon-pack')).toBe('solar')
    expect(page!.innerHTML).toMatch(/stroke="currentColor"/)
    expect(own!.getAttribute('data-vesta-icon-pack')).toBe('solar')
  })
})

describe('Icons row', () => {
  it('shows the chosen pack and chooses another', () => {
    const chosen: string[] = []
    const props = {
      useIconPack: (select: (value: 'solar') => unknown) => select('solar'),
      useIconTint: (select: (value: 'sunset') => unknown) => select('sunset'),
      choosePack: (pack: string) => { chosen.push(pack) },
      chooseTint: () => undefined,
      t: (key: keyof typeof en) => en[key],
    } as unknown as IconRowProps
    render(<IconRow {...props} />)
    expect(screen.getByRole('radio', { name: 'Solar' }).getAttribute('aria-checked')).toBe('true')
    // Each tile draws its sample in its own pack.
    for (const pack of ['phosphor', 'solar', 'liquid', 'dsh']) {
      const drawn = [...document.querySelectorAll(`[data-vesta-icon-row] [data-vesta-choice="${pack}"] svg`)]
      expect(drawn.map(svg => svg.getAttribute('data-vesta-icon-pack'))).toEqual([pack, pack, pack])
    }
    fireEvent.click(screen.getByRole('radio', { name: 'DSH' }))
    expect(chosen).toEqual(['DSH'.toLowerCase()])
    // The tint belongs to Liquid glass: not offered for the other packs.
    expect(document.querySelector('[data-vesta-icon-tint]')).toBeNull()
  })

  it('offers Liquid glass\'s tint when Liquid is chosen', () => {
    const tints: string[] = []
    const props = {
      useIconPack: (select: (value: 'liquid') => unknown) => select('liquid'),
      useIconTint: (select: (value: 'sunset') => unknown) => select('sunset'),
      choosePack: () => undefined,
      chooseTint: (tint: string) => { tints.push(tint) },
      t: (key: keyof typeof en) => en[key],
    } as unknown as IconRowProps
    render(<IconRow {...props} />)
    expect(screen.getByRole('radio', { name: 'Sunset' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Amber' }))
    expect(tints).toEqual(['amber'])
  })
})


describe('switching packs on the page', () => {
  it('registers Liquid glass per tint, switches tint live, and tints the theme\'s own icons for the palette shown', async () => {
    const dsh = fakeDsh({ iconPack: 'liquid' })
    await settle()
    expect(dsh.active()).toBe('vesta-dark-liquid-sunset')
    expect(iconPackStore.tint()).toEqual({ tint: 'sunset', accent: '#f39462' })
    dsh.log.length = 0
    dsh.chooseTint('original')
    await settle()
    expect(dsh.active()).toBe('vesta-dark-liquid')
    expect(dsh.log.filter(line => line.includes('vesta-dark'))).toEqual(['register vesta-dark-liquid', 'set vesta-dark-liquid', 'dispose vesta-dark-liquid-sunset'])
    expect(iconPackStore.tint().tint).toBe('original')
    dsh.unload()
  })

  it('registers the palettes with the chosen accent and switches accent live, amber back by default', async () => {
    const dsh = fakeDsh({ accent: 'blue', iconPack: 'phosphor' })
    await settle()
    expect(dsh.active()).toBe('vesta-dark-blue')
    expect(dsh.themes.get('vesta-dark-blue')!.tokens!['--vesta-accent']).toBe('#6cb2ff')
    expect(dsh.themes.get('vesta-light-blue')!.tokens!['--vesta-on-accent']).toBe('#ffffff')
    expect(iconPackStore.tint().accent).toBe('#6cb2ff')
    dsh.log.length = 0
    await dsh.save('accent', 'amber')
    await settle()
    expect(dsh.active()).toBe('vesta-dark')
    expect(dsh.themes.get('vesta-dark')!.tokens!['--vesta-accent']).toBe('#f39462')
    expect(dsh.log.filter(line => line.includes('vesta-dark'))).toEqual(['register vesta-dark', 'set vesta-dark', 'dispose vesta-dark-blue'])
    dsh.unload()
  })

  it('starts with the saved pack', async () => {
    const dsh = fakeDsh({ iconPack: 'solar' })
    await settle()
    expect(dsh.active()).toBe('vesta-dark-solar')
    expect(iconPackStore.get()).toBe('solar')
    expect(Object.keys(dsh.themes.get('vesta-dark-solar')!.icons!).length).toBeGreaterThan(150)
    dsh.unload()
  })

  it('registers the new pack, switches to it, then removes the old one, never falling back to DSH\'s palette', async () => {
    const dsh = fakeDsh({ iconPack: 'phosphor' })
    await settle()
    expect(dsh.active()).toBe('vesta-dark')
    dsh.log.length = 0
    dsh.choose('solar')
    await settle()
    expect(dsh.active()).toBe('vesta-dark-solar')
    expect(iconPackStore.get()).toBe('solar')
    const order = dsh.log.filter(line => line.includes('vesta-dark') || line === 'reset to default')
    expect(order).toEqual(['register vesta-dark-solar', 'set vesta-dark-solar', 'dispose vesta-dark'])
    expect(dsh.themes.has('vesta-light')).toBe(false)
    // The DSH pack registers the palettes without replacements.
    dsh.choose('dsh')
    await settle()
    expect(dsh.active()).toBe('vesta-dark-dsh')
    expect(dsh.themes.get('vesta-dark-dsh')!.icons).toBeUndefined()
    dsh.unload()
    expect(dsh.themes.size).toBe(0)
  })
})

describe('inline icons', () => {
  it('draws every inline icon in every pack', () => {
    for (const pack of ICON_PACKS) {
      for (const icon of INLINE_ICONS) expect(iconArt(pack, icon.name, icon.weight ?? 'regular'), `${pack} ${icon.name}`).toBeDefined()
    }
  })

  it('recognises each icon by its drawing and never touches the sprite or the theme\'s own icons', () => {
    const split = INLINE_ICONS.find(icon => icon.from.includes('split'))!
    expect(inlineIconSelector(split)).toBe('svg:not([data-dsh-icon-sprite]):not([data-vesta-icon-pack]):has(path[d^="M13.5 1.5H2.5C1.94772 1.5"]):has(path[d^="M8 1.5V14.5"])')
    for (const icon of INLINE_ICONS) expect((icon.paths?.length ?? 0) + (icon.has?.length ?? 0), icon.from).toBeGreaterThan(0)
  })

  it('repaints them with the pack\'s drawing as a mask in the text colour, and leaves DSH\'s drawings in the DSH pack', () => {
    const sheet = inlineIconSheet('solar')
    expect(sheet.split('\n')).toHaveLength(INLINE_ICONS.length * 2)
    expect(sheet).toContain('mask:url("data:image/svg+xml,')
    expect(sheet).toContain('background-color:currentColor')
    expect(sheet).toContain('center/72% no-repeat')
    expect(inlineIconSheet('dsh')).toBe('')
    // Send sits on amber: it takes the selected-state drawing (one colour, the button's ink), not a full-colour one.
    expect(INLINE_ICONS.find(icon => icon.from.includes('send'))!.weight).toBe('fill')
    // Full-colour drawings are background images (their own documents), not masks in the text colour.
    const glass = inlineIconSheet('liquid').split('\n')
    const folder = glass.find(rule => rule.startsWith(inlineIconSelector(INLINE_ICONS.find(icon => icon.from.includes('FileTypeIcon folder'))!) + '{'))!
    expect(folder).toMatch(/\{background:url\("data:image\/svg\+xml,/)
    expect(folder).not.toContain('mask:')
  })

  it('matches the real markup', () => {
    // The composer's send arrow, as DSH 0.2.2-rc.5 draws it.
    document.body.innerHTML = '<svg viewBox="0 0 16 16"><path d="M8.3125 0.980183C8.66767 1.0531 8.97902 1.20418 9.2627 1.43233"/></svg>'
      + '<svg data-dsh-icon-sprite><symbol><path d="M8.3125 0.980183C8.66767"/></symbol></svg>'
    const send = INLINE_ICONS.find(icon => icon.name === 'arrow-up')!
    expect(document.querySelectorAll(inlineIconSelector(send))).toHaveLength(1)
  })
})

describe('window.vestaTheme', () => {
  it('gives same-origin pages the icons in the pack and tint shown, and tells them of changes', async () => {
    const { createVestaThemeApi } = await import('../src/client/theme/public-api.ts')
    const api = createVestaThemeApi()
    expect(api.version).toBe(1)
    expect(api.icons.names()).toEqual(expect.arrayContaining(['microphone', 'x', 'play', 'waveform', 'sliders-horizontal']))
    expect(api.icons.svg('no-such-icon')).toBeUndefined()
    let heard = 0
    const off = api.icons.subscribe(() => { heard++ })
    iconPackStore.set('solar')
    expect(api.icons.pack()).toBe('solar')
    expect(heard).toBe(1)
    iconPackStore.set('liquid')
    iconPackStore.setTint({ tint: 'sunset', accent: '#f39462' })
    const glass = api.icons.svg('microphone', 'regular', 'call-1')!
    expect(glass).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24">/)
    expect(glass).toContain('#f39462')
    for (const [, id] of glass.matchAll(/\sid="([^"]+)"/g)) expect(id!.startsWith('call-1-')).toBe(true)
    // The DSH pack draws through DSH's sprite, which other pages lack: they get the symbol's own drawing (DSH's), or
    // Phosphor's when this page has no such symbol.
    iconPackStore.set('dsh')
    expect(api.icons.svg('microphone')).not.toContain('<use ')
    document.body.insertAdjacentHTML('beforeend', '<svg data-dsh-icon-sprite><symbol id="dsw-icon-microphone-outline-regular" viewBox="0 0 16 16" fill="none" stroke-width="1"><path d="M5 2h6" stroke="currentColor"/></symbol></svg>')
    expect(api.icons.svg('microphone')).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke-width="1"><path d="M5 2h6" stroke="currentColor"></path></svg>')
    document.querySelector('[data-dsh-icon-sprite]')!.remove()
    off()
    iconPackStore.set('phosphor')
    expect(heard).toBe(4)
  })

  it('marks the page while a full-colour pack is shown, for the new-chat buttons', async () => {
    const dsh = fakeDsh({ iconPack: 'liquid' })
    await settle()
    expect(document.documentElement.hasAttribute('data-vesta-icon-colour')).toBe(true)
    dsh.choose('solar')
    await settle()
    expect(document.documentElement.hasAttribute('data-vesta-icon-colour')).toBe(false)
    dsh.choose('liquid')
    await settle()
    dsh.unload()
    expect(document.documentElement.hasAttribute('data-vesta-icon-colour')).toBe(false)
  })

  it('is published for the theme\'s lifetime only', async () => {
    const dsh = fakeDsh({})
    await settle()
    expect((window as unknown as { vestaTheme?: { version: number } }).vestaTheme?.version).toBe(1)
    dsh.unload()
    expect((window as unknown as { vestaTheme?: unknown }).vestaTheme).toBeUndefined()
  })
})
