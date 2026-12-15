import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(import.meta.dirname, '..', 'src', 'styles', 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** The declarations of the first rule whose selector contains `needle`. */
function rule(needle: string): string {
  const at = css.indexOf(needle)
  if (at < 0) throw new Error(`no rule for ${needle}`)
  const open = css.indexOf('{', at)
  return css.slice(open + 1, css.indexOf('}', open))
}

describe('the global sheet\'s finishing touches', () => {
  it('draws the keyboard focus ring in the accent ink, 2px wide and 2px off, only for :focus-visible', () => {
    const selector = css.slice(css.indexOf(':where([data-vesta-shell], [role=\'dialog\'])'), css.indexOf('outline: var(--vesta-focus-width) solid var(--vesta-focus'))
    expect(selector).toContain(':focus-visible')
    expect(selector).toContain('[role=\'switch\']')
    // Anything else in the tab order (DSH's header title crumb is a span with a tabindex) gets the same ring, not the
    // browser's blue one; the composer's text field keeps its own focus look.
    expect(selector).toContain('[tabindex]:not([tabindex=\'-1\'], [contenteditable])')
    expect(rule('):focus-visible')).toMatch(/outline: var\(--vesta-focus-width\) solid var\(--vesta-focus\);\s*outline-offset: var\(--vesta-focus-offset\);/)
    // Never a ring on plain :focus (a tap or click).
    expect(css).not.toMatch(/:focus(?!-visible|-within)[^{]*\{[^}]*outline: 2px/)
  })

  it('washes selected text in the palette\'s own colour and leaves the text its ink', () => {
    expect(css).toMatch(/(?<![\w\]) ])::selection\s*\{\s*background: var\(--vesta-text-selection\);\s*\}/)
    expect(css.match(/::selection/g)).toHaveLength(1)
  })

  it('keeps a real outline under forced colours, in a system colour', () => {
    const block = css.slice(css.indexOf('@media (forced-colors: active)'))
    expect(block).toMatch(/:focus-visible\s*\{\s*outline: 2px solid Highlight !important;/)
  })

  it('gives figures one width per digit and balances headings, without adding weight to the cascade', () => {
    expect(css).toMatch(/:where\(time, [^)]*\[role='timer'\][^{]*\)\s*\{\s*font-variant-numeric: tabular-nums;/)
    expect(css).toMatch(/:where\(h1, h2, h3, h4, h5, h6, \[role='heading'\]\)\s*\{\s*text-wrap: balance;/)
  })

  it('turns subpixel smoothing off for dark schemes only', () => {
    expect(rule('body[data-ds-dark-theme]')).toContain('-webkit-font-smoothing: antialiased')
    expect(css.match(/font-smoothing/g)).toHaveLength(2)
  })
})
