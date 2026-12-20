// @vitest-environment jsdom
/**
 * Settings' pages other than General (Models, Built-in plugins, Agent presets, Account) and their dialogs in the Hearth
 * look, from styles/settings-pages.css over styles/settings.css. The markup mirrors DSH 0.2.2-rc.5's
 * (dsh-client-ui-settings-models, -ui-settings-plugins, -ui-settings-plugin-inventory, -ui-agent-preset), with its
 * hashed CSS-module class names. The pages stay DSH's; the sheets only restyle them.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/styles/settings-pages.css')
const code = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
const SECTION = "[data-shortcut-modal='settings'] [data-slot='settings.section']"

beforeAll(() => {
  // In the order the theme loads them.
  for (const text of [read('src/styles/settings.css'), sheet]) {
    const style = document.createElement('style')
    style.textContent = text
    document.head.append(style)
  }
})
afterEach(() => { document.body.replaceChildren() })

const style = (id: string) => getComputedStyle(document.getElementById(id)!)
/** The declarations of the first rule whose selector list ends with `selector`. */
const rule = (selector: string) => {
  const start = code.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return code.slice(start, code.indexOf('}', start))
}
const window_ = (page: string) => `
  <div role="dialog" data-shortcut-modal="settings"><div>Settings</div><nav></nav><div><button>x</button></div>
    <div><div data-slot="settings.section" style="display: contents">${page}</div></div></div>`

const models = window_(`
  <div class="M_section" id="page"><h2 class="M_title" id="title">Models</h2><p class="M_intro" id="intro">Enter your API keys.</p>
    <ul class="M_rows" id="list">
      <li class="M_rowCard" id="row-a"><div class="M_rowHead"><span class="M_rowIdentity"><span class="M_rowName" id="name">alpha</span>
        <span class="M_rowTag" id="custom">Custom</span>
        <span class="M_credentialDot M_credentialDotConfigured" id="state" role="img" aria-label="API key configured" title="API key configured"></span></span>
        <span class="M_rowActions"><button class="M_secondaryButton" id="edit">Edit</button><button class="M_dangerButton" id="remove">Delete</button></span></div></li>
      <li class="M_rowCard" id="row-b"><div class="M_editor" id="editor"><div class="M_field"><span class="M_fieldLabel" id="label">API key</span>
        <div class="M_keyInput"><input class="M_input" id="key" type="password"></div><p class="M_notice" id="notice">Missing</p></div>
        <div class="M_modelCatalog"><div class="M_modelEntry" id="model"><button class="M_iconButton M_modelDragHandle" id="handle"></button></div></div>
        <div class="M_editorActions"><button class="M_secondaryButton" id="cancel">Cancel</button><button class="M_primaryButton" id="apply">Apply</button></div></div></li>
    </ul>
    <div class="M_addBlock"><div class="M_addActions"><button class="M_addButton" id="add">Add model provider</button></div></div></div>`)

const presets = window_(`
  <section class="A_section"><h2 class="A_title">Agent presets</h2><p class="A_intro">Choose.</p>
    <section class="A_group"><h3 class="A_groupHead" id="caption">Built-in</h3><ul class="A_cards" id="presets">
      <li data-agent-preset-id="standard" class="A_card A_cardActive" id="chosen"><button class="A_cardMain" aria-pressed="true" disabled>
        <span class="A_cardHead"><span class="A_cardIdentity"><span class="A_cardName" id="chosen-name">Standard</span>
          <span class="_tag_x_4" data-tone="solid" id="default">New task default</span></span><code class="A_cardId" id="id">standard</code></span>
        <span class="A_cardDesc" id="desc">Work with code.</span></button>
        <div class="A_cardFoot" id="foot"><div class="A_cardHelp"><button class="_button_x_2 _ghost_x_46 _md_x_23 A_helpButton" id="help">Mode details</button></div>
          <button class="A_iconButton" id="view" data-tip="View configuration" aria-label="View configuration: Standard"><svg id="view-icon"></svg></button></div></li>
      <li data-agent-preset-id="broken" class="A_card A_cardBroken"><button class="A_cardMain" aria-pressed="false" aria-disabled="true">
        <span class="A_cardHead"><span class="A_cardIdentity"><span class="A_cardName" id="other-name">Broken</span><span class="A_brokenBadge" id="broken">Failed to load<span class="A_brokenTip" id="tip">why</span></span></span></span>
        <span class="A_cardBrokenReason" id="reason" role="alert">why</span></button></li>
    </ul></section></section>`)

