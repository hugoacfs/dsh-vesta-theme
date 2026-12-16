// Browser matrix: boots a stock DSH with this theme linked (as check:compat does), gives it fixture chats from a
// scripted stand-in model on 127.0.0.1 (no real model, no key), then for Chromium, Firefox and WebKit × desktop
// 1280×800 and phone 375×812 (touch) × the OLED, Dark and Light palettes captures the main screens: new chat, chat
// list, a chat with content, Settings, the ⋯ menu, the + menu and the kit gallery. It fails on any console error or
// page error in any engine.
//
// Usage: node scripts/browser-matrix.mjs [options]
//   --engines chromium,firefox,webkit   which engines (default: all three)
//   --viewports desktop,phone           which sizes (default: both)
//   --palettes oled,dark,light          which palettes (default: all three)
//   --out <dir>                         where screenshots go (default: .compat/matrix/)
//   --bundle <dir>                      link this folder instead of this checkout (for example a packed build)
//   --home <name>                       the DSH home folder under .compat/<version>/ (default home-matrix; recreated)
//   --precision <file>                  also measure the design rules on every screen and write
//                                       the failure list by selector to <file> (defaults to Chromium + WebKit, Dark only)
//   --serve                             boot and seed the fixtures, print the address, and keep running (for probing)
// Needs `pnpm run build` first and the DSH install `check:compat` caches in .compat/<version>/, and the Playwright
// browsers already installed (it never downloads any). Never uses port 3096.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { measure, report, RULES } from './precision-checks.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const { values: opts } = parseArgs({
  options: {
    engines: { type: 'string', default: 'chromium,firefox,webkit' },
    viewports: { type: 'string', default: 'desktop,phone' },
    palettes: { type: 'string', default: 'oled,dark,light' },
    out: { type: 'string', default: join(ROOT, '.compat', 'matrix') },
    bundle: { type: 'string', default: ROOT },
    version: { type: 'string', default: '0.2.2-rc.5' },
    serve: { type: 'boolean', default: false },
    home: { type: 'string', default: 'home-matrix' },
    precision: { type: 'string' },
  },
})
const BUNDLE = resolve(opts.bundle)
const OUT = resolve(opts.out)
const DIR = join(ROOT, '.compat', opts.version)
const HOME = join(DIR, opts.home)
const BIN = join(DIR, 'node_modules', '.bin', 'dsh')
const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true },
}
/** The preview override the theme reads before the saved Appearance (src/client/theme/appearance.ts). */
const PREVIEW_KEY = 'vesta-theme.preview-palette'

if (!existsSync(join(BUNDLE, 'lib', 'client.js'))) throw new Error('build the theme first: pnpm run build')
mkdirSync(OUT, { recursive: true })
if (!existsSync(BIN)) throw new Error(`no DSH install in ${DIR}: run pnpm run check:compat once (it installs and caches it)`)

// ── The stand-in model ─────────────────────────────────────────────────────────────────────────────────────────────
// An OpenAI-compatible chat-completions endpoint that answers from a script: the first turn of a chat thinks, calls two
// read-only tools, then answers in Markdown with a heading, list, table and code block; requests without tools (the
// chat title) get a short title.
const ANSWER = [
  '## Build status',
  '',
  'The build **passes** on the current branch. Three things worth knowing:',
  '',
  '1. The bundle is `1.03 MB`, about the same as last week.',
  '2. Type checking is clean; no new warnings.',
  '3. One test was skipped on purpose (it needs a running harness).',
  '',
  '| Step | Time | Result |',
  '|---|---:|---|',
  '| Fonts | 0.4 s | ok |',
  '| Type check | 6.1 s | ok |',
  '| Bundle | 0.2 s | ok |',
  '',
  '```ts',
  'export function add(a: number, b: number): number {',
  '  return a + b',
  '}',
  '```',
  '',
  '> Tip: run `pnpm test` before you push.',
  '',
  'Anything else you would like me to check?',
].join('\n')
const SHORT = 'Sure. Here is a short answer with a [link](https://example.com) and some `inline code`, kept to one paragraph so the list shows a second chat.'

