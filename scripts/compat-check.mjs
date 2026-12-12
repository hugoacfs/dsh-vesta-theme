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
  addMenu: 'the composer\'s + menu (DSH\'s suggestion list: [data-trigger-menu] with role="option" rows) opens as the theme\'s sheet',
  appearance: 'Settings shows the theme\'s Appearance row (System, OLED, Dark, Light)',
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
  // The composer's + menu: with an empty composer the theme shows DSH's suggestion list as its sheet.
  let addMenu = false
  const add = page.locator('[data-composer-card] button[aria-haspopup="listbox"]')
  if (await add.count()) {
    await add.first().click()
    await page.waitForTimeout(800)
    addMenu = await page.evaluate(() => {
      const menu = document.querySelector('[data-composer-card] [data-trigger-menu]')
      return menu !== null && menu.querySelector('[role="listbox"] [role="option"]') !== null
        && getComputedStyle(menu).position === 'fixed' && getComputedStyle(menu).borderTopLeftRadius === '22px'
    })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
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
  for (const [key, ok] of Object.entries({ ...found, addMenu, appearance })) if (!ok) problems.push(`missing: ${EXPECT[key]}`)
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