const plugins = window_(`
  <div class="P_section"><h2 class="P_heading">Built-in plugins</h2><p class="P_intro">Inspect.</p><div class="P_panel"><div data-slot="settings.plugins.tab">
    <div class="I_section"><div class="I_catalog"><label class="I_search"><svg></svg><input id="search" type="search"></label>
      <section class="I_group" data-plugin-scope="preset"><div class="I_groupTitleRow"><button class="I_groupToggle" id="toggle" aria-expanded="true"><svg></svg><span class="I_groupTitle" id="group">Session plugins</span></button>
        <div class="I_headerEnd"><span><button class="I_switcher" id="switcher" aria-haspopup="menu" aria-expanded="false">Standard</button></span></div></div>
        <ul class="I_cards" id="plugins"><li class="I_card" data-plugin-module="m" data-open="true"><button class="I_cardContent" id="plugin"><span class="I_cardMainRow"><strong class="I_cardTitle" id="plugin-name">Time</strong>
          <span class="I_cardTrailing"><span class="_tag_x_4" data-tone="danger" id="failed">Failed</span></span></span>
          <span class="I_cardDescription" id="plugin-desc">Tells the time.</span><span class="I_cardMeta"><code class="I_cardIdentity" id="plugin-id">time</code></span></button></li></ul>
      </section></div></div></div></div></div>`)

