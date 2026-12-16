// Compatibility check: boots a stock DSH of one version from npm with this theme linked, opens the web app in
// WebKit (the Safari engine) and checks that every part of the theme found what it needs. Exits non-zero with the list
// of problems otherwise.
//
// Usage: node scripts/compat-check.mjs [dsh-version=0.2.2-rc.5] [bundle-folder-or-tarball]
// A bundle folder is linked; a tarball is installed through the normal DSH package installer.
// The DSH install is cached in.compat/<version>/ (git-ignored); each run uses a fresh home folder there. Needs no
// model key: the check only loads the UI. Needs `pnpm run build` first (it links this checkout's lib/).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const VERSION = process.argv[2] ?? '0.2.2-rc.5'
const BUNDLE = resolve(process.argv[3] ?? ROOT)
const tarball = BUNDLE.endsWith('.tgz')
const DIR = join(ROOT, '.compat', VERSION)
const HOME = join(DIR, 'home')
const BIN = join(DIR, 'node_modules', '.bin', 'dsh')

/** Everything the theme expects to find, checked in the page (the parts' own report covers the rest). */
const EXPECT = {
  frame: 'the theme\'s frame stands in for DSH\'s layout (the bundle\'s patch switched ui-layout off)',
  chats: 'the theme\'s chat list fills the sidebar region (the bundle\'s patch switched ui-sidebar off)',
  palettes: 'the Vesta palettes are on the page (--vesta-canvas set)',
  sheets: 'the theme, conversation and menu stylesheets are mounted',
  addMenu: 'the composer\'s + menu is the theme\'s own (its panel with the attach action and the commands, in place of DSH\'s [data-trigger-menu]), and so is the list a typed / opens',
  appearance: 'Settings shows the theme\'s Appearance row (System, OLED, Dark, Light)',
  settingsParts: 'Settings\' markup has every part styles/settings.css keys on (row titles, descriptions and the nested row by class name; the bar cell with Close and the scroller after the <nav>)',
  settingsPages: 'Settings\' other pages have every part styles/settings-pages.css keys on (Models\' provider form, the presets\' rows and buttons, Built-in plugins\' groups and rows, by class name)',
  pluginsParts: 'the Plugins page\'s markup has every part styles/plugins.css keys on (its data attributes; the group captions, card tiles, names, descriptions, tags, the toolbar\'s split button and the (i) by class name)',
}

