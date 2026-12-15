// @vitest-environment jsdom
/** Hearth's quiet composer: one setup pill on the band and the others only off their defaults, telemetry out of sight
 * (the context warning aside), one trailing button that changes job, the glow under the bubble and the pilot light
 * while a turn runs, a pressed state on every control. The markup mirrors DSH's composer (InputBar) and the plugins'
 * band controls. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { dressComposerCard } from '../src/client/composer/hearth.ts'
import { composerPlaceholder, cssString } from '../src/client/composer/index.ts'

const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = sheet
  document.head.append(style)
})
afterEach(() => {
  document.body.replaceChildren()
  document.documentElement.removeAttribute('data-vesta-keyboard')
})

interface Options { setup?: boolean; access?: 'default' | 'other'; capsOff?: boolean; suggestion?: boolean; draft?: boolean; primary?: 'send' | 'stop'; running?: boolean; context?: number }

function composer({ setup = true, access = 'default', capsOff = false, suggestion = false, draft = false, primary = 'send', running = false, context = 11 }: Options = {}): HTMLElement {
  const glyph = primary === 'stop' ? '<rect x="3" y="3" width="10" height="10"></rect>' : '<path d="M8 1"></path>'
  const disabled = primary === 'send' && !draft ? ' disabled' : ''
  document.body.innerHTML = `
    ${running ? '<div data-chat-running></div>' : ''}
    <div id="bar">
      <div data-composer-card="true">
        <div data-input-scroll="true" id="scroll"><div><div data-composer-input="true" role="textbox">${draft ? '<p>S</p>' : ''}</div>${draft ? '' : '<div data-composer-placeholder="true"></div>'}</div></div>
        <div id="row">
          <div id="tools">
            <button id="add" type="button"><svg data-icon="dsw-icon-plus-outline-medium"></svg></button>
            <input type="file" hidden>
            <div id="modes">
              <div data-slot="conversation.input.permission"><button id="access" type="button" data-vesta-chip="access"${access === 'default' ? ' data-default=""' : ''} aria-label="Access: Read only"></button></div>
              <div data-slot="conversation.input.plan"></div>
            </div>
            <div data-slot="conversation.input.left"><span id="caps-wrap"><button id="caps" type="button" data-vesta-chip="capabilities" data-composer-control${capsOff ? ' data-restricted=""' : ''} aria-label="Capabilities"></button></span></div>
          </div>
          <div id="trailing">
            <div id="standard">
              <div data-slot="conversation.input.right"><span id="profile-wrap"><button id="profile" type="button" data-composer-control data-working-profile aria-label="Working profile: Learning${suggestion ? ' — Review suggestion' : ''}"></button></span></div>
              <div data-slot="conversation.input.model">${setup ? '<button id="setup" type="button" data-vesta-chip="model"></button>' : '<button id="dsh-model" type="button"></button>'}</div>
            </div>
            <button id="send" type="button" aria-busy="false"${disabled}><svg>${glyph}</svg></button>
          </div>
        </div>
      </div>
      <div data-composer-dock="true" id="dock">
        <div data-slot="conversation.composer.dock">
          <span data-composer-stat="activity" id="activity-stat"><button id="activity-pill" type="button" aria-haspopup="dialog" aria-expanded="false"><svg></svg><span>9 turns</span></button></span>
        </div>
        <span id="ring-wrap"><button id="ring" type="button" aria-label="${context}% of context used" aria-haspopup="dialog" aria-expanded="false"><svg></svg><span>${context}%</span></button></span>
      </div>
    </div>`
  return document.querySelector<HTMLElement>('[data-composer-card]')!
}

const style = (id: string) => getComputedStyle(document.getElementById(id)!)
const clear = ['transparent', 'rgba(0, 0, 0, 0)']

describe('the band', () => {
  it('always shows the access, Capabilities, working profile and model pills, at their defaults too', () => {
    for (const options of [{}, { access: 'other', capsOff: true, suggestion: true }, { setup: false }] as Options[]) {
      composer(options)
      for (const id of ['access', 'caps', 'profile', options.setup === false ? 'dsh-model' : 'setup']) expect(style(id).display, id).not.toBe('none')
    }
    // No rule takes a pill off the band for being at its default.
    expect(sheet).not.toMatch(/\[data-default\][^{]*\{\s*display: none/)
    expect(sheet).not.toContain(':has([data-vesta-setup])')
  })

  it('keeps every pill on a narrow composer: the access pill goes down to its glyph, a risky mode keeps its words while they fit', () => {
    const chips = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/client/composer/Chips.module.css'), 'utf8')
    const narrow = chips.split('@container (max-width: 560px) {')[1]!.split('\n}\n')[0]!
    expect(narrow).toMatch(/\.chip\[data-vesta-chip='access'\]:not\(\[data-elevated\]\) \.chipLabel \{\s*display: none;/)
    expect(narrow.match(/display: none/g)).toHaveLength(1)
    // On a phone's card a risky mode's words would be cut to a letter: the warning shield stays on the warning's wash.
    const phone = chips.split('@container (max-width: 440px) {')[1]!.split('\n}\n')[0]!
    expect(phone).toMatch(/\.chip\[data-vesta-chip='access'\]\[data-elevated\] \.chipLabel \{\s*display: none;/)
    expect(phone.match(/display: none/g)).toHaveLength(1)
    expect(phone).not.toMatch(/background/)
  })

  it('stays in sight while the phone\'s keyboard is open (the pills share the card\'s foot with send); the statistics step aside', () => {
    composer({ access: 'other' })
    document.documentElement.setAttribute('data-vesta-keyboard', '')
    for (const id of ['setup', 'access', 'caps-wrap', 'profile-wrap']) expect(style(id).display).not.toBe('none')
    expect(style('dock').display).toBe('none')
  })
})

describe('the statistics under the composer', () => {
  const stats = sheet.split('/* The statistics under the composer (DSH\'s dock')[1]!.split('/* One trailing button that changes job')[0]!

  it('are always in sight: a quiet caption row, not something a pointer reveals', () => {
    composer()
    for (const id of ['activity-stat', 'ring-wrap']) {
      expect(style(id).opacity).not.toBe('0')
      expect(style(id).display).not.toBe('none')
      expect(style(id).visibility).not.toBe('hidden')
    }
    expect(style('activity-pill').color).toBe('var(--vesta-label-3)')
    expect(style('activity-pill').fontSize).toBe('var(--vesta-fs-caption)')
    expect(stats).not.toMatch(/opacity|visibility/)
  })

  it('show nothing on hover alone: a pointer only adds the wash to a reading that is already there', () => {
    for (const block of stats.match(/@media \(hover: hover\) \{[\s\S]*?\n\}\n/g) ?? []) {
      expect(block.match(/[\w-]+(?=: [^h])/g)).toEqual(['background', 'color'])
    }
    expect(stats.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}\n/g, '')).not.toContain(':hover')
  })

  it('show every reading whole at any width: none goes down to an icon with its figure in a tooltip', () => {
    expect(stats).not.toContain('@container')
    composer()
    expect(getComputedStyle(document.querySelector('#activity-pill > span')!).display).not.toBe('none')
  })

  it('are a compact row on a touch screen (the token reading and the context ring), with full touch targets', () => {
    const touch = stats.split('/* Touch screens: the compact row')[1]!.split('/* While the phone\'s keyboard is open')[0]!
    expect(touch).toMatch(/@media \(pointer: coarse\) \{\n  \[data-composer-dock\] \[data-composer-stat='activity'\] \{\n    display: none;/)
    // Only the activity reading steps back; the row, the ring and the token reading stay.
    expect(touch.match(/display: none/g)).toHaveLength(1)
    expect(touch).toContain('inset: calc((var(--vesta-composer-stat) - var(--vesta-target)) / 2) 0;')
  })
})

describe('the context ring', () => {
  it('takes the warning colour once 80% of the context is used', () => {
    for (const context of [80, 87, 93, 100]) {
      composer({ context })
      expect(style('ring').color, `${context}%`).toBe('var(--vesta-warn)')
    }
  })

  it('is a quiet reading below that, single figures included', () => {
    for (const context of [0, 8, 9, 10, 45, 79]) {
      composer({ context })
      expect(style('ring').color, `${context}%`).toBe('var(--vesta-label-3)')
    }
  })
})

describe('the trailing button', () => {
  it('is a grey arrow on nothing while there is nothing to send', () => {
    composer()
    expect(clear).toContain(style('send').backgroundColor)
    expect(style('send').color).toBe('var(--vesta-label-3)')
  })

  it('fills with the ember once there is something to send', () => {
    composer({ draft: true })
    expect(style('send').backgroundColor).toBe('var(--vesta-accent)')
    expect(style('send').color).toBe('var(--vesta-on-accent)')
  })

  it('is a square on a grey disc while a turn runs, never the ember', () => {
    composer({ primary: 'stop', running: true })
    expect(style('send').backgroundColor).toBe('var(--vesta-fill)')
    expect(style('send').color).toBe('var(--vesta-label-1)')
  })

  it('brings each new glyph in, and the voice and send exchange, on the motion tokens and the one standard curve; still under reduced motion', () => {
    expect(sheet).toMatch(/\[data-composer-card\] > div:last-child > div:last-child > button > svg > \* \{[^}]*animation: vesta-composer-glyph var\(--vesta-dur-base\) var\(--vesta-ease-standard\) backwards;/)
    expect(sheet).toMatch(/@keyframes vesta-composer-glyph \{\n  from \{ opacity: 0; transform: scale\(0\.4\) rotate\(-90deg\); \}/)
    expect(sheet).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*button > svg > \* \{\n    animation: none;/)
    const seat = sheet.split('/* One trailing button that changes job')[1]!.split('/* The text is two lines tall when empty')[0]!
    expect(seat).not.toMatch(/\d+ms|cubic-bezier/)
    // No bounce outside the sheets: nothing in the composer is on the spring.
    const composerSheet = sheet.split('/* ── Composer: airy chrome')[1]!.split('/* ── Vesta\'s Capabilities')[0]!
    expect(composerSheet).not.toContain('--vesta-ease-spring')
  })
})

/** The theme's own layers in the card (composer/hearth.ts puts them there). */
function dressed(options: Options = {}): HTMLElement {
  const card = composer(options)
  dressComposerCard(card)
  return card
}
const RUNNING = ':is(body:has([data-chat-running]) [data-composer-card], [data-composer-card]:has(> div:last-child > div:last-child > button[type] > svg > rect))'

