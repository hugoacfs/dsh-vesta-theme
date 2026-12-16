import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * A ratchet on raw values in the stylesheets. Colours, type sizes, durations and curves belong to the token layer
 * (`src/client/theme/palettes.ts`); the sheets read them as `var(--vesta-*)`. The Hearth work is retiring the raw
 * values that remain, so each count may only go down: this test fails when a count rises above its baseline, and
 * the baseline is lowered (never raised) as the counts fall.
 */
// Counted at 7c0f2a6: 12 / 136 / 103 / 10; lowered after the first Hearth wave merged.
const BASELINE = {
  /** `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, fallbacks inside `var()` included. */
  hexColours: 6,
  /** `font-size` declarations with a px length anywhere in the value. */
  pxFontSizes: 8,
  /** Literal times (`120ms`, `0.2s`) anywhere in a sheet. */
  durations: 24,
  /** Literal `cubic-bezier()` curves. */
  cubicBeziers: 0,
} as const

const SRC = join(import.meta.dirname, '..', 'src')

/** Every stylesheet under `src`, CSS modules included. */
function sheets(dir: string = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sheets(path)
    return entry.name.endsWith('.css') ? [path] : []
  }).sort()
}

/** A sheet without its comments, so prose and commented-out code do not count. */
const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '')

const PATTERNS: Record<keyof typeof BASELINE, RegExp> = {
  hexColours: /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi,
  pxFontSizes: /(?<![\w-])font-size\s*:[^;{}]*?\d*\.?\d+px[^;{}]*/gi,
  durations: /(?<![\w#.-])\d*\.?\d+m?s(?![\w-])/gi,
  cubicBeziers: /cubic-bezier\(/gi,
}

/**
 * Count the raw values of one kind.
 * @param css - a sheet's text.
 * @param kind - the kind of raw value.
 * @returns how many the sheet holds, comments left out.
 */
function countRaw(css: string, kind: keyof typeof BASELINE): number {
  return withoutComments(css).match(PATTERNS[kind])?.length ?? 0
}

describe('the raw-value counters', () => {
  it('count hex colours of every length, not ids or comments', () => {
    expect(countRaw('a { color: #fff; background: var(--x, #c77700); border-color: #11223344 }', 'hexColours')).toBe(3)
    expect(countRaw('/* #fff */ #root { color: var(--vesta-label-1) }', 'hexColours')).toBe(0)
  })

  it('count px font sizes, inside functions too, and nothing set from a token', () => {
    expect(countRaw('a { font-size: 13px } b { font-size: max(16px, 1em) }', 'pxFontSizes')).toBe(2)
    expect(countRaw('a { font-size: var(--vesta-fs-body); line-height: 22px; --font-size-x: 1em }', 'pxFontSizes')).toBe(0)
  })

  it('count literal times and curves, not tokens', () => {
    expect(countRaw('a { transition: opacity 120ms ease, transform .2s; animation-delay: 1s }', 'durations')).toBe(3)
    expect(countRaw('a { transition: opacity var(--vesta-dur-fast) var(--vesta-ease-standard); width: 2rems }', 'durations')).toBe(0)
    expect(countRaw('a { transition-timing-function: cubic-bezier(0.2, 0, 0, 1) }', 'cubicBeziers')).toBe(1)
  })
})

describe('raw values in the stylesheets', () => {
  const files = sheets().map(path => ({ name: relative(SRC, path), css: readFileSync(path, 'utf8') }))

  it('finds the stylesheets', () => {
    expect(files.length).toBeGreaterThan(5)
    expect(files.some(f => f.name.endsWith('.module.css'))).toBe(true)
  })

  it.each(Object.keys(BASELINE) as (keyof typeof BASELINE)[])('%s do not rise above the baseline', (kind) => {
    const perFile = files.map(f => ({ name: f.name, count: countRaw(f.css, kind) })).filter(f => f.count > 0)
    const total = perFile.reduce((sum, f) => sum + f.count, 0)
    const where = perFile.sort((a, b) => b.count - a.count).map(f => `${f.name}: ${f.count}`).join(', ')
    expect(total, `${kind}: ${total} now, baseline ${BASELINE[kind]}. Use a --vesta-* token instead of a new raw value. Counts: ${where}`)
      .toBeLessThanOrEqual(BASELINE[kind])
  })
})
