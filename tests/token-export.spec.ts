import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { FONT_CODE, FONT_TEXT, PALETTES, paletteTokens, withAccent, type Palette, type PaletteId } from '../src/client/theme/palettes.ts'

// The token export (scripts/gen-tokens.mjs) is what pages and apps outside DSH read instead of copying colours. These
// specs run the real script and hold every file it writes to `paletteTokens()`, so the export cannot drift.

type Tokens = Record<string, string>
const IDS = ['oled', 'dark', 'light'] as const satisfies readonly PaletteId[]

/** What the export must carry for a palette: every `--vesta-*` token, plus the text and code stacks under our names. */
function expected(p: Palette): Tokens {
  const tokens: Tokens = { '--vesta-font-text': FONT_TEXT, '--vesta-font-code': FONT_CODE }
  for (const [name, value] of Object.entries(paletteTokens(p))) if (name.startsWith('--vesta-')) tokens[name] = String(value)
  return tokens
}

interface Rule { selector: string; media: string; decls: Tokens }

/** A parser for the export's own CSS: rules, `@media` around or inside them, and declarations. */
function parse(css: string): Rule[] {
  const rules: Rule[] = []
  const stack: { selector: string; media: string; rule?: Rule }[] = [{ selector: '', media: '' }]
  let text = ''
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const top = () => stack[stack.length - 1]!
  const rule = () => {
    const at = top()
    if (!at.rule) rules.push(at.rule = { selector: at.selector, media: at.media, decls: {} })
    return at.rule
  }
  for (const ch of source) {
    if (ch === '{') {
      const head = text.trim()
      const at = top()
      stack.push(head.startsWith('@media') ? { selector: at.selector, media: head.slice(6).trim() } : { selector: head, media: at.media })
      text = ''
    } else if (ch === '}') {
      expect(text.trim(), 'every declaration ends with a semicolon').toBe('')
      stack.pop()
      text = ''
    } else if (ch === ';') {
      const colon = text.indexOf(':')
      rule().decls[text.slice(0, colon).trim()] = text.slice(colon + 1).trim()
      text = ''
    } else text += ch
  }
  expect(stack).toHaveLength(1)
  return rules
}

/** The custom properties an element gets: the rules that match it, later ones winning (all are one attribute or :root). */
function cascade(rules: Rule[], palette: PaletteId | null, systemDark: boolean): Tokens {
  const out: Tokens = {}
  for (const r of rules) {
    const selected = r.selector === ':root' || (palette !== null && r.selector === `[data-vesta-palette="${palette}"]`)
    const media = r.media === '' || (r.media === '(prefers-color-scheme: dark)' && systemDark) || (r.media === '(prefers-color-scheme: light)' && !systemDark)
    if (selected && media) Object.assign(out, r.decls)
  }
  const { 'color-scheme': _scheme, ...tokens } = out
  return tokens
}

