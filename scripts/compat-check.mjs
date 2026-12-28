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
async function checkPage(page, phone, problems) {
  const capture = async name => {
    if (process.env.VESTA_COMPAT_SHOTS) await page.screenshot({ path: join(DIR, (phone ? 'phone-' : 'desktop-') + name + '.png') })
  }
  const showList = async () => {
    if (!phone) return
    const back = page.getByRole('button', { name: 'Back to chats' }).first()
    if (await back.isVisible()) {
      await back.click()
      await page.waitForTimeout(700)
    }
  }
  const reported = []
  page.on('console', (message) => {
    const text = message.text()
    if (text.startsWith('[vesta-theme]')) reported.push(text)
    else if (message.type() === 'error' && /vesta/i.test(text)) reported.push(`error: ${text}`)
  })
  page.on('pageerror', (error) => { if (/vesta/i.test(String(error.stack ?? error))) reported.push(`page error: ${error.message}`) })
  await page.goto(phone ? new URL(link).origin : link)
  // The compatibility module reports missing slots 8 s after start.
  await page.waitForTimeout(10_000)
  const found = await page.evaluate(() => ({
    frame: document.querySelector('[data-vesta-shell]') !== null,
    chats: document.querySelector('[data-vesta-chats]') !== null,
    palettes: getComputedStyle(document.body).getPropertyValue('--vesta-canvas').trim() !== '',
    sheets: ['theme.css', 'conversation.css', 'menus.css'].every(tag => document.querySelector(`style[data-vesta-css="${tag}"]`) !== null),
  }))
  // Account state can arrive before or after the preview notice, especially during parallel WebKit runs.
  const welcome = page.getByText('Get started', { exact: true }).first()
  await page.addLocatorHandler(welcome, async () => {
    await page.keyboard.press('Escape')
  }, { times: 2 })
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
  if (phone) {
    // Use the actual host renderer. A hidden composer must neither take focus nor pan the phone frame.
    const shell = page.locator('[data-vesta-shell][data-vesta-phone]').first()
    const issues = await shell.evaluate(frame => {
      const failures = []
      const input = frame.querySelector('[data-composer-input]')
      const list = frame.querySelector('[data-vesta-chats]')
      if (!frame.hasAttribute('data-list-open') || !input || !list) return ['missing list or off-screen composer']
      if (list.closest('[inert]') || !input.closest('[inert]')) failures.push('wrong inert screen on launch')
      input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (frame.scrollLeft !== 0) failures.push('revealing the hidden editor moved the list')
      frame.scrollLeft = 0
      return failures
    })
    problems.push(...issues)
    const start = page.getByRole('button', { name: /^New chat$/i }).first()
    if (await start.isVisible()) {
      await start.click()
      await page.waitForTimeout(800)
      const switched = await shell.evaluate(frame =>
        !frame.hasAttribute('data-list-open') && frame.querySelector('[data-vesta-chats]')?.closest('[inert]') !== null &&
        frame.querySelector('[data-composer-input]')?.closest('[inert]') === null)
      if (!switched) problems.push('wrong inert screen after opening chat')
    }
  }
  // Opening the menus alone misses a collapsed input or a control row beside the draft.
  const checkComposer = async state => {
    const card = page.locator('[data-composer-card]').first()
    const issues = await card.evaluate(el => {
      const box = el.getBoundingClientRect()
      const input = el.querySelector('[data-composer-input]')?.getBoundingClientRect()
      const row = el.lastElementChild?.getBoundingClientRect()
      const errors = []
      if (!input || input.width < box.width * 0.75) errors.push('input collapsed')
      if (!row || !input || row.top < input.bottom - 1) errors.push('controls overlap the draft')
      for (const button of el.lastElementChild?.querySelectorAll('button') ?? []) {
        const rect = button.getBoundingClientRect()
        if (rect.width && (rect.left < box.left - 1 || rect.right > box.right + 1)) errors.push('control outside card: ' + button.getAttribute('aria-label'))
      }
      return errors
    })
    for (const issue of issues) problems.push('Composer (' + state + '): ' + issue)
    await capture('Composer-' + state)
  }
  await checkComposer('empty')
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
    await page.keyboard.type('Example draft')
    await page.waitForTimeout(500)
    await checkComposer('typing')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('Backspace')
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
  await showList()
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
  const captions = await page.locator('[data-shortcut-modal="settings"] [data-vesta-row] > [class*="caption"]').evaluateAll(labels =>
    labels.map(label => {
      const row = label.parentElement
      const box = label.getBoundingClientRect()
      const prior = (row.parentElement.hasAttribute('data-slot-item') ? row.parentElement : row).previousElementSibling
      return box.height > 0 && box.bottom <= row.getBoundingClientRect().top + 1 &&
        (!prior || prior.getBoundingClientRect().bottom <= box.top + 1)
    }))
  if (!captions.length || captions.includes(false)) problems.push('Appearance captions missing or overlapping adjacent rows')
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
  // Both versions list built-ins in Plugins. Only the older host also has a separate Settings tab.
  const legacy = VERSION.startsWith('0.2.')
  const pages = [
    [/^Models$/, [legacy ? '> :has(> [class*="_intro"]) > h2' : '> [data-slot-item] [class*="_sectionHeader"] > h2', 'ul[class*="_rows"] > li', '[class*="_editor"] > [class*="_editorActions"] > button[class*="_primaryButton"]',
      'div:has(> [class*="_fieldLabel"]) input[class*="_input"]', legacy ? 'details[class*="_customized"] > summary[class*="_customizedSummary"]' : '[class*="_foldHead"] > button[aria-controls][aria-expanded]', 'button[class*="_addButton"]']],
    [/^Built-in plugins$/, ['label[class*="_search"] > input', 'section[data-plugin-scope] button[class*="_groupToggle"] > [class*="_groupTitle"]', 'button[class*="_switcher"]',
      'ul[class*="_cards"] > li[data-plugin-module] > button[class*="_cardContent"] [class*="_cardTitle"]', 'li [class*="_cardDescription"]']],
    [/^Agent presets$/, ['h3[class*="_groupHead"]', 'ul[class*="_cards"] > li[data-agent-preset-id] > button[class*="_cardMain"][aria-pressed="true"] [class*="_cardHead"]',
      '[class*="_cardHead"] > code[class*="_cardId"]', '[class*="_cardIdentity"] > span[data-tone]', '[class*="_cardFoot"] > button[class*="_iconButton"][data-tip]',
      '[class*="_cardHelp"] > button[class*="_helpButton"]']],
  ]
  const checkSelectors = async (name, root, selectors) => {
    // Host data can arrive after the tab mounts. Report every absent part on timeout.
    await page.waitForFunction(({ root, selectors }) =>
      selectors.every(selector => document.querySelector(root + ' ' + selector)), { root, selectors }, { timeout: 8000 }).catch(() => {})
    const missing = await page.evaluate(({ root, selectors }) =>
      selectors.filter(selector => !document.querySelector(root + ' ' + selector)), { root, selectors })
    for (const selector of missing) problems.push(name + ': missing ' + selector)
  }
  const dialog = '[data-shortcut-modal="settings"]'
  for (const [name, selectors] of pages) {
    const tab = page.locator(dialog + ' nav button').filter({ hasText: name }).first()
    if (!legacy && name.test('Built-in plugins') && !await tab.count()) continue
    try {
      await tab.click({ timeout: 5000 })
      await checkSelectors(String(name), dialog + ' [data-slot="settings.section"]', selectors)
      if (legacy && name.test('Models')) {
        const disclosure = page.locator(dialog + ' details[class*="_customized"]')
        await disclosure.locator('summary').first().click({ timeout: 3000 })
        if (!await disclosure.first().evaluate(element => element.open)) problems.push('Models: Customized settings did not open')
      }
      if (!legacy && name.test('Models')) {
        const advanced = page.getByRole('button', { name: 'Advanced settings', exact: true })
        await advanced.click({ timeout: 3000 })
        if (await advanced.getAttribute('aria-expanded') !== 'true') problems.push('Models: Advanced settings did not open')
      }
      await capture(name.source.slice(1, -1))
    } catch (error) {
      problems.push('Settings ' + name + ': ' + error.message.split('\n')[0])
    }
  }
  // ── The Plugins page (styles/plugins.css) ──
  // Settings closes first; the page opens from the chat list's Plugins row. Its stock list has DSH's experimental
  // plugins (cards with a tile, a tag and a switch), so every part the sheet keys on by class name must match.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  await showList()
  const pluginsRow = page.locator('[data-vesta-panel-shortcut="plugins"]')
  if (await pluginsRow.count()) {
    await pluginsRow.first().click()
    await page.locator('[data-plugin-panel] [data-plugin-group]').first().waitFor({ timeout: 15_000 }).catch(() => {})
    await checkSelectors('Plugins', '[data-plugin-panel]', [
      '[data-plugin-group="basic"] [data-plugin-item] button',
      '[data-plugin-body] [data-plugin-bar] [data-plugin-header-part="title"]',
      '[data-plugin-toolbar] button[class*="_addButton"]',
      '[data-plugin-toolbar] button[class*="_addPrimary"]',
      '[data-plugin-toolbar] button[class*="_addMore"]',
      'button[class*="_infoButton"]',
      'section[data-plugin-group] [class*="_groupHead"] [class*="_groupTitle"]',
      'ul[class*="_cards"] > li[data-plugin-package] [class*="_cardHead"] > [class*="_cardIcon"]',
      'ul[class*="_cards"] > li[data-plugin-item] [class*="_cardMain"] > [class*="_titleRow"] [class*="_cardOpen"]',
      '[class*="_cardDesc"]',
      '[class*="_titleRow"] span[data-tone]',
      '[class*="_cardEnd"] [role="switch"]',
    ])
    await page.waitForTimeout(400)
    await capture('Plugins')
    for (const [action, color] of [['addButton', '--vesta-fill'], ['addPrimary', '--vesta-accent']]) {
      const styled = await page.evaluate(({ action, color }) => {
        const button = document.querySelector('[data-plugin-toolbar] button[class*="_' + action + '"]')
        if (!button) return false
        const style = getComputedStyle(button)
        return style.getPropertyValue('--plugins-button-bg').trim() === style.getPropertyValue(color).trim()
          && !!style.getPropertyValue(color).trim()
      }, { action, color })
      if (!styled) problems.push('Plugins: missing button treatment for ' + action)
    }
    const subagent = page.locator('[data-plugin-item="subagent"] button[class*="_cardOpen"]').first()
    if (await subagent.count()) {
      await subagent.click()
      const config = page.locator('[data-plugin-config]').first()
      await config.waitFor({ timeout: 10000 })
      if (await config.evaluate(el => el.scrollWidth > el.clientWidth + 1)) problems.push('Subagent configuration overflows')
      await capture('Subagent')
    } else problems.push('Plugins: missing Subagent configuration')
  } else problems.push('Plugins: missing sidebar shortcut')
  for (const [key, ok] of Object.entries({ ...found, addMenu, appearance, settingsParts })) if (!ok) problems.push('missing: ' + EXPECT[key])
  problems.push(...reported)
}

try {
  const context = await browser.newContext({ colorScheme: 'dark' })
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const page = await context.newPage()
    await page.setViewportSize(viewport)
    const failures = []
    try {
      await checkPage(page, viewport.width === 390, failures)
    } catch (error) {
      failures.push(error.message.split('\n').slice(0, 4).join(' '))
    }
    if (failures.length && !page.isClosed()) await page.screenshot({ path: join(DIR, 'failure-' + viewport.width + '.png') })
    problems.push(...failures.map(problem => viewport.width + 'px: ' + problem))
    await page.close()
  }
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