describe('a running turn', () => {
  const pilot = (card: Element) => getComputedStyle(card.querySelector('[data-vesta-pilot]')!)
  const edge = (card: Element) => getComputedStyle(card).getPropertyValue('--vesta-composer-edge')

  it('is said once: the pilot light breathes and the card takes one quiet edge; no glow layer, no ring', () => {
    const card = dressed({ running: true })
    expect(card.querySelector('[data-vesta-hearth]')).toBeNull()
    expect(sheet).not.toContain('data-vesta-hearth')
    expect(sheet).not.toContain('vesta-composer-breath ')
    expect(edge(card)).toContain('inset 0 0 0 1px var(--vesta-accent-soft)')
    expect(edge(dressed())).not.toContain('var(--vesta-accent-soft)')
    // The Latest pill carries no second running dot.
    expect(sheet).not.toMatch(/\[data-chat-running\]\) button\[aria-label='Back to bottom'\]/)
  })

  it('keeps the light lit beside a draft while the turn runs: it is then the sign that she is working', () => {
    expect(pilot(dressed({ draft: true })).opacity).toBe('0')
    expect(pilot(dressed({ draft: true, running: true })).opacity).toBe('1')
  })

  it('is also read from DSH\'s stop square, where no chat shows the running line (the empty-chat screen)', () => {
    expect(edge(dressed({ primary: 'stop' }))).toContain('var(--vesta-accent-soft)')
  })

  it('breathes the pilot light alone, by opacity and transform, and only with motion enabled', () => {
    const motion = sheet.split('/* The breath of every pilot indicator')[1]!.split('/* The empty composer reads')[0]!
    // The same breath as the chat list's pilot: three lingers (2.4s), ease-in-out.
    expect(sheet.match(/animation: vesta-composer-[\w-]*breath[^;]*;/g)).toEqual(['animation: vesta-composer-pilot-breath calc(var(--vesta-dur-linger) * 3) ease-in-out infinite;'])
    expect(motion.indexOf('@media (prefers-reduced-motion: no-preference)')).toBeLessThan(motion.indexOf('animation:'))
    expect(motion).toContain(`${RUNNING} > [data-vesta-pilot]::before {\n    animation: vesta-composer-pilot-breath`)
    // At rest it is whole: the breath starts and ends at full.
    expect(motion.match(/0%, 100% \{ opacity: 1;/g)).toHaveLength(1)
    // Nothing that repaints on a loop: the keyframes touch opacity and transform only.
    for (const frames of motion.match(/@keyframes [\w-]+ \{[^@]*?\n\}/g)!) {
      for (const property of frames.match(/[\w-]+(?=:)/g)!) expect(['opacity', 'transform']).toContain(property)
    }
    const composerSheet = sheet.split('/* ── Composer: airy chrome')[1]!.split('/* ── Vesta\'s Capabilities')[0]!
    expect(composerSheet.match(/@keyframes [\w-]+/g)).toEqual(['@keyframes vesta-composer-glyph', '@keyframes vesta-composer-pilot-breath'])
    expect(composerSheet).not.toContain('@property --vesta-composer-pilot')
  })
})