const run = (cmd, args, opts = {}) => {
  const result = spawnSync(cmd, args, { stdio: 'inherit', ...opts })
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${result.status})`)
}

if (!tarball && !existsSync(join(BUNDLE, 'lib', 'client.js'))) throw new Error('build the theme first: pnpm run build')
mkdirSync(DIR, { recursive: true })
if (!existsSync(BIN)) {
  console.log(`installing @deepseek-ai/dsh@${VERSION} into ${DIR}`)
  writeFileSync(join(DIR, 'package.json'), JSON.stringify({ name: 'vesta-compat', private: true }, null, 2))
  run('npm', ['install', `@deepseek-ai/dsh@${VERSION}`, '--no-audit', '--no-fund', '--loglevel=error'], { cwd: DIR })
}
rmSync(HOME, { recursive: true, force: true })
mkdirSync(HOME, { recursive: true })
const env = { ...process.env, DSH_HOME: HOME, DSH_TELEMETRY: '0', OTEL_SDK_DISABLED: 'true' }
console.log('installing the theme into a fresh web profile')
run(BIN, ['plugin', '--profile', 'web', 'add', tarball ? BUNDLE : `link:${BUNDLE}`], { cwd: DIR, env })

// Use the harness's Documents override so first use works on runners without a system Documents directory.
const workspacePatch = join(HOME, 'workspace.patch.json')
writeFileSync(workspacePatch, JSON.stringify([{
  id: 'workspace-controller',
  config: { documentsDirectory: join(HOME, 'documents') },
}]))

console.log('booting dsh web')
const server = spawn(BIN, [
  '--profile', 'web', '--patch', workspacePatch, '--no-open', '--host', '127.0.0.1', '--port', '0',
], { cwd: DIR, env })
let output = ''
const link = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`no login link within 120 s:\n${output.slice(-2000)}`)), 120_000)
  const onData = (chunk) => {
    output += chunk
    const match = /dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=\S+)/.exec(output)
    if (match) { clearTimeout(timer); resolve(match[1]) }
  }
  server.stdout.on('data', onData)
  server.stderr.on('data', onData)
  server.on('exit', code => { clearTimeout(timer); reject(new Error(`dsh exited (${code}):\n${output.slice(-2000)}`)) })
})

const problems = []
const require = createRequire(join(ROOT, 'node_modules', 'playwright-core', 'package.json'))
let webkit
try {
  ({ webkit } = require('playwright-core'))
} catch {
  server.kill()
  throw new Error('playwright-core is needed for the browser part of the check: pnpm add -D playwright-core && pnpm exec playwright-core install webkit')
}
const browser = await webkit.launch()
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })).newPage()
  const reported = []
  page.on('console', (message) => {
    const text = message.text()
    if (text.startsWith('[vesta-theme]')) reported.push(text)
    else if (message.type() === 'error' && /vesta/i.test(text)) reported.push(`error: ${text}`)
  })
  page.on('pageerror', (error) => { if (/vesta/i.test(String(error.stack ?? error))) reported.push(`page error: ${error.message}`) })
  await page.goto(link)
  // The compatibility module reports missing slots 8 s after start.
  await page.waitForTimeout(10_000)
  const found = await page.evaluate(() => ({
    frame: document.querySelector('[data-vesta-shell]') !== null,
    chats: document.querySelector('[data-vesta-chats]') !== null,
    palettes: getComputedStyle(document.body).getPropertyValue('--vesta-canvas').trim() !== '',
    sheets: ['theme.css', 'conversation.css', 'menus.css'].every(tag => document.querySelector(`style[data-vesta-css="${tag}"]`) !== null),
  }))
  // A fresh profile opens with DSH's preview notice; stock DSH keeps Settings in the sidebar's account menu.
  for (let i = 0; i < 3; i++) {
    const notice = page.getByRole('button', { name: 'Continue' })
    if (await notice.count() === 0) break
    await notice.first().click()
    await page.waitForTimeout(1200)
  }
  // Then the first-run "Get started" dialog (sign in or add a key), which closes with Escape.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  // The composer's + menu and the typed list: the theme's own views stand in for DSH's menu (composer/add.ts). Both
  // must show, with their rows, and DSH's own list must not show beside them.
  let addMenu = false
  const add = page.locator('[data-composer-card] button[aria-haspopup="listbox"]')
  if (await add.count()) {
    await add.first().click()
    await page.waitForTimeout(800)
    const panel = await page.evaluate(() => {
      const menu = document.querySelector('[data-vesta-sheet] [data-vesta-add-menu]')
      return menu !== null && menu.querySelector('[data-vesta-add-row="attach"]') !== null
        && menu.querySelectorAll('[data-vesta-add-row]').length > 1 && document.querySelector('[data-trigger-menu]') === null
    })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    await page.locator('[data-composer-card] [data-composer-input]').first().click()
    await page.keyboard.type('/')
    await page.waitForTimeout(800)
    const list = await page.evaluate(() => {
      const menu = document.querySelector('[data-composer-card] [data-vesta-trigger-menu]')
      return menu !== null && menu.querySelector('[role="listbox"] [role="option"][aria-selected="true"]') !== null
        && document.querySelector('[data-trigger-menu]') === null
    })
    await page.keyboard.press('Escape')
    await page.keyboard.press('Backspace')
    await page.waitForTimeout(300)
    addMenu = panel && list
  }
  const direct = page.getByRole('button', { name: 'Settings' })
  if (await direct.count()) {
    await direct.first().click()
  } else {
    await page.getByRole('button', { name: 'Account menu' }).click({ timeout: 10_000 })
    await page.waitForTimeout(500)
    await page.getByRole('menuitem', { name: /settings/i }).first().click({ timeout: 10_000 })
  }
  await page.waitForTimeout(1500)
  const appearance = await page.getByRole('radio', { name: 'OLED' }).count() > 0
  // The selectors of styles/settings.css that have only DSH's hashed class names or the dialog's child order to go by:
  // each must match something on stock Settings, or the look has silently fallen back to DSH's.
  const settingsParts = await page.evaluate(() => {
    const dialog = '[data-shortcut-modal="settings"]'
    const cell = `${dialog} [data-slot="settings.general.item"] > :not([data-vesta-row])`
    const hashed = name => `:is([class$="${name}"], [class*="${name} "], [class*="${name}_"])`
    return [
      `${cell} ${hashed('itle')}`,
      `${cell} :is(${hashed('_desc')}, ${hashed('escription')})`,
      `${cell} > ${hashed('_row')}`,
      `${dialog} > div:first-child`,
      `${dialog} > nav + div > button`,
      `${dialog} > nav + div + div [data-slot="settings.section"]`,
    ].every(selector => document.querySelector(selector) !== null)
  })
  // Settings' other pages (styles/settings-pages.css): each opens, and every class name the sheet relies on there
  // matches. Stock DSH without a key shows its first provider as an open form, so the form's parts are on the page.
  const pages = [
    [/^Models$/, ['> :has(> [class*="_intro"]) > h2', 'ul[class*="_rows"] > li', '[class*="_editor"] > [class*="_editorActions"] > button[class*="_primaryButton"]',
      'div:has(> [class*="_fieldLabel"]) input[class*="_input"]', 'details[class*="_customized"] > summary[class*="_customizedSummary"]', 'button[class*="_addButton"]']],
    [/^Built-in plugins$/, ['label[class*="_search"] > input', 'section[data-plugin-scope] button[class*="_groupToggle"] > [class*="_groupTitle"]', 'button[class*="_switcher"]',
      'ul[class*="_cards"] > li[data-plugin-module] > button[class*="_cardContent"] [class*="_cardTitle"]', 'li [class*="_cardDescription"]']],
    [/^Agent presets$/, ['h3[class*="_groupHead"]', 'ul[class*="_cards"] > li[data-agent-preset-id] > button[class*="_cardMain"][aria-pressed="true"] [class*="_cardHead"]',
      '[class*="_cardHead"] > code[class*="_cardId"]', '[class*="_cardIdentity"] > span[class*="_tag_"]', '[class*="_cardFoot"] > button[class*="_iconButton"][data-tip]',
      '[class*="_cardHelp"] > button[class*="_button_"][class*="_helpButton"]']],
  ]
  let settingsPages = true
  for (const [name, selectors] of pages) {
    await page.locator('[data-shortcut-modal="settings"] nav button').filter({ hasText: name }).first().click({ timeout: 10_000 })
    await page.waitForTimeout(1500)
    const missing = await page.evaluate(list => list.filter((selector) => {
      const section = '[data-shortcut-modal="settings"] [data-slot="settings.section"]'
      return document.querySelector(`${section} ${selector}`) === null
    }), selectors)
    if (missing.length > 0) {
      settingsPages = false
      problems.push(`Settings, ${name.source}: nothing matches ${missing.join(' and ')}`)
    }
  }
  // ── The Plugins page (styles/plugins.css) ──
  // Settings closes first; the page opens from the chat list's Plugins row. Its stock list has DSH's experimental
  // plugins (cards with a tile, a tag and a switch), so every part the sheet keys on by class name must match.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  let pluginsParts = false
  const pluginsRow = page.locator('[data-vesta-panel-shortcut="plugins"]')
  if (await pluginsRow.count()) {
    await pluginsRow.first().click()
    await page.locator('[data-plugin-panel] [data-plugin-group]').first().waitFor({ timeout: 15_000 }).catch(() => {})
    pluginsParts = await page.evaluate(() => [
      '[data-plugin-panel] [data-plugin-body] [data-plugin-bar] [data-plugin-header-part="title"]',
      '[data-plugin-panel] [data-plugin-toolbar] button[class*="_button_"][class*="_outline_"]',
      '[data-plugin-panel] [data-plugin-toolbar] button[class*="_addPrimary"][class*="_primary_"]',
      '[data-plugin-panel] [data-plugin-toolbar] button[class*="_addMore"]',
      '[data-plugin-panel] button[class*="_infoButton"]',
      '[data-plugin-panel] section[data-plugin-group] [class*="_groupHead"] [class*="_groupTitle"]',
      '[data-plugin-panel] ul[class*="_cards"] > li[data-plugin-package] [class*="_cardHead"] > [class*="_cardIcon"]',
      '[data-plugin-panel] ul[class*="_cards"] > li[data-plugin-item] [class*="_cardMain"] > [class*="_titleRow"] [class*="_cardOpen"]',
      '[data-plugin-panel] [class*="_cardDesc"]',
      '[data-plugin-panel] [class*="_titleRow"] span[class*="_tag_"][data-tone]',
      '[data-plugin-panel] [class*="_cardEnd"] [role="switch"]',
    ].every(selector => document.querySelector(selector) !== null))
  }
  for (const [key, ok] of Object.entries({ ...found, addMenu, appearance, settingsParts, settingsPages, pluginsParts })) if (!ok) problems.push(`missing: ${EXPECT[key]}`)
  if (problems.length > 0) await page.screenshot({ path: join(DIR, 'last-failure.png') })
  problems.push(...reported)
} finally {
  await browser.close()
  server.kill()
}

if (problems.length === 0) {
  console.log(`compatible with DSH ${VERSION}: every part found what it needs`)
} else {
  console.log(`DSH ${VERSION}: ${problems.length} problem(s)`)
  for (const problem of problems) console.log(`- ${problem}`)
  process.exitCode = 1
}
