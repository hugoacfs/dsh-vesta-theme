// @vitest-environment jsdom
/**
 * The page never shows DSH's built-in palette for a moment: when DSH's theme service drops the Vesta palette (it does
 * on any settings change, model and effort included) and the theme part switches straight back, the presenter leaves
 * the page as it was, and a real palette change only touches the properties that differ.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemePresenter, presentTheme, type ThemeSource } from '../src/client/frame/presenter.ts'
import type { ThemeSnapshot } from '../src/client/dsh.ts'
import { fakeDsh, settle } from './stubs/fake-dsh.ts'

/** Record every change to the page's root and body attributes (the style attribute included) and token removals. */
function watchPage() {
  const records: MutationRecord[] = []
  const observer = new MutationObserver((list) => { records.push(...list) })
  observer.observe(document.documentElement, { attributes: true, attributeOldValue: true })
  observer.observe(document.body, { attributes: true, attributeOldValue: true })
  const removed: string[] = []
  const original = CSSStyleDeclaration.prototype.removeProperty
  vi.spyOn(CSSStyleDeclaration.prototype, 'removeProperty').mockImplementation(function (this: CSSStyleDeclaration, name: string) {
    removed.push(name)
    return original.call(this, name)
  })
  return {
    records: () => { records.push(...observer.takeRecords()); return records },
    removed,
    stop: () => { observer.disconnect() },
  }
}

let teardown: (() => void)[] = []
afterEach(() => {
  for (const off of teardown.reverse()) off()
  teardown = []
  vi.restoreAllMocks()
})

describe('the theme presenter under DSH\'s settings echo', () => {
  it('keeps every --vesta-* token on the page when DSH drops the palette and the theme part puts it back', async () => {
    const dsh = fakeDsh({ iconPack: 'phosphor' })
    teardown.push(dsh.unload)
    await settle()
    expect(dsh.active()).toBe('vesta-dark')
    const presenter = new ThemePresenter()
    const stop = presentTheme(dsh.ctx as unknown as ThemeSource, presenter)
    teardown.push(() => { stop(); presenter.dispose() })
    const canvas = document.body.style.getPropertyValue('--vesta-canvas')
    expect(canvas).not.toBe('')

    const page = watchPage()
    teardown.push(page.stop)
    // A model or effort save: DSH's settings scope reports a change, DSH falls back to the saved "dark" preference.
    dsh.adoptSaved('dark')
    await settle()

    expect(dsh.log.slice(-2)).toEqual(['adopt dark', 'set vesta-dark'])
    expect(page.removed.filter(name => name.startsWith('--vesta-'))).toEqual([])
    expect(page.records()).toEqual([])
    expect(document.body.style.getPropertyValue('--vesta-canvas')).toBe(canvas)
    expect(document.body.style.getPropertyValue('--dsw-color-bg')).toBe('')
  })

  it('still follows a change that stands (DSH\'s own palette once the theme unloads)', async () => {
    const dsh = fakeDsh({})
    await settle()
    const presenter = new ThemePresenter()
    const stop = presentTheme(dsh.ctx as unknown as ThemeSource, presenter)
    teardown.push(() => { stop(); presenter.dispose() })
    dsh.unload()
    dsh.ctx.theme.setTheme('light')
    await settle()
    expect(document.body.style.getPropertyValue('--vesta-canvas')).toBe('')
    expect(document.body.style.getPropertyValue('--dsw-color-bg')).toBe('#ffffff')
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(document.body.hasAttribute('data-ds-dark-theme')).toBe(false)
  })
})

describe('a listener that reads the page during the change', () => {
  it('reads the new palette at once when the change is to one of the theme\'s own (DSH\'s terminal reads its colours so)', async () => {
    const dsh = fakeDsh({})
    teardown.push(dsh.unload)
    await settle()
    const presenter = new ThemePresenter()
    const stop = presentTheme(dsh.ctx as unknown as ThemeSource, presenter)
    teardown.push(() => { stop(); presenter.dispose() })
    const dark = document.body.style.getPropertyValue('--vesta-sidebar')
    const [otherId, other] = [...dsh.themes.entries()].find(([id, theme]) => id !== dsh.active() && theme.tokens?.['--vesta-sidebar'] !== undefined && theme.tokens['--vesta-sidebar'] !== dark)!
    // Registered after the presenter, as the terminal's subscription is: it reads the page in the change itself.
    const seen: string[] = []
    const off = dsh.ctx.on('theme/change', () => { seen.push(document.body.style.getPropertyValue('--vesta-sidebar')) })
    teardown.push(() => { if (typeof off === 'function') off() })
    dsh.ctx.theme.setTheme(otherId)
    expect(seen).toEqual([other.tokens!['--vesta-sidebar']])
  })
})

describe('applying a snapshot', () => {
  const snapshot = (tokens: Record<string, string>, colorScheme: 'light' | 'dark' = 'dark') => ({
    preference: 'dark',
    active: { id: 'x', colorScheme, tokens },
    fontSizes: { text: 15, code: 13, terminal: 13 },
    fontFamilies: { text: '', code: '', terminal: '' },
  }) as unknown as ThemeSnapshot

  it('changes nothing on the page when the snapshot carries the same theme', () => {
    const presenter = new ThemePresenter()
    teardown.push(() => { presenter.dispose() })
    presenter.apply(snapshot({ '--vesta-canvas': '#1c1815', '--vesta-sidebar': '#181512' }))
    const page = watchPage()
    teardown.push(page.stop)
    presenter.apply(snapshot({ '--vesta-canvas': '#1c1815', '--vesta-sidebar': '#181512' }))
    expect(page.records()).toEqual([])
    expect(page.removed).toEqual([])
  })

  it('sets only the tokens that differ and removes only those the new theme lacks', () => {
    const presenter = new ThemePresenter()
    teardown.push(() => { presenter.dispose() })
    presenter.apply(snapshot({ '--vesta-canvas': '#1c1815', '--vesta-sidebar': '#181512', '--vesta-old': '1px' }))
    const page = watchPage()
    teardown.push(page.stop)
    const set = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty')
    presenter.apply(snapshot({ '--vesta-canvas': '#f5efe6', '--vesta-sidebar': '#181512' }, 'light'))
    expect(page.removed).toEqual(['--vesta-old'])
    expect(set.mock.calls.map(call => call[0])).toEqual(['--vesta-canvas'])
    expect(document.body.style.getPropertyValue('--vesta-canvas')).toBe('#f5efe6')
    expect(document.body.style.getPropertyValue('--vesta-sidebar')).toBe('#181512')
    expect(document.body.hasAttribute('data-ds-dark-theme')).toBe(false)
  })
})
