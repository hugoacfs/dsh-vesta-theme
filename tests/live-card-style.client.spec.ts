// @vitest-environment jsdom
/** The live card's look: the working card carries the circling light, and DSH's running line is kept for screen readers only. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, expect, it } from 'vitest'

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
  document.head.append(style)
})

it('never shows DSH\'s running line ("Deep diving"), with the live card or before it, but keeps it for screen readers', () => {
  for (const markup of ['<div data-step-process="true" data-vesta-live=""></div>', '<div data-step-process="true"></div>', '']) {
    document.body.innerHTML = `${markup}<div data-chat-running="" id="line"><span role="status">Deep diving</span></div>`
    const line = getComputedStyle(document.getElementById('line')!)
    expect(line.position).toBe('absolute')
    expect(line.clipPath).toBe('inset(50%)')
    expect(line.display).not.toBe('none')
  }
})

it('sets the live row off from the steps, its speed hidden until text streams', () => {
  document.body.innerHTML = '<div data-step-process="true" data-vesta-live=""><div data-vesta-live-row=""><span data-live-meta><span data-live-speed id="speed"></span></span></div></div>'
  expect(getComputedStyle(document.querySelector('[data-vesta-live-row]')!).marginTop).toBe('6px')
  expect(getComputedStyle(document.getElementById('speed')!).opacity).toBe('0')
})

it('keeps the running step ring inside the leading icon', () => {
  document.body.innerHTML = '<div data-step-process-content><div data-state="running"><div data-disclosure-row><span id="step-icon"></span></div></div></div>'
  expect(getComputedStyle(document.getElementById('step-icon')!).boxShadow).toBe('inset 0 0 0 1.5px var(--vesta-accent)')
})
