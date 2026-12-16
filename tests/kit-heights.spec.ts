/**
 * The heights, held on the kit: a control is 28, 32, 36 or 44 high and nothing else; every control
 * draws its states from the same tokens; a full-round corner is a true circle in every engine.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(import.meta.dirname, '..', 'src')
const KIT = join(SRC, 'client', 'kit')

/** Every stylesheet under a folder. */
function sheets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sheets(path)
    return entry.name.endsWith('.css') ? [path] : []
  }).sort()
}

interface Rule { file: string; selector: string; body: string }

/** The innermost rules of a sheet (comments removed): selector and declarations. */
function rules(path: string): Rule[] {
  const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  return [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)].map(m => ({ file: relative(SRC, path), selector: m[1]!.trim().replace(/\s+/g, ' '), body: m[2]! }))
}

const kit = sheets(KIT).flatMap(rules)

/** A height from the allowed set: one of the four tokens (or the touch target, the 44 under its older name). */
const ALLOWED = /^var\(--vesta-(?:h-(?:28|32|36|44)|target)\)$/

/**
 * Heights in the kit that are not a control's, each with its reason. Anything else with a height must be in the set.
 */
const NOT_CONTROLS: Record<string, string> = {
  '.switch': 'reads --switch-h, which is checked below',
  '.thumb': 'the switch\'s thumb, derived from the switch height',
  '.grabber': 'a 4px drag mark, not a control',
  '.badge': 'a label, not a control (20: on the 4px grid)',
  '.dot': 'a state mark, not a control (24: on the 4px grid)',
  '.row + .row::before': 'the hairline between rows',
  '.sheet[data-detent=\'medium\']': 'a sheet detent',
  '.sheet[data-detent=\'large\']': 'a sheet detent',
  ':global(html[data-vesta-keyboard]) .layer': 'the sheet layer follows the visible area',
  '.sheet, .sheet[data-detent]': 'a desktop sheet sizes to its content',
  '.bar': 'the gallery bar: 44 plus the top safe area',
  '.gap': 'a spacer in the gallery',
}

describe('control heights in the kit', () => {
  const sized = kit.flatMap(rule => [...rule.body.matchAll(/(?<![\w-])(min-height|height)\s*:\s*([^;]+);/g)].map(m => ({ ...rule, property: m[1]!, value: m[2]!.trim() })))

  it('finds the kit\'s controls', () => {
    const selectors = sized.map(s => s.selector)
    for (const control of ['.small', '.medium', '.large', '.icon-small', '.icon-medium', '.icon-large', '.pill, .chip', '.segment', '.stepButton', '.row', '.close']) {
      expect(selectors, control).toContain(control)
    }
  })

  it('are 28, 32, 36 or 44, from the height tokens, and nothing else', () => {
    const failures = sized
      .filter(s => !(s.selector in NOT_CONTROLS) && s.value !== '0' && !ALLOWED.test(s.value))
      .map(s => `${s.file} ${s.selector} { ${s.property}: ${s.value} }`)
    expect(failures, failures.join('\n')).toEqual([])
  })

  it('keeps the exceptions honest: each still exists, and the switch is 28 with a mouse and 32 on touch', () => {
    const selectors = new Set(sized.map(s => s.selector))
    for (const selector of Object.keys(NOT_CONTROLS)) expect(selectors.has(selector), selector).toBe(true)
    const controls = readFileSync(join(KIT, 'Controls.module.css'), 'utf8')
    expect(controls.match(/--switch-h: [^;]+;/g)).toEqual(['--switch-h: var(--vesta-h-28);', '--switch-h: var(--vesta-h-32);'])
    // The restyled menus hold no switch of their own any more (the Capabilities panel is the theme's own control).
    expect(readFileSync(join(SRC, 'styles', 'menus.css'), 'utf8')).not.toContain('--switch-h')
  })

  it('gives square controls the same width as height', () => {
    for (const selector of ['.icon-small', '.icon-medium', '.icon-large', '.stepButton', '.close', '.leadIcon']) {
      const rule = kit.find(r => r.selector === selector)!
      const width = /(?<![\w-])width\s*:\s*([^;]+);/.exec(rule.body)?.[1]?.trim()
      const height = /(?<![\w-])height\s*:\s*([^;]+);/.exec(rule.body)?.[1]?.trim()
      expect(width, selector).toBe(height)
      expect(height, selector).toMatch(ALLOWED)
    }
  })
})

