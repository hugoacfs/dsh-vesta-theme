// @vitest-environment jsdom
/**
 * DSH's Plugins page (the plugin manager and its Discover tab) in the Hearth look, from styles/plugins.css. The markup
 * mirrors DSH 0.2.2-rc.5's (dsh-client-ui-plugin-manager, dsh-client-ui-plugin-market and the primitives they use),
 * with its hashed CSS-module class names. The page stays DSH's; the sheet only restyles it: neutral artwork tiles (no
 * blue), quiet status tags, inset grouped lists, the kit's buttons, Settings' switch, the theme's segmented control,
 * search field and pills, and every rule scoped to the page or one of its own dialogs.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', path), 'utf8')
const sheet = read('src/styles/plugins.css')
const code = sheet.replace(/\/\*[\s\S]*?\*\//g, '')

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = sheet
  document.head.append(style)
})
afterEach(() => { document.body.replaceChildren() })

/** The declarations of the first rule whose selector list ends with `selector`. */
const rule = (selector: string) => {
  const start = code.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no rule ${selector}`)
  return code.slice(start, code.indexOf('}', start))
}
const style = (id: string) => getComputedStyle(document.getElementById(id)!)

const ART = 'data:image/svg+xml;base64,PHN2Zy8+'
const card = (id: string, attrs: string, tag = '', end = '') => `<li class="A9fAYW_card A9fAYW_cardLink" ${attrs} id="${id}"><div class="A9fAYW_cardHead"><span class="A9fAYW_cardIcon" aria-hidden="true" id="${id}-tile"><img class="A9fAYW_packageImage" src="${ART}" width="36" height="36" alt="" id="${id}-img"></span><div class="A9fAYW_cardMain"><div class="A9fAYW_titleRow"><button type="button" class="A9fAYW_cardTitle A9fAYW_cardOpen" id="${id}-open">${id}</button>${tag}</div><span class="A9fAYW_cardDesc" id="${id}-desc">One line.</span></div>${end === '' ? '' : `<div class="A9fAYW_cardEnd">${end}</div>`}</div></li>`
const toggle = (id: string, on: boolean) => `<span class="A9fAYW_bundleToggle"><button type="button" role="switch" aria-checked="${on}" aria-label="Enable" class="_switch_1ik0f_5" id="${id}"><span class="_thumb_1ik0f_33"></span></button></span>`
const page = (body: string) => `<section class="A9fAYW_page" data-plugin-panel="true" id="panel"><div class="A9fAYW_pageBody" data-plugin-body="true"><div class="A9fAYW_pageBar A9fAYW_pageBarWithTabs" data-plugin-bar="true"><header class="A9fAYW_pageHead"><div class="A9fAYW_pageHeading"><h1 class="A9fAYW_pageTitle" data-plugin-header-part="title" id="title">Plugins</h1><div class="A9fAYW_pageIntro" data-plugin-header-part="intro" id="intro"><span>Install, enable, and configure plugins</span><button type="button" class="_button_1ulci_2 _ghost_1ulci_46 _sm_1ulci_28 A9fAYW_infoButton" aria-label="About plugins" id="info"><svg></svg></button></div></div><div class="A9fAYW_toolbar" data-plugin-toolbar="true" data-plugin-header-part="toolbar"><button type="button" class="_button_1ulci_2 _outline_1ulci_56 _sm_1ulci_28 A9fAYW_addButton" id="refresh"><span class="_icon_1ulci_78"><svg></svg></span><span>Refresh</span></button><span class="A9fAYW_addGroup" role="group"><button type="button" class="_button_1ulci_2 _primary_1ulci_36 _sm_1ulci_28 A9fAYW_addPrimary" id="add"><span>Add plugin</span></button><span class="_root_70kcw_1"><button type="button" class="_button_1ulci_2 _primary_1ulci_36 _sm_1ulci_28 A9fAYW_addMore" aria-label="Choose how to add a plugin" id="more"><svg></svg></button></span></span></div><div class="A9fAYW_pageTabs" data-plugin-header-part="tabs"><div role="tablist" data-size="sm" class="_tabs_1lga9_1 A9fAYW_pageTabList" id="tabs"><span class="_indicator_1lga9_11" aria-hidden="true" id="indicator"></span><button type="button" class="_pill_rs966_1 _interactive_rs966_16 _tab_1lga9_1" role="tab" aria-selected="true" id="tab-installed">Installed</button><button type="button" class="_pill_rs966_1 _interactive_rs966_16 _tab_1lga9_1" role="tab" aria-selected="false" id="tab-discover">Discover</button></div></div></header></div>${body}</div></section>`
const installed = page(`<div class="A9fAYW_installedPanel" role="tabpanel"><section class="A9fAYW_group" data-plugin-scope="global" data-plugin-group="extensions"><div class="A9fAYW_groupHead"><h3 class="A9fAYW_groupTitle" id="caption">Experimental plugins</h3></div><ul class="A9fAYW_cards" id="list">${
  card('voice', 'data-plugin-package="@deepseek-ai/dsh-experimental-voice-input-bundle" data-plugin-status="disabled"', '<span class="_tag_brmue_4 A9fAYW_statusTag" data-tone="info" id="experimental">Experimental</span>', toggle('off', false))
}${card('market', 'data-plugin-package="@deepseek-ai/dsh-experimental-plugin-market-bundle" data-plugin-status="running"', '<span class="_tag_brmue_4 A9fAYW_statusTag" data-tone="danger" id="failed">Failed</span>', toggle('on', true))}</ul></section></div>`)
const discover = page(`<div class="A9fAYW_tabPanel" role="tabpanel"><div data-slot="plugins.tab" style="display: contents;"><div class="AK0K6a_section" data-plugin-tab="discover"><div class="AK0K6a_toolbar" data-discover-toolbar="true"><span class="_wrap_14sgc_1 AK0K6a_search" id="search"><span class="_icon_14sgc_16"><svg></svg></span><input class="_input_14sgc_25" type="search" placeholder="Search plugins" id="search-input"></span></div><div class="AK0K6a_categories" role="group" id="categories"><button type="button" class="_pill_rs966_1 _interactive_rs966_16 _active_rs966_26" aria-pressed="true" id="all">All</button><button type="button" class="_pill_rs966_1 _interactive_rs966_16" aria-pressed="false" id="skills">Skills</button></div><ul class="AK0K6a_cards"><li class="AK0K6a_card" data-market-entry="dsh-plan-note" id="entry"><span class="AK0K6a_icon" aria-hidden="true" id="entry-tile"><img class="AK0K6a_image" src="${ART}" alt="" id="entry-img"></span><div class="AK0K6a_main"><div class="AK0K6a_titleRow"><button type="button" class="AK0K6a_cardOpen" id="entry-open">dsh-plan-note</button></div><span class="AK0K6a_description" id="entry-desc">Inline annotations.</span><span class="AK0K6a_meta" id="entry-meta">0.1.2 · Nov 9, 2026</span></div><div class="AK0K6a_cardEnd"><button type="button" class="_button_1ulci_2 _outline_1ulci_56 _sm_1ulci_28" id="install">Install</button></div></li></ul></div></div></div>`)

describe('the head', () => {
  it('keeps the page to the conversation\'s one column, as the Tasks page does, the page inset 32 (16 on the phone)', () => {
    document.body.innerHTML = installed
    expect(style('panel').getPropertyValue('--plugin-page-inset')).toBe('var(--vesta-space-32)')
    expect(getComputedStyle(document.querySelector('[data-plugin-bar] > header')!).maxWidth).toBe('var(--vesta-column)')
    expect(getComputedStyle(document.querySelector('[class*="_installedPanel"]')!).maxWidth).toBe('var(--vesta-column)')
    expect(code).toMatch(/@media \(max-width: 767px\) \{\s*section\[data-plugin-panel\] \{\s*--plugin-page-inset: var\(--vesta-space-16\);/)
  })

  it('sets the title as the chat list\'s and Settings\': the display step in the rounded face', () => {
    document.body.innerHTML = installed
    const title = style('title')
    expect(title.fontSize).toBe('var(--vesta-fs-display)')
    expect(title.lineHeight).toBe('var(--vesta-lh-display)')
    expect(title.fontWeight).toBe('var(--vesta-fw-display)')
    expect(rule("[data-plugin-panel] [class*='_moreHead'] h1")).toContain('font-family: var(--vesta-font-rounded, var(--vesta-font-display));')
  })

  it('draws the toolbar\'s buttons as the kit\'s: Refresh secondary (the fill and the finish), Add plugin primary, both 32', () => {
    document.body.innerHTML = installed
    expect(style('refresh').getPropertyValue('--plugins-button-bg')).toBe('var(--vesta-fill)')
    expect(style('refresh').boxShadow).toBe('var(--vesta-finish)')
    expect(style('add').getPropertyValue('--plugins-button-bg')).toBe('var(--vesta-accent)')
    expect(style('add').color).toBe('var(--vesta-on-accent)')
    expect(style('refresh').height).toBe('var(--plugins-control)')
    expect(rule('section[data-plugin-panel]')).toContain('--plugins-control: var(--vesta-h-32, 32px);')
    // The split button's halves meet square; an icon-only button (the chevron, the (i)) is square, not squeezed.
    expect(rule("[data-plugin-panel] [data-plugin-toolbar] button[class*='_addPrimary']")).toContain('border-start-end-radius: 0;')
    expect(rule("[data-plugin-panel] [data-plugin-toolbar] button[class*='_addMore']")).toContain('border-start-start-radius: 0;')
    expect(style('info').paddingLeft).toBe('0px')
  })

  it('draws Installed / Discover as the theme\'s segmented control: the fill track, the chosen segment raised with a semibold name', () => {
    document.body.innerHTML = installed
    expect(style('tabs').backgroundColor === '' || style('tabs').background.includes('var(--vesta-fill)')).toBe(true)
    expect(rule("[data-plugin-panel] [role='tablist']")).toContain('background: var(--vesta-fill);')
    expect(style('tab-installed').fontWeight).toBe('var(--vesta-fw-semibold)')
    expect(style('tab-discover').color).toBe('var(--vesta-label-2)')
    expect(style('tab-installed').height).toBe('var(--plugins-dense)')
    const indicator = rule("[data-plugin-panel] [role='tablist'] > span[aria-hidden='true']")
    expect(indicator).toContain('background: var(--vesta-selected, var(--vesta-raised));')
    expect(indicator).toContain('box-shadow: var(--vesta-finish);')
  })
})

describe('the lists', () => {
  it('make each group an inset grouped card: the surface, the finish, the large corner; captions are overlines', () => {
    document.body.innerHTML = installed
    expect(style('list').boxShadow).toBe('var(--vesta-finish)')
    expect(rule("[data-plugin-panel] ul[class*='_versions']")).toContain('background: var(--vesta-surface);')
    expect(style('caption').fontSize).toBe('var(--vesta-fs-overline)')
    expect(style('caption').textTransform).toBe('uppercase')
    expect(style('caption').color).toBe('var(--vesta-label-3)')
  })

  it('separate rows with a hairline from the text column, drawn over the row so it never moves it', () => {
    const separator = rule("[data-plugin-panel] ul[class*='_versions'] > li + li::before")
    expect(separator).toContain('left: var(--plugins-text-x);')
    expect(separator).toContain('height: var(--vesta-hairline);')
    expect(separator).toContain('background: var(--vesta-separator);')
    expect(rule('section[data-plugin-panel]')).toContain('--plugins-text-x: calc(var(--plugins-row-x) + var(--plugins-tile) + var(--vesta-space-12));')
  })

  it('draw every artwork tile neutral (the fill, the finish, the second ink) and every image in greys: no blue tiles', () => {
    document.body.innerHTML = installed
    for (const id of ['voice-tile', 'market-tile']) {
      expect(style(id).boxShadow).toBe('var(--vesta-finish)')
      expect(style(id).color).toBe('var(--vesta-label-2)')
    }
    expect(style('voice-img').filter).toBe('grayscale(1)')
    document.body.innerHTML = discover
    expect(style('entry-tile').boxShadow).toBe('var(--vesta-finish)')
    expect(style('entry-img').filter).toBe('grayscale(1)')
    expect(code).not.toMatch(/--vesta-info\b|--vesta-info-fill|--vesta-tool-tint/)
  })

  it('ring a focused row once, round the row inside the card, not also round its name', () => {
    expect(rule("[data-plugin-panel] [class*='_cardOpen']:focus-visible")).toContain('outline: none;')
    const row = rule("[data-plugin-panel] [class*='_cardOpen']:focus-visible::after")
    expect(row).toContain('outline: var(--vesta-focus-width) solid var(--vesta-focus);')
    expect(row).toContain('outline-offset: calc(0px - var(--vesta-focus-width));')
  })

  it('set names as Settings\' row labels and descriptions as captions, the name never cut short for a tag', () => {
    document.body.innerHTML = installed
    expect(style('voice-open').fontSize).toBe('var(--vesta-fs-chrome)')
    expect(style('voice-open').fontWeight).toBe('var(--vesta-fw-regular)')
    expect(style('voice-desc').fontSize).toBe('var(--vesta-fs-caption)')
    expect(style('voice-desc').color).toBe('var(--vesta-label-3)')
    expect(rule("[data-plugin-panel] :is([class*='_cardMain'], li[data-market-entry] > div) > [class*='_titleRow']")).not.toContain('nowrap')
  })

  it('keep status tags quiet (the meta pill: the fill and the second ink), a failure in the error ink, no amber', () => {
    document.body.innerHTML = installed
    expect(style('experimental').color).toBe('var(--vesta-label-2)')
    expect(style('experimental').height).toBe('var(--vesta-space-20)')
    expect(style('experimental').borderRadius).toBe('var(--vesta-radius-full)')
    expect(style('failed').color).toBe('var(--vesta-error)')
    expect(rule("[data-plugin-panel] span[data-tone]")).not.toContain('accent')
  })

  it('draw switches as Settings\' (44 by 28, the switch token when on, an edge when off)', () => {
    document.body.innerHTML = installed
    expect(style('on').width).toBe('var(--vesta-target)')
    expect(style('on').height).toBe('var(--vesta-h-28, 28px)')
    expect(style('on').backgroundColor).toBe('var(--vesta-switch-on)')
    expect(style('off').boxShadow).toBe('inset 0 0 0 1px var(--vesta-switch-off)')
    const settings = read('src/styles/settings.css')
    expect(settings).toContain("[data-shortcut-modal='settings'] [role='switch'][aria-checked='true'] {\n  background-color: var(--vesta-switch-on) !important;")
  })
})

describe('Discover', () => {
  it('draws search as the chat list\'s field: the raised fill, the finish, the accent focus', () => {
    document.body.innerHTML = discover
    expect(style('search').boxShadow).toBe('var(--vesta-finish)')
    expect(style('search').height).toBe('var(--plugins-control)')
    expect(rule("[data-plugin-panel] [data-discover-toolbar] > span:has(> input[type='search']):focus-within")).toContain('box-shadow: var(--vesta-field-focus);')
  })

  it('draws categories as the composer\'s filled pills; the chosen one is the selected state', () => {
    document.body.innerHTML = discover
    expect(style('skills').boxShadow).toBe('var(--vesta-finish)')
    expect(style('skills').color).toBe('var(--vesta-label-2)')
    expect(style('all').fontWeight).toBe('var(--vesta-fw-semibold)')
    expect(style('all').color).toBe('var(--vesta-label-1)')
    expect(style('install').getPropertyValue('--plugins-button-bg')).toBe('var(--vesta-fill)')
    expect(style('entry-meta').fontSize).toBe('var(--vesta-fs-caption)')
  })

  it('lays the categories on the phone in one line that scrolls sideways, edge to edge', () => {
    const at = code.indexOf('@media (max-width: 767px)')
    const phone = code.slice(at, code.indexOf('@media (prefers-reduced-motion', at))
    expect(phone).toMatch(/\[class\*='_categories'\] \{\s*flex-wrap: nowrap;[^}]*overflow-x: auto;/)
  })
})

describe('the sheet', () => {
  it('is loaded with the conversation\'s sheets', () => {
    const index = read('src/client/conversation/index.ts')
    expect(index).toContain("import plugins from '../../styles/plugins.css?inline'")
    expect(index).toContain("['plugins.css', plugins]")
  })

  it('reaches nothing outside the Plugins page and its own dialogs', () => {
    /** A selector list split at its top-level commas (not those inside :is(), :has() or :not()). */
    const split = (list: string) => {
      const parts: string[] = []
      let depth = 0
      let from = 0
      for (let i = 0; i < list.length; i++) {
        if (list[i] === '(') depth++
        else if (list[i] === ')') depth--
        else if (list[i] === ',' && depth === 0) { parts.push(list.slice(from, i)); from = i + 1 }
      }
      return [...parts, list.slice(from)].map(part => part.trim()).filter(Boolean)
    }
    const selectors = [...code.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(m => split(m[1]!))
    expect(selectors.length).toBeGreaterThan(100)
    const own = /^(section)?\[data-plugin-panel\]|^\[role='dialog'\](:is\(\[class\*='_installDialog'\], \[class\*='_updateDialog'\]\)|\[class\*='_installDialog'\]|\[class\$='_dialog'\]| \[class\*='_confirmHead'\])/
    expect(selectors.filter(s => !own.test(s))).toEqual([])
  })

  it('gives every dense control a 44px target on touch and keeps still under reduced motion', () => {
    const at = code.indexOf('@media (pointer: coarse)')
    const touch = code.slice(at, code.indexOf('@media (max-width: 767px)'))
    expect(touch).toContain("[role='switch'])::after")
    expect(touch).toContain('width: max(100%, var(--vesta-target));')
    expect(code).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*transition: none;/)
  })
})

it('styles toolbar actions and status pills with prefixed module names', () => {
  document.body.innerHTML = installed.replace(/_(button|outline|primary|tag)_\w+_\d+/g, 'UI_$1')
  expect(style('refresh').getPropertyValue('--plugins-button-bg')).toBe('var(--vesta-fill)')
  expect(style('add').getPropertyValue('--plugins-button-bg')).toBe('var(--vesta-accent)')
  expect(style('experimental').color).toBe('var(--vesta-label-2)')
})

it('wraps package names and recognises plain suffix Save buttons', () => {
  document.body.innerHTML = '<section data-plugin-panel><div class="a_cardMain"><button class="a_cardTitle">Long package name</button></div><div data-plugin-config><button class="a_save">Save</button></div></section>'
  expect(getComputedStyle(document.querySelector('.a_cardTitle')!).whiteSpace).toBe('normal')
  expect(getComputedStyle(document.querySelector('.a_save')!).height).toBe('var(--plugins-control)')
  expect(code).toContain("[class*='_toggleRow']:has(button[aria-haspopup])")
})

it('keeps three optional plugin tabs and component controls usable on narrow screens', () => {
  const narrow = code.slice(code.lastIndexOf('@media (max-width: 600px)'))
  expect(narrow).toMatch(/\[role='tablist'\] > \[role='tab'\]\s*\{[^}]*padding-inline: var\(--vesta-space-8\)/)
  expect(narrow).toMatch(/li\[data-plugin-row\] \[class\*='_rowLine'\]\s*\{[^}]*grid-template-columns: auto minmax\(0, 1fr\) auto/)
  expect(narrow).toMatch(/\[class\*='_rowMain'\]\s*\{[^}]*grid-column: 2 \/ -1/)
  expect(narrow).toMatch(/\[class\*='_rowState'\]\s*\{[^}]*grid-column: 2;/)
})