describe('the pages', () => {
  it('are a column of grouped cards, not one card with cards in it', () => {
    document.body.innerHTML = models
    expect(style('page').backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(style('page').boxShadow).toBe('none')
    document.body.innerHTML += presets + plugins
    for (const id of ['list', 'presets', 'plugins']) {
      expect(style(id).borderRadius).toBe('var(--vesta-radius-lg)')
      expect(style(id).boxShadow).toBe('var(--settings-finish)')
      expect(style(id).display).toBe('flex')
      expect(style(id).flexDirection).toBe('column')
    }
    expect(style('row-a').borderRadius).not.toContain('--dsw')
    expect(rule("ul[class*='_cards']) > li + li")).toContain('linear-gradient(var(--vesta-separator), var(--vesta-separator))')
  })

  it('leave General alone (its own sheet draws it)', () => {
    document.body.innerHTML = window_('<div class="G_section"><div data-slot="settings.general.item"><div>Row</div></div></div>')
    expect(code).not.toContain('settings.general.item')
    // The column rule asks for a page's own intro (or the account's cards), which General has not.
    expect(code).toContain(`${SECTION} > :has(> [class*='_intro']),\n${SECTION} > section:has(> [class*='_balanceCard']) {`)
    expect(document.querySelector(`${SECTION} > :has(> [class*='_intro'])`)).toBeNull()
  })

  it('set names as General\'s row labels, descriptions as captions, group captions as overlines', () => {
    document.body.innerHTML = models + presets + plugins
    for (const id of ['name', 'other-name']) {
      expect(style(id).fontSize).toBe('var(--vesta-fs-chrome)')
      expect(style(id).fontWeight).toBe('var(--vesta-fw-regular)')
    }
    for (const id of ['desc', 'plugin-desc', 'state', 'id', 'plugin-id']) {
      expect(style(id).fontSize).toBe('var(--vesta-fs-caption)')
      expect(style(id).color).toBe('var(--vesta-label-3)')
    }
    for (const id of ['caption', 'group']) {
      expect(style(id).fontSize).toBe('var(--vesta-fs-overline)')
      expect(style(id).textTransform).toBe('uppercase')
    }
    // Ids in the text face: the code face is for code.
    for (const id of ['id', 'plugin-id']) expect(style(id).fontFamily).not.toContain('mono')
  })

  it('keep badges quiet: the fill and the second ink, a failure in the error ink, none bright, none amber', () => {
    document.body.innerHTML = models + presets + plugins
    for (const id of ['custom', 'default']) {
      expect(style(id).color).toBe('var(--vesta-label-2)')
      expect(style(id).height).toBe('var(--vesta-space-20)')
    }
    const pill = rule("span[class*='_brokenBadge'])")
    expect(pill).toContain('background: var(--vesta-fill);')
    expect(pill).not.toContain('accent')
    for (const id of ['broken', 'failed']) expect(style(id).color).toBe('var(--vesta-error)')
  })

  it('draw buttons as the kit\'s: secondary filled with the finish, one primary in the accent, delete in the error ink', () => {
    document.body.innerHTML = models + presets
    for (const id of ['edit', 'cancel', 'help', 'view', 'remove']) {
      expect(style(id).getPropertyValue('--settings-button-bg'), id).toBe('var(--vesta-fill)')
      expect(style(id).boxShadow, id).toBe('var(--vesta-finish)')
    }
    // Dense inside a row (28), measured in the browsers: jsdom weighs :is() lists differently.
    const dense = code.slice(0, code.indexOf('height: var(--settings-dense);\n  padding: 0 var(--vesta-space-12);'))
    expect(dense.slice(dense.lastIndexOf('}'))).toContain("[class*='_rowActions'] > button, [data-agent-preset-id] [class*='_cardFoot'] button")
    expect(style('apply').getPropertyValue('--settings-button-bg')).toBe('var(--vesta-accent)')
    expect(style('apply').color).toBe('var(--vesta-on-accent)')
    expect(rule("button[class*='_deleteConfirm'])")).toContain('color: var(--vesta-error);')
    expect(style('add').borderRadius).toBe('var(--vesta-radius-lg)')
    expect(style('add').boxShadow).toBe('var(--settings-finish)')
  })
})

describe('nothing waits for a hover', () => {
  it('a provider\'s key state is written under its name', () => {
    document.body.innerHTML = models
    expect(style('state').flexBasis).toBe('100%')
    expect(rule("[class*='_credentialDot'][role='img']::after")).toContain('content: attr(aria-label);')
  })

  it('"View configuration" is a button with its words, not an icon with a tip', () => {
    document.body.innerHTML = presets
    expect(style('view-icon').display).toBe('none')
    const words = rule("button[class*='_iconButton'][data-tip]::after")
    for (const d of ['position: static;', 'content: attr(data-tip);', 'opacity: 1;']) expect(words).toContain(d)
  })

  it('a broken preset says why, and every purpose and description is whole', () => {
    document.body.innerHTML = presets + plugins
    expect(style('reason').position).toBe('static')
    expect(style('tip').display).toBe('none')
    expect(style('desc').display).toBe('block')
    expect(style('plugin-desc').display).toBe('block')
  })
})

describe('the chosen preset', () => {
  it('has the selected state: a semibold name and the check mark, no bright ring', () => {
    document.body.innerHTML = presets
    expect(style('chosen-name').fontWeight).toBe('var(--vesta-fw-semibold)')
    expect(style('chosen').borderTopWidth).toBe('0px')
    expect(rule("button[aria-pressed='true'] [class*='_cardHead']::after")).toContain('mask: var(--settings-check)')
  })
})

describe('forms', () => {
  it('use the theme\'s field: the raised fill, the finish, the accent focus and the error edge', () => {
    document.body.innerHTML = models + plugins
    expect(style('key').backgroundColor).toBe('var(--vesta-raised)')
    expect(style('key').boxShadow).toBe('var(--vesta-finish)')
    expect(style('search').boxShadow).toBe('var(--vesta-finish)')
    expect(code).toMatch(/:is\(input, select\)\[class\*='_input'\]:is\(:focus, :focus-visible\) \{\s*outline: none;\s*box-shadow: var\(--vesta-field-focus\);/)
    expect(rule("input[class*='_input'][aria-invalid='true']")).toContain('var(--vesta-error)')
    expect(style('label').fontSize).toBe('var(--vesta-fs-subhead)')
    expect(style('notice').color).toBe('var(--vesta-warn)')
  })

  it('open inside their row, with no box per model', () => {
    document.body.innerHTML = models
    expect(style('editor').backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(style('model').borderTopWidth).toBe('0px')
    expect(style('handle').backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })
})

describe('the sheet', () => {
  it('is loaded right after settings.css', () => {
    const styles = read('src/client/theme/styles.ts')
    expect(styles).toContain("import settingsPagesSheet from '../../styles/settings-pages.css?inline'")
    expect(styles.indexOf("vestaCss = 'settings-pages.css'")).toBeGreaterThan(styles.indexOf("vestaCss = 'settings.css'"))
    expect(styles).toContain('pages.remove()')
  })

  it('reaches nothing outside Settings and the dialogs its pages open', () => {
    const selectors = [...code.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => {
      const parts: string[] = []
      let depth = 0
      let from = 0
      const list = m[1]!
      for (let i = 0; i < list.length; i++) {
        if (list[i] === '(') depth++
        else if (list[i] === ')') depth--
        else if (list[i] === ',' && depth === 0) { parts.push(list.slice(from, i)); from = i + 1 }
      }
      return [...parts, list.slice(from)].map(part => part.trim()).filter(Boolean)
    })
    expect(selectors.length).toBeGreaterThan(150)
    const own = /^(:is\()?\[data-shortcut-modal='settings'\]|^\[role='dialog'\](\[class\*='_(fetch|delete|guide)Dialog'\]|:is\(\[class\*='_fetchDialog'\]|:not\(\[data-shortcut-modal\]\)(:is\(|:has\(| pre\[class\*='_viewerCode'\])|:where\(:has\(> \[class\*='_content'\] \[class\*='_keyInput'\]\)\))/
    expect(selectors.filter(s => !own.test(s))).toEqual([])
  })

  it('uses tokens only, never nests :has(), and keeps still under reduced motion', () => {
    expect(code.replace(/url\("[^"]*"\)/g, '')).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|\d+ms\b/i)
    expect(code).not.toMatch(/:has\([^()]*:has\(/)
    expect(code).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*transition: none;/)
  })

  it('gives every dense control a 44px target on touch', () => {
    const at = code.indexOf('@media (pointer: coarse)')
    const touch = code.slice(at, code.indexOf('@media (max-width: 767.98px)'))
    expect(touch).toContain('--settings-field: var(--vesta-target);')
    expect(touch).toContain('height: var(--vesta-target);')
    for (const part of ["[class*='_rowActions'] > button", "[class*='_cardHelp'] > button", "button[class*='_iconButton'][data-tip]::before", "[role='tab']::before"]) expect(touch).toContain(part)
  })
})

it('styles the slotted page header and accessible provider folds', () => {
  document.body.innerHTML = window_(`<div data-slot-item data-plugin="models"><div class="M_section" id="provider">
    <div class="M_sectionHeader"><h2 id="heading">Models</h2><p class="M_intro" id="purpose">Providers</p></div>
    <div class="M_foldHead"><button id="fold" aria-controls="advanced" aria-expanded="false">Advanced settings</button></div>
    <div id="advanced" hidden></div><div class="M_editorFooterSticky" id="footer"></div></div></div>`)
  expect(style('provider').boxShadow).toBe('none')
  expect(style('heading').fontSize).toBe('var(--vesta-fs-headline)')
  expect(style('purpose').color).toBe('var(--vesta-label-2)')
  expect(style('footer').position).toBe('static')
  expect(style('fold').minHeight).toBe('var(--settings-dense)')
})

it('keeps preset pills and help actions styled with prefixed module names', () => {
  document.body.innerHTML = presets.replace('_tag_x_4', 'T_tag').replace('_button_x_2 _ghost_x_46', 'B_button B_ghost')
  expect(style('default').height).toBe('var(--vesta-space-20)')
  expect(style('help').getPropertyValue('--settings-button-bg')).toBe('var(--vesta-fill)')
})