describe('control states in the kit', () => {
  // (keyframe steps are not states)
  const all = kit.filter(r => !/^(from|to|\d+%)$/.test(r.selector)).map(r => `${r.selector} { ${r.body} }`).join('\n')

  it('draw the focus ring, the press scale and the disabled opacity from the tokens only', () => {
    expect(all).not.toMatch(/outline\s*:\s*\d/)
    expect(all).not.toMatch(/outline-offset\s*:\s*-?\d/)
    expect(all).not.toMatch(/scale\(0?\.\d+\)/)
    expect(all.match(/opacity\s*:\s*0?\.4\d*\s*;/g)).toBeNull()
    expect(all).toContain('outline: var(--vesta-focus-width) solid var(--vesta-focus);')
    expect(all).toContain('transform: scale(var(--vesta-press-scale));')
    expect(all).toContain('opacity: var(--vesta-disabled-opacity);')
  })

  it('press buttons and pills in 80ms with the scale, and rows without it', () => {
    for (const selector of ['.button:active:not(:disabled), .iconButton:active:not(:disabled)', '.pill:active:not(:disabled), .chip:active:not(:disabled)']) {
      const rule = kit.find(r => r.selector === selector)!
      expect(rule.body, selector).toContain('color-mix(in srgb, var(--vesta-state-ink) 8%, var(--_bg))')
      expect(rule.body, selector).toContain('transform: scale(var(--vesta-press-scale));')
      expect(rule.body, selector).toContain('transition-duration: var(--vesta-dur-press);')
    }
    const row = kit.find(r => r.selector === '.rowButton:active')!
    expect(row.body).toContain('background: var(--vesta-pressed);')
    expect(row.body).not.toContain('scale')
  })

  it('hover at +4% and never with a colour of its own, except the accent fill (a written exception)', () => {
    const hovers = kit.filter(r => /:hover/.test(r.selector) && /background/.test(r.body))
    expect(hovers.length).toBeGreaterThan(5)
    const odd = hovers.filter(r => !/var\(--vesta-hover\)|var\(--vesta-state-ink\) 4%|var\(--vesta-selection\)/.test(r.body)).map(r => r.selector)
    expect(odd).toEqual(['.primary:hover:not(:disabled), .icon-accent:hover:not(:disabled)'])
  })

  it('finish every raised surface the same way and cast only the three shadows', () => {
    for (const selector of ['.card', '.group::after', '.pill, .chip', '.primary', '.secondary', '.icon-filled', '.sheet', '.toast', '.close']) {
      expect(kit.find(r => r.selector === selector)!.body, selector).toContain('var(--vesta-finish)')
    }
    // No shadow of its own anywhere in the kit: an offset-and-blur shadow comes from the scale.
    const own = kit.filter(r => /box-shadow\s*:[^;]*\d+px \d+px \d+px/.test(r.body)).map(r => r.selector)
    expect(own).toEqual([])
  })

  it('resets the browser\'s own button font and padding on every button base', () => {
    for (const selector of ['.button', '.iconButton', '.pill, .chip', '.switch', '.segment', '.stepButton', '.close', '.action', '.row', '.menuItem']) {
      const body = kit.find(r => r.selector === selector)!.body
      expect(body, selector).toMatch(/font: inherit;/)
      expect(body, selector).toMatch(/(?<![\w-])padding: /)
    }
  })
})

describe('full-round corners', () => {
  /** A radius that asks for a circle or a capsule. */
  const FULL = /(?<![\w-])border(?:-[a-z-]+)?-radius\s*:[^;]*(?:\b50%|\b100%|9{3,}px|--vesta-radius-full)[^;]*;/

  it('carry corner-shape: round in every stylesheet (DSH squircles every corner in Chromium otherwise)', () => {
    const missing = sheets(SRC).flatMap(rules)
      .filter(r => FULL.test(r.body) && !/corner-shape\s*:\s*round\s*;/.test(r.body))
      .map(r => `${r.file}: ${r.selector}`)
    expect(missing, missing.join('\n')).toEqual([])
  })

  it('are found by the check', () => {
    expect(FULL.test('border-radius: 50%;')).toBe(true)
    expect(FULL.test('border-radius: 999px;')).toBe(true)
    expect(FULL.test('border-top-left-radius: var(--vesta-radius-full);')).toBe(true)
    expect(FULL.test('border-radius: 30%;')).toBe(false)
    expect(FULL.test('border-radius: var(--vesta-radius-md);')).toBe(false)
  })
})

describe('the restyled menus and sheets (styles/menus.css)', () => {
  const menus = rules(join(SRC, 'styles', 'menus.css'))
  const text = readFileSync(join(SRC, 'styles', 'menus.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

  it('size every row and button from the allowed heights, rows with a second line included', () => {
    const odd = menus
      .flatMap(r => [...r.body.matchAll(/(?<![\w-])min-height\s*:\s*([^;]+);/g)].map(m => ({ selector: r.selector, value: m[1]!.trim() })))
      .filter(s => !ALLOWED.test(s.value) && s.value !== '0')
    expect(odd).toEqual([])
  })

  it('set every section caption as the overline', () => {
    const captions = menus.filter(r => /text-transform: uppercase/.test(r.body))
    expect(captions.map(r => r.selector)).toEqual([
      '[data-composer-card] [data-trigger-menu] [role=\'listbox\'] > [role=\'presentation\']',
      'html [data-menu-material] [role=\'presentation\']:not(:has([role=\'menuitem\'], [role=\'menuitemradio\'], [role=\'menuitemcheckbox\']))',
    ])
    for (const caption of captions) {
      for (const part of ['fs', 'lh', 'fw', 'tr']) expect(caption.body, caption.selector).toContain(`var(--vesta-${part}-overline)`)
    }
  })

  it('draw separators as device hairlines, rings and presses from the tokens, and no shadow outside the scale', () => {
    expect(text).not.toMatch(/0\.5px/)
    expect(text).not.toMatch(/outline\s*:\s*\d/)
    expect(text).not.toMatch(/scale\(0?\.9[0-57-9]\)/)
    expect(text).not.toMatch(/box-shadow\s*:[^;]*\d+px \d+px \d+px/)
    // Between rows that are controls the hairline is painted (a border would add to the row's height).
    expect(text.match(/background-size: 100% var\(--vesta-hairline\);/g)).toHaveLength(2)
    expect(text).toContain('border-top: var(--vesta-hairline) solid var(--vesta-separator);')
  })

  it('finish every sheet, group and menu, and use the sheet ground under grouped lists', () => {
    expect(text.match(/var\(--vesta-finish\)/g)!.length).toBeGreaterThanOrEqual(12)
    expect(text.match(/background: var\(--vesta-sheet\);/g)).toHaveLength(4)
    expect(text).toContain('--vesta-sheet-close: var(--vesta-h-28);')
  })
})