describe('the pilot light', () => {
  const pilot = (card: Element) => getComputedStyle(card.querySelector('[data-vesta-pilot]')!)

  it('is an ember dot inside the card before the text, on its first line, grey in a composer that cannot be written in', () => {
    const card = dressed()
    expect(getComputedStyle(card).getPropertyValue('--vesta-composer-pilot').trim()).toBe('var(--vesta-pilot)')
    // After the attachments (1), before the text (3), above the foot (5).
    expect(pilot(card).order).toBe('2')
    expect(pilot(card).alignSelf).toBe('flex-start')
    expect(pilot(card).width).toBe('var(--vesta-space-12)')
    expect(pilot(card).opacity).not.toBe('0')
    card.querySelector('[data-composer-input]')!.setAttribute('aria-disabled', 'true')
    expect(getComputedStyle(card).getPropertyValue('--vesta-composer-pilot').trim()).toBe('var(--vesta-label-3)')
  })

  it('steps back while there is a draft: send carries the ember, and the edge is the text-field focus, never a heavy ring', () => {
    const card = dressed({ draft: true })
    expect(pilot(card).opacity).toBe('0')
    // Its seat stays, so the text does not move.
    expect(pilot(card).width).toBe('var(--vesta-space-12)')
    expect(style('send').backgroundColor).toBe('var(--vesta-accent)')
    card.querySelector<HTMLElement>('[data-composer-input]')!.setAttribute('contenteditable', 'true')
    card.querySelector<HTMLElement>('[data-composer-input]')!.tabIndex = 0
    card.querySelector<HTMLElement>('[data-composer-input]')!.focus()
    // The text is in use (a press, Tab or typing marked the card; composer-focus.ts).
    card.setAttribute('data-vesta-user-focus', '')
    const edge = getComputedStyle(card).getPropertyValue('--vesta-composer-edge')
    expect(edge.replace(/\s+/g, ' ')).toContain('var(--vesta-field-focus,inset 0 0 0 1px var(--vesta-focus)')
    expect(edge).toContain('0 0 0 3px')
    expect(edge).not.toMatch(/1\.5px|2px/)
  })
})

