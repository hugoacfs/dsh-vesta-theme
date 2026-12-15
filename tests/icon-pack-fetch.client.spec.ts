// @vitest-environment jsdom
/** Liquid glass is fetched only when chosen, shown once it arrives, and kept by the browser for the next page load. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ICON_PACK } from '../src/client/kit/icon-packs.ts'
import { iconPackStore } from '../src/client/kit/index.ts'
import { themeIdOf } from '../src/client/theme/appearance.ts'
import { ICON_PACK_FILES } from '../src/client/kit/icons.generated.ts'
import { fakeDsh, settle } from './stubs/fake-dsh.ts'

const FILE = ICON_PACK_FILES.liquid
const TEXT = readFileSync(join(__dirname, '../lib/icons', FILE), 'utf8')
const KEPT = 'vesta-theme.icon-pack:'

afterEach(() => { vi.unstubAllGlobals(); iconPackStore.set('phosphor') })

describe('fetching Liquid glass', () => {
  // These run in order: the first leaves the pack unfetched, the second fetches it for the rest of this module.
  it('keeps the icons in use, and says so once, when the file cannot be fetched', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 404 }))
    vi.stubGlobal('fetch', fetch)
    const dsh = fakeDsh({ iconPack: 'liquid' })
    for (let round = 0; round < 4; round++) await settle()
    expect(dsh.active()).toBe(themeIdOf('dark', DEFAULT_ICON_PACK))
    expect(iconPackStore.get()).toBe(DEFAULT_ICON_PACK)
    expect(dsh.log.filter(line => line.startsWith('report icons'))).toHaveLength(1)
    dsh.unload()
  })

  it('fetches the file once when chosen, then switches to it, and keeps a copy in place of older ones', async () => {
    localStorage.setItem(`${KEPT}liquid-0000000000.json`, '{}')
    const fetch = vi.fn(async (_url: string) => new Response(TEXT, { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    const dsh = fakeDsh({})
    await settle()
    dsh.choose('liquid')
    // Until the file arrives, the page keeps its icons.
    expect(dsh.active()).toBe(themeIdOf('dark', DEFAULT_ICON_PACK))
    for (let round = 0; round < 4; round++) await settle()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(String(fetch.mock.calls[0]![0])).toMatch(new RegExp(`/vesta-theme/icons/${FILE}$`))
    // Liquid glass starts in the sunset tint.
    expect(dsh.active()).toBe('vesta-dark-liquid-sunset')
    expect(iconPackStore.get()).toBe('liquid')
    expect(Object.keys(dsh.themes.get('vesta-dark-liquid-sunset')!.icons!).length).toBeGreaterThan(150)
    expect(localStorage.getItem(KEPT + FILE)).toBe(TEXT)
    expect(localStorage.getItem(`${KEPT}liquid-0000000000.json`)).toBeNull()
    dsh.unload()
  })
})

describe('a later page load', () => {
  it('draws Liquid glass from the browser\'s copy at once, without a request', async () => {
    vi.resetModules()
    localStorage.setItem(KEPT + FILE, TEXT)
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const packs = await import('../src/client/kit/icon-packs.ts')
    expect(packs.packReady('liquid')).toBe(false)
    expect(packs.restoreIconPack('liquid')).toBe(true)
    expect(packs.iconArt('liquid', 'folder')!.colour).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('ignores a damaged copy and fetches instead', async () => {
    vi.resetModules()
    localStorage.setItem(KEPT + FILE, '{"colour": 1}')
    const packs = await import('../src/client/kit/icon-packs.ts')
    expect(packs.restoreIconPack('liquid')).toBe(false)
  })
})
