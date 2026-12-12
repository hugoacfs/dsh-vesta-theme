// @vitest-environment jsdom
/**
 * The font packs (IBM Plex default, Fira, Geist, System): each pack's stacks fall back to the system fonts; every
 * packaged face is declared at the theme's fonts address under the page; a chosen pack sets the text, code and title
 * stacks, System sets nothing (the palettes' stacks stay); an uploaded font still leads the pack; and every file the
 * manifest names is in the bundle, with each family's licence.
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { asFontPack, packSheet, packStacks } from '../src/client/theme/fontpacks.ts'
import { FONT_PACK_FACES } from '../src/client/theme/fonts.generated.ts'
import { FONT_CODE, FONT_DISPLAY, FONT_TEXT } from '../src/client/theme/palettes.ts'
import { fontSheet } from '../src/client/custom/index.ts'

describe('font packs', () => {
  it('reads a stored pack, defaulting to IBM Plex', () => {
    expect(asFontPack('geist')).toBe('geist')
    expect(asFontPack('system')).toBe('system')
    expect(asFontPack('comic-sans')).toBe('plex')
    expect(asFontPack(undefined)).toBe('plex')
  })

  it('keeps the system stacks as System, and behind every pack', () => {
    expect(packStacks('system')).toEqual({ text: FONT_TEXT, code: FONT_CODE, display: FONT_DISPLAY })
    expect(packStacks('plex')).toEqual({
      text: `'Vesta IBM Plex Sans', ${FONT_TEXT}`, code: `'Vesta IBM Plex Mono', ${FONT_CODE}`, display: `'Vesta IBM Plex Sans', ${FONT_DISPLAY}`,
    })
  })

  it('declares every packaged face at the fonts address, and sets the chosen pack (System sets nothing)', () => {
    const sheet = packSheet('fira')
    const count = Object.values(FONT_PACK_FACES).reduce((n, pack) => n + pack.faces.length, 0)
    expect(sheet.match(/@font-face/g)).toHaveLength(count)
    expect(sheet).toContain(`src:url('${new URL('vesta-theme/fonts/', document.baseURI).href}`)
    expect(sheet).toContain("--dsh-font-family-code-default:'Vesta Fira Code'")
    expect(packSheet('system')).not.toContain('--dsh-font-family-text-default')
  })

  it('lets an uploaded font lead the pack, coming after it in the sheet', () => {
    const sheet = fontSheet([{ id: 'up', type: 'font/woff2' }], 'up', 'geist')
    expect(sheet.lastIndexOf("--dsh-font-family-text-default:'vesta-font-up', 'Vesta Geist'")).toBeGreaterThan(sheet.indexOf("--dsh-font-family-text-default:'Vesta Geist'"))
  })

  it('has every file the manifest names in the bundle, with a licence per family', () => {
    const dir = join(import.meta.dirname, '../lib/fonts')
    for (const pack of Object.values(FONT_PACK_FACES)) for (const face of pack.faces) expect(existsSync(join(dir, face.file)), face.file).toBe(true)
    expect(readdirSync(dir).filter(file => file.startsWith('LICENSE-'))).toHaveLength(6)
  })
})