describe('keyboard focus', () => {
  it('draws the focus ring on the card, above every other edge', () => {
    const card = dressed({ running: true })
    card.setAttribute('data-vesta-keyboard-focus', '')
    const edge = getComputedStyle(card).getPropertyValue('--vesta-composer-edge').replace(/\s+/g, '')
    // The 2px ring, 2px off the card (the canvas shows between), over the finish.
    expect(edge).toContain('000var(--vesta-focus-offset,2px)var(--vesta-canvas),000calc(var(--vesta-focus-offset,2px)+var(--vesta-focus-width,2px))var(--vesta-focus)')
    expect(edge).not.toContain('var(--vesta-accent-soft)')
  })
})

describe('glyphs in the accent', () => {
  it('use its ink, which holds on Light\'s white bubble: the call button and send\'s ring', () => {
    expect(sheet).toMatch(/\[data-composer-card\] button\[data-composer-control='primary'\] \{[^}]*color: var\(--vesta-accent-ink\) !important;/)
    expect(sheet).toMatch(/\[data-composer-card\] button\[aria-busy\]:not\(\[aria-haspopup\]\) \{[^}]*color: var\(--vesta-accent-ink\);/)
  })
})

describe('every composer control', () => {
  const states = sheet.split('/* One set of states for every composer control')[1]!.split('/* The one exception')[0]!

  it('has the same five states, pills and buttons alike: one wash layer, the +4% hover, the +8% press and its scale, the ring', () => {
    // Every control is in the one selector list.
    for (const part of ["button:has(> svg[data-icon^='dsw-icon-plus'])", '[data-vesta-chip]', '[data-working-profile]', "[data-slot='conversation.input.permission'] button", "[data-slot='conversation.input.model'] button", "button[data-composer-control='primary']", 'button[aria-busy]:not([aria-haspopup])', 'button[type]:not([aria-haspopup]):has(> svg > rect)']) {
      expect(states.split('{')[0]).toContain(part)
    }
    expect(states).toMatch(/@media \(hover: hover\) \{[^}]*:hover:not\(:disabled\) \{\s*--vesta-composer-wash: var\(--vesta-hover\);/)
    expect(states).toMatch(/:is\(:active, \[aria-expanded='true'\]\):not\(:disabled\) \{\s*--vesta-composer-wash: var\(--vesta-pressed\);/)
    expect(states).toMatch(/:active:not\(:disabled\) \{\s*scale: var\(--vesta-press-scale, 0\.98\);/)
    expect(states).toMatch(/:focus-visible \{\s*outline: var\(--vesta-focus-width, 2px\) solid var\(--vesta-focus\);\s*outline-offset: var\(--vesta-focus-offset, 2px\);/)
    expect(states).toContain('background-color var(--vesta-dur-fast) var(--vesta-ease-standard)')
    expect(states).toContain('scale var(--vesta-dur-press) var(--vesta-ease-standard);\n  cursor: pointer;')
    // No per-control hover fills left: the mixes of the fill with the ink are gone.
    const composerSheet = sheet.split('/* ── Composer: airy chrome')[1]!.split('/* ── The right panel')[0]!
    expect(composerSheet).not.toMatch(/color-mix\(in srgb, var\(--vesta-fill\), var\(--vesta-label-1\)/)
    expect(composerSheet).not.toContain('scale: 0.94')
  })

  it('finishes every pill alike at rest: the fill, the hairline edge and top highlight, subhead type on its own line height, an 8px icon gap', () => {
    composer()
    for (const id of ['profile', 'access', 'setup', 'caps']) {
      const pill = style(id)
      expect(pill.backgroundColor).toBe('var(--vesta-fill)')
      expect(pill.boxShadow.replace(/\s+/g, '')).toContain('var(--vesta-finish,inset000var(--vesta-hairline,1px)')
      expect(pill.boxShadow).toContain('var(--vesta-composer-wash, transparent)')
      expect([pill.height, pill.gap, pill.fontSize, pill.lineHeight]).toEqual(['var(--vesta-composer-control)', 'var(--vesta-space-8)', 'var(--vesta-fs-subhead)', 'var(--vesta-lh-subhead)'])
    }
  })

  it('resets the browser\'s own button font and padding on add, send and stop, which differ between engines', () => {
    expect(sheet).toMatch(/button\[type\]:not\(\[aria-haspopup\]\):has\(> svg > rect\)\) \{\s*box-sizing: border-box;[^}]*padding: 0;[^}]*font: inherit;/)
  })
})

describe('the empty composer\'s words', () => {
  it('follow the theme\'s brandName', () => {
    expect(composerPlaceholder('Hestia')).toBe('Ask Hestia')
    expect(composerPlaceholder('  ')).toBe('Ask Vesta')
    expect(composerPlaceholder(undefined)).toBe('Ask Vesta')
    expect(sheet).toContain("content: var(--vesta-composer-placeholder, 'Ask Vesta');")
  })

  it('are written as a safe CSS string', () => {
    expect(cssString('Ask "A\\B"\nC')).toBe('"Ask \\"A\\\\B\\" C"')
  })
})