/** The steps of the build chat: harmless, inside the fixture workspace; the last one fails on purpose (a missing file). */
const STEPS = [
  { name: 'glob', args: { pattern: '*' } },
  { name: 'read', args: { file_path: 'fixture-notes.md' } },
  { name: 'bash', args: { command: 'cat package.json', description: 'Show the package scripts' } },
  { name: 'read', args: { file_path: 'missing-file.md' } },
]

const stub = createServer(async (req, res) => {
  let body = ''
  for await (const chunk of req) body += chunk
  if (req.method === 'GET' && req.url.endsWith('/models')) {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ data: [{ id: 'fixture', object: 'model' }] }))
    return
  }
  let request = {}
  try { request = JSON.parse(body) } catch {}
  const messages = request.messages ?? []
  // The harness wraps the prompt with context of its own, so look at every user message, and count the tool results
  // since the last one.
  const textOf = m => typeof m.content === 'string' ? m.content : (m.content ?? []).map(p => p.text ?? '').join(' ')
  const prompt = m => m.role === 'user' && !/^(<system-reminder>|Time sampled)/.test(textOf(m).trimStart())
  const lastUserIndex = messages.findLastIndex(prompt)
  const userText = textOf(messages[lastUserIndex] ?? {})
  const toolResults = messages.slice(lastUserIndex + 1).filter(m => m.role === 'tool').length
  if (process.env.VESTA_MATRIX_DEBUG) writeFileSync(join(OUT, `stub-${Date.now()}.json`), body)
  const chunks = []
  const delta = (d, finish = null) => chunks.push({ id: 'fx', object: 'chat.completion.chunk', created: 0, model: 'fixture', choices: [{ index: 0, delta: d, finish_reason: finish }] })
  if (!request.tools?.length) {
    delta({ role: 'assistant', content: /build/i.test(userText) ? 'Build check' : 'Short answer' }, null)
    delta({}, 'stop')
  } else if (/build/i.test(userText) && toolResults === 0) {
    const offered = new Set(request.tools.map(t => t.function?.name))
    const calls = STEPS.filter(step => offered.has(step.name))
    delta({ role: 'assistant', reasoning_content: 'The user wants the build checked. I will look at the workspace, the notes and the package scripts first.' })
    calls.forEach((call, index) => delta({ tool_calls: [{ index, id: `call_${index}`, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } }] }))
    delta({}, calls.length ? 'tool_calls' : 'stop')
  } else {
    delta({ role: 'assistant', reasoning_content: 'I have what I need; summarising.' })
    const text = /build/i.test(userText) ? ANSWER : SHORT
    for (let i = 0; i < text.length; i += 80) delta({ content: text.slice(i, i + 80) })
    delta({}, 'stop')
  }
  chunks.push({ id: 'fx', object: 'chat.completion.chunk', created: 0, model: 'fixture', choices: [], usage: { prompt_tokens: 1200, completion_tokens: 240, total_tokens: 1440 } })
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
  for (const c of chunks) res.write(`data: ${JSON.stringify(c)}\n\n`)
  res.end('data: [DONE]\n\n')
})
await new Promise(r => stub.listen(0, '127.0.0.1', r))
const STUB_URL = `http://127.0.0.1:${stub.address().port}/v1`

// ── A fresh DSH home with the theme linked and the stand-in model as the default ──────────────────────────────────
const run = (cmd, args, options = {}) => {
  const result = spawnSync(cmd, args, { stdio: 'inherit', ...options })
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${result.status})`)
}
rmSync(HOME, { recursive: true, force: true })
mkdirSync(HOME, { recursive: true })
// The first-use workspace lands under the documents folder the profile names, inside this home, never the user's own.
const DOCUMENTS = join(HOME, 'documents')
const WORKSPACE = join(DOCUMENTS, 'deepseek-harness', 'default-workspace')
mkdirSync(WORKSPACE, { recursive: true })
writeFileSync(join(WORKSPACE, 'fixture-notes.md'), '# Notes\n\nA fixture file the stand-in model reads.\n')
writeFileSync(join(WORKSPACE, 'package.json'), JSON.stringify({ name: 'fixture', scripts: { build: 'echo ok' } }, null, 2))
const env = { ...process.env, DSH_HOME: HOME, DSH_TELEMETRY: '0', OTEL_SDK_DISABLED: 'true', VESTA_MATRIX_KEY: 'fixture' }
run(BIN, ['plugin', '--profile', 'web', 'add', `link:${BUNDLE}`], { cwd: DIR, env, stdio: 'ignore' })
writeFileSync(join(HOME, 'profiles', 'web', 'cordis.patch.yml'), `
- id: ui-settings-general
  name: "@deepseek-ai/dsh-client-ui-settings-general"
  config:
    welcomeNoticeVersion: 2026-09-28.1