const colour = /^#[0-9a-f]{6}$|^rgba?\(/i
const swiftName = (token: string) => token.replace(/^--vesta-/, '').replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())
function swiftColour(value: string): string {
  if (value.startsWith('#')) return `c(0x${value.slice(1).toLowerCase()})`
  const [r, g, b, a] = value.slice(value.indexOf('(') + 1, -1).split(',').map(Number) as [number, number, number, number | undefined]
  const hex = [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
  return a === undefined || a === 1 ? `c(0x${hex})` : `c(0x${hex}, ${a})`
}

let dir = ''
const read = (name: string) => readFileSync(join(dir, name), 'utf8')

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'vesta-tokens-'))
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/gen-tokens.mjs', import.meta.url)), '--out', dir], { stdio: 'pipe' })
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('token export', () => {
  it('exports a useful token list', () => {
    const names = Object.keys(expected(PALETTES.dark))
    expect(names.length).toBeGreaterThan(60)
    expect(names).toEqual(expect.arrayContaining(['--vesta-canvas', '--vesta-label-1', '--vesta-accent', '--vesta-fs-body', '--vesta-space-16', '--vesta-font-text']))
    expect(names.every(n => n.startsWith('--vesta-'))).toBe(true)
  })

  describe.each(IDS)('palette %s', (id) => {
    it('tokens.json holds paletteTokens()', () => {
      const json = JSON.parse(read('tokens.json'))
      expect(json.palettes[id].scheme).toBe(PALETTES[id].scheme)
      expect(json.palettes[id].tokens).toEqual(expected(PALETTES[id]))
    })

    it('tokens.json holds the blue accent as its differences', () => {
      const json = JSON.parse(read('tokens.json'))
      expect({ ...json.palettes[id].tokens, ...json.accents.blue[id] }).toEqual(expected(withAccent(PALETTES[id], 'blue')))
    })

    it.each(['vesta-tokens.css', 'vesta-tokens.flat.css'])('%s gives the palette when it is forced, whatever the system shows', (file) => {
      const rules = parse(read(file))
      expect(cascade(rules, id, false)).toEqual(expected(PALETTES[id]))
      expect(cascade(rules, id, true)).toEqual(expected(PALETTES[id]))
      expect(rules.find(r => r.selector === `[data-vesta-palette="${id}"]`)?.decls['color-scheme']).toBe(PALETTES[id].scheme)
    })

    it('the flat file\'s block is complete on its own', () => {
      const block = parse(read('vesta-tokens.flat.css')).find(r => r.selector === `[data-vesta-palette="${id}"]`)!
      const { 'color-scheme': _scheme, ...tokens } = block.decls
      expect(tokens).toEqual(expected(PALETTES[id]))
    })

    it('VestaTheme.swift carries every colour', () => {
      const swift = read('VestaTheme.swift')
      const block = swift.slice(swift.indexOf(`static let ${id} = VestaPalette(`), swift.indexOf(')\n\n', swift.indexOf(`static let ${id} = VestaPalette(`)))
      const json = JSON.parse(read('tokens.json'))
      const colours = Object.entries(expected(PALETTES[id])).filter(([, v]) => colour.test(v))
      expect(colours.length).toBeGreaterThan(25)
      for (const [name, value] of colours) {
        const line = `${swiftName(name)}: ${json.shared.includes(name) ? 'Color = ' : ''}${swiftColour(value)}`
        expect(json.shared.includes(name) ? swift : block, name).toContain(line)
      }
    })
  })

  it.each(['vesta-tokens.css', 'vesta-tokens.flat.css'])('%s follows the system at :root: Light, and Dark in dark mode', (file) => {
    const rules = parse(read(file))
    expect(cascade(rules, null, false)).toEqual(expected(PALETTES.light))
    expect(cascade(rules, null, true)).toEqual(expected(PALETTES.dark))
  })

  it('the flat file uses no nesting and shows Dark where the engine knows no colour scheme', () => {
    const css = read('vesta-tokens.flat.css')
    const rules = parse(css)
    // No media query inside a rule, and none but the scheme query around one.
    expect(css.match(/@[a-z-]+[^{]*/g)?.map(s => s.trim())).toEqual(['@media (prefers-color-scheme: light)'])
    expect(css.indexOf('@media')).toBeGreaterThan(css.indexOf(':root'))
    expect(/\{[^}]*@media/.test(css.replace(/\/\*[\s\S]*?\*\//g, ''))).toBe(false)
    const { 'color-scheme': scheme, ...base } = rules.find(r => r.selector === ':root' && r.media === '')!.decls
    expect(scheme).toBe('dark')
    expect(base).toEqual(expected(PALETTES.dark))
  })

  it('VestaTheme.swift carries the shared sizes, durations and type styles', () => {
    const swift = read('VestaTheme.swift')
    const tokens = expected(PALETTES.dark)
    for (const [name, value] of Object.entries(tokens)) {
      const px = /^(\d+)px$/.exec(value)
      const ms = /^(\d+)ms$/.exec(value)
      if (px) expect(swift, name).toContain(`static let ${swiftName(name)}: CGFloat = ${px[1]}\n`)
      if (ms) expect(swift, name).toContain(`static let ${swiftName(name)}: Double = ${Number(ms[1]) / 1000}\n`)
    }
    expect(swift).toMatch(/case display, title1, .*body.*overline/)
    expect(swift).toContain('static let oledBlue = VestaPalette(')
  })

  it('the demo page reads only the token file and shows each palette', () => {
    const html = read('demo.html')
    expect(html).toContain('<link rel="stylesheet" href="vesta-tokens.css">')
    for (const id of IDS) expect(html).toContain(`<section class="panel" data-vesta-palette="${id}">`)
    // Its own styles carry no colour of their own.
    const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'))
    expect(style).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
  })
})
