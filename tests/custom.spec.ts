// @vitest-environment jsdom
/** The chosen font leads the page's text font; every stored font is declared for previews. */
import { describe, expect, it } from 'vitest'
import { fontSheet } from '../src/client/custom/index.ts'

const base = document.createElement('base')
base.href = 'https://example.com/harness/'
document.head.appendChild(base)

describe('font sheet', () => {
  const fonts = [{ id: 'a', type: 'font/woff2' }, { id: 'b', type: 'font/ttf' }]

  it('declares every stored font at its address under the page', () => {
    const sheet = fontSheet(fonts, '')
    expect(sheet).toContain("font-family:'vesta-font-a';src:url('https://example.com/harness/vesta-theme/assets/a')")
    expect(sheet).not.toContain('--dsh-font-family-text-default')
  })

  it('puts the chosen font first in the text font', () => {
    expect(fontSheet(fonts, 'b')).toContain("--dsh-font-family-text-default:'vesta-font-b', -apple-system")
  })

  it('ignores a choice that is not stored', () => {
    expect(fontSheet(fonts, 'gone')).not.toContain('--dsh-font-family-text-default')
  })
})