- id: vesta-theme
  name: dsh-vesta-theme
  config:
    gallery: true
- id: workspace-controller
  name: "@deepseek-ai/dsh-api-workspace-controller"
  config:
    documentsDirectory: ${DOCUMENTS}
- id: llm-pi-ai
  name: "@deepseek-ai/dsh-llm-pi-ai"
  config:
    providers:
      fixture:
        displayName: Fixture
        apiKeyEnv: VESTA_MATRIX_KEY
        api: openai-completions
        baseURL: ${STUB_URL}
        compat:
          thinkingFormat: deepseek
        models:
          - id: fixture
            name: Fixture model
            contextWindow: 131072
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config:
    provider: fixture
    model: fixture
`)

const server = spawn(BIN, ['--profile', 'web', '--no-open', '--host', '127.0.0.1', '--port', '0'], { cwd: WORKSPACE, env })
let serverLog = ''
const link = await new Promise((resolveLink, reject) => {
  const timer = setTimeout(() => reject(new Error(`no login link within 120 s:\n${serverLog.slice(-2000)}`)), 120_000)
  const onData = (chunk) => {
    serverLog += chunk
    const match = /dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=\S+)/.exec(serverLog)
    if (match) { clearTimeout(timer); resolveLink(match[1]) }
  }
  server.stdout.on('data', onData)
  server.stderr.on('data', onData)
  server.on('exit', code => { clearTimeout(timer); reject(new Error(`dsh exited (${code}):\n${serverLog.slice(-2000)}`)) })
})
const shutdown = () => { server.kill(); stub.close() }
process.on("exit", () => server.kill())
process.on("SIGINT", () => { shutdown(); process.exit(130) })

const require = createRequire(join(ROOT, 'node_modules', 'playwright-core', 'package.json'))
const playwright = require('playwright-core')

const pause = ms => new Promise(resolveTimer => setTimeout(resolveTimer, ms))

/** Open the app and clear the first-run notices (the preview notice, then the "Get started" dialog). */
async function open(page, url = link) {
  await page.goto(url)
  await page.locator('[data-vesta-shell]').waitFor({ timeout: 30_000 })
  await pause(1500)
  for (let i = 0; i < 3; i++) {
    const notice = page.getByRole('button', { name: 'Continue' })
    if (await notice.count() === 0) break
    await notice.first().click()
    await pause(800)
  }
  await page.keyboard.press('Escape')
  await pause(400)
}

/** Send one prompt in a new chat and wait until the stand-in model's answer has landed. */
async function ask(page, prompt, until) {
  await page.getByRole('button', { name: 'New chat' }).first().click()
  await pause(800)
  const box = page.getByRole('textbox', { name: /^Ask/ })
  await box.click()
  await box.fill(prompt)
  await page.keyboard.press('Enter')
  await page.getByText(until).first().waitFor({ timeout: 60_000 })
  await pause(1500)
}

// ── Fixture chats, made once through the UI ───────────────────────────────────────────────────────────────────────
{
  const browser = await playwright.chromium.launch()
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
    await open(page)
    await ask(page, 'Say something short, please.', 'kept to one paragraph')
    await ask(page, 'Can you check the build?', 'Anything else you would like me to check?')
  } finally {
    await browser.close()
  }
}

if (opts.serve) {
  console.log(`serving: ${link}`)
  writeFileSync(join(DIR, 'matrix-link.txt'), link)
  await new Promise(() => {})
}

// ── The matrix ─────────────────────────────────────────────────────────────────────────────────────────────────────
// The precision pass needs one palette (sizes and lines do not change with colour) and the two engines this
// script can run.
const given = name => process.argv.some(a => a === `--${name}` || a.startsWith(`--${name}=`))
if (opts.precision && !given('palettes')) opts.palettes = 'dark'
if (opts.precision && !given('engines')) opts.engines = 'chromium,webkit'
/** Precision failures and excused items from every run, each with its engine/size context. */
const precision = { failures: [], exempt: [], contexts: [] }
const engines = opts.engines.split(',').map(e => e.trim()).filter(Boolean)
const viewports = opts.viewports.split(',').map(v => v.trim()).filter(Boolean)
const palettes = opts.palettes.split(',').map(p => p.trim()).filter(Boolean)
/** Console and page errors, per engine. */
const errors = Object.fromEntries(engines.map(e => [e, []]))
/** Screens a run could not reach (a missing control is a finding too, but not an engine error). */
const missed = []
let shots = 0

/** One screen: run the steps that open it, take the screenshot, then run the steps that close it. */
async function screen(page, tag, name, openIt, closeIt) {
  try {
    if (openIt) await openIt()
    await pause(700)
    await page.screenshot({ path: join(OUT, `${tag}-${name}.png`) })
    shots++
    if (opts.precision) {
      const [engine, size] = tag.split('-')
      const ctx = `${engine}/${size}`
      if (!precision.contexts.includes(ctx)) precision.contexts.push(ctx)
      const result = await page.evaluate(measure, { rules: RULES, size, screen: name })
      precision.failures.push(...result.failures.map(f => ({ ...f, ctx })))
      precision.exempt.push(...result.exempt.map(f => ({ ...f, ctx })))
    }
  } catch (error) {
    missed.push(`${tag} ${name}: ${String(error.message ?? error).split('\n')[0]}`)
  } finally {
    try { if (closeIt) await closeIt() } catch {}
  }
}

/** Scroll the largest scrolling element by most of a screen (mobile WebKit has no mouse wheel). */
const scrollMain = page => page.evaluate(() => {
  const scrollers = [...document.querySelectorAll('*')].filter(el => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))
  const main = scrollers.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] ?? document.scrollingElement
  main.scrollBy(0, main.clientHeight - 80)
})

/** Whether a sheet, menu or popover is still on screen. */
const overlayOpen = page => page.evaluate(() => [...document.querySelectorAll('[data-vesta-sheet] [role="dialog"], [data-trigger-menu] [role="listbox"], [data-vesta-trigger-menu] [role="listbox"], [role="menu"]')]
  .some(el => el.getBoundingClientRect().height > 0))

/** Close what a screen opened: Escape first; on the phone some sheets ignore it, so then the sheet's Close button or a tap on the scrim. */
const escape = page => async () => {
  await page.keyboard.press('Escape')
  await pause(500)
  if (!await overlayOpen(page)) return
  const close = page.getByRole('button', { name: 'Close' })
  if (await close.count() > 0 && await close.first().isVisible()) await close.first().click()
  else await page.mouse.click(page.viewportSize().width / 2, 24)
  await pause(500)
}

/** Engines that would not start, with the reason (Firefox's Playwright builds hang at launch on some macOS releases). */
const unlaunched = {}
for (const engine of engines) {
  let browser
  try {
    browser = await playwright[engine].launch({ timeout: 45_000 })
  } catch (error) {
    unlaunched[engine] = String(error.message ?? error).split('\n')[0]
    console.log(`${engine}: could not launch: ${unlaunched[engine]}`)
    continue
  }
  try {
    for (const size of viewports) for (const palette of palettes) {
      const tag = `${engine}-${size}-${palette}`
      // Firefox has no mobile emulation: it gets the size and touch, not the mobile user agent.
      const device = { ...VIEWPORTS[size] }
      if (engine === 'firefox') delete device.isMobile
      const context = await browser.newContext({ ...device, deviceScaleFactor: size === 'phone' ? 2 : 1, colorScheme: palette === 'light' ? 'light' : 'dark' })
      await context.addInitScript(([key, value]) => { try { localStorage.setItem(key, value) } catch {} }, [PREVIEW_KEY, palette])
      const page = await context.newPage()
      page.on('console', (message) => { if (message.type() === 'error') errors[engine].push(`${tag}: console: ${message.text().slice(0, 400)}`) })
      page.on('pageerror', (error) => errors[engine].push(`${tag}: page error: ${error.message.slice(0, 400)}`))
      const phone = size === 'phone'
      try {
        await open(page)
        // The chat list: the phone opens on it; on the desktop it is the sidebar.
        if (phone) await screen(page, tag, 'chat-list')
        else await screen(page, tag, 'chat-list', null, null)
        await screen(page, tag, 'list-menu',
          () => page.getByRole('button', { name: phone ? 'More' : 'View options' }).first().click(), escape(page))
        await screen(page, tag, 'account-menu', () => page.getByRole('button', { name: 'Account menu' }).click(), escape(page))
        // New chat, its + menu.
        await screen(page, tag, 'new-chat', () => page.getByRole('button', { name: 'New chat' }).first().click())
        await screen(page, tag, 'plus-menu', () => page.getByRole('button', { name: 'Add files or run commands' }).click(), escape(page))
        await screen(page, tag, 'model-menu', () => page.getByRole('button', { name: /^Model:/ }).click(), escape(page))
        // A chat with content: folded, then with its steps open, then its ⋯ menu.
        if (phone) await open(page)
        await screen(page, tag, 'chat', async () => {
          await page.getByRole('button', { name: /^Build check/ }).first().click()
          await page.getByText('Anything else you would like me to check?').waitFor({ timeout: 15_000 })
        })
        await screen(page, tag, 'chat-steps', async () => {
          await page.getByRole('button', { name: /^Worked for/ }).first().click()
          await pause(500)
          // The open header shows a one-line summary; opening it lists the steps.
          const summary = page.getByRole('button', { name: /read files|searched|ran commands/i })
          if (await summary.count() > 0) { await summary.first().click(); await pause(500) }
          await page.getByRole('button', { name: /^Worked for/ }).first().scrollIntoViewIfNeeded()
        })
        await screen(page, tag, 'chat-end', async () => {
          await page.getByText('Anything else you would like me to check?').scrollIntoViewIfNeeded()
        })
        await screen(page, tag, 'chat-menu', () => page.getByRole('button', { name: 'More actions' }).first().click(), escape(page))
        // Settings, from the account menu (stock DSH keeps it there).
        if (phone) await open(page)
        await screen(page, tag, 'settings', async () => {
          await page.getByRole('button', { name: 'Account menu' }).click()
          await pause(400)
          await page.getByRole('menuitem', { name: /settings/i }).first().click()
          await page.locator('[data-shortcut-modal="settings"]').waitFor({ timeout: 10_000 })
        }, escape(page))
        // The kit gallery (the profile turns `gallery` on).
        await screen(page, tag, 'gallery', async () => {
          await page.goto(new URL('/#vesta-gallery', link).href)
          await page.getByRole('heading', { name: 'Kit gallery' }).waitFor({ timeout: 20_000 })
        })
        for (const part of [2, 3, 4]) await screen(page, tag, `gallery-${part}`, () => scrollMain(page))
      } finally {
        await context.close()
      }
      console.log(`${tag}: done`)
    }
  } finally {
    await browser.close()
  }
}
shutdown()

console.log(`\n${shots} screenshots in ${OUT}`)
if (opts.precision) {
  writeFileSync(resolve(opts.precision), report(precision.failures, precision.exempt, precision.contexts))
  console.log(`precision: ${precision.failures.length} measurements failing, ${precision.exempt.length} excused; list in ${resolve(opts.precision)}`)
  if (precision.failures.length > 0) process.exitCode = 1
}
for (const line of missed) console.log(`not reached: ${line}`)
let failed = false
for (const [engine, reason] of Object.entries(unlaunched)) {
  console.log(`${engine}: NOT TESTED, the browser would not launch (${reason})`)
  failed = true
}
for (const engine of engines.filter(e => !(e in unlaunched))) {
  console.log(`${engine}: ${errors[engine].length} console/page error(s)`)
  for (const line of [...new Set(errors[engine])]) console.log(`  - ${line}`)
  if (errors[engine].length > 0) failed = true
}
if (failed) process.exitCode = 1
