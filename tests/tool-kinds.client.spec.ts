// @vitest-environment jsdom
/** Tool kinds: each step on the timeline is tinted by what it does, read from DSH's row, toolRows and the tool's name. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { TOOL_KINDS, activityKind, kindOfName, nameWords, stampKinds, stepKind, watchKinds } from '../src/client/tools/kinds.ts'

describe('a tool\'s kind from its name', () => {
  it('drops an MCP prefix, server names with underscores included, and splits the words', () => {
    expect(nameWords('mcp__memory_stage__memory-harness-stage-memory-search')).toEqual(['memory', 'harness', 'stage', 'memory', 'search'])
    expect(nameWords('mcp__research__advanced-search-browser-navigate')).toEqual(['advanced', 'search', 'browser', 'navigate'])
    expect(nameWords('readFile')).toEqual(['read', 'file'])
  })

  it('reads a page or a browser as the web before a search (a web search is a search), a search before a read, a change before a read', () => {
    expect(kindOfName('mcp__research__search-fetch-url')).toBe('web')
    expect(kindOfName('mcp__research__advanced-search-browser-click')).toBe('web')
    expect(kindOfName('mcp__research__search-web-search')).toBe('search')
    expect(kindOfName('mcp__memory_stage__memory-harness-stage-memory-search')).toBe('search')
    expect(kindOfName('mcp__wikipedia__wikipedia-search')).toBe('search')
    expect(kindOfName('mcp__memory_stage__memory-harness-stage-memory-read')).toBe('read')
    expect(kindOfName('mcp__memory_stage__memory-harness-stage-memory-write')).toBe('edit')
    expect(kindOfName('mcp__library__library-add-note')).toBe('edit')
    expect(kindOfName('mcp__home__home-get-state')).toBe('read')
    expect(kindOfName('mcp__exec__run-command')).toBe('run')
  })

  it('knows DSH\'s own tools whose row says less than the tool does, and leaves unknown names as other', () => {
    expect(kindOfName('web_fetch')).toBe('web')
    expect(kindOfName('web_search')).toBe('search')
    expect(kindOfName('pwsh')).toBe('run')
    expect(kindOfName('apply_patch')).toBe('edit')
    expect(kindOfName('mcp__home__home-set-light')).toBe('other')
  })
})

describe('a step\'s kind', () => {
  it('trusts DSH\'s row variant for its tools, the theme\'s configured rows, and the name for the rest', () => {
    expect(stepKind({ flow: 'tool-call', variant: 'read', tool: 'read' })).toBe('read')
    expect(stepKind({ flow: 'tool-call', variant: 'read', tool: 'web_fetch' })).toBe('web')
    expect(stepKind({ flow: 'tool-call', variant: 'search', tool: 'glob' })).toBe('search')
    expect(stepKind({ flow: 'tool-call', variant: 'edit', tool: 'edit' })).toBe('edit')
    expect(stepKind({ flow: 'tool-call', variant: 'write', tool: 'write' })).toBe('edit')
    expect(stepKind({ flow: 'tool-call', variant: 'bash' })).toBe('run')
    expect(stepKind({ flow: 'tool-call', variant: 'others', tool: 'mcp__research__search-fetch-url' })).toBe('web')
    expect(stepKind({ flow: 'tool-call', tool: 'mcp__x__lookup', configured: 'page' })).toBe('web')
    expect(stepKind({ flow: 'tool-call', tool: 'mcp__x__fetch', configured: 'search' })).toBe('search')
  })

  it('marks thinking and context, and waits while a row has not said what it is', () => {
    expect(stepKind({ flow: 'assistant-step', variant: 'think' })).toBe('think')
    expect(stepKind({ flow: 'context' })).toBe('context')
    expect(stepKind({ flow: 'compaction' })).toBe('context')
    expect(stepKind({ flow: 'tool-call' })).toBeUndefined()
  })

  it('reads a card\'s title row from its process activity', () => {
    expect(activityKind('thinking')).toBe('think')
    expect(activityKind('commands')).toBe('run')
    expect(activityKind('webFetch')).toBe('web')
    expect(activityKind('webSearch')).toBe('search')
    expect(activityKind('tools')).toBe('other')
    expect(activityKind(null)).toBe('other')
  })

  it('has a tint with a fallback for every kind in the stylesheet', () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/styles/conversation.css'), 'utf8')
    for (const kind of TOOL_KINDS) {
      expect(css).toMatch(new RegExp(`\\[data-vesta-kind='${kind}'\\] \\{ --vesta-step-tint: var\\(--vesta-tool-tint-${kind}, `))
    }
  })
})

describe('marking the timeline', () => {
  let stop: (() => void) | undefined
  afterEach(() => { stop?.(); stop = undefined; document.body.innerHTML = '' })

  const row = (inner: string, flow = 'tool-call') => `<div data-chat-flow-kind="${flow}">${inner}</div>`

  it('marks every step row and card title on the page', () => {
    document.body.innerHTML = `<div data-step-process><button data-process-activity="commands"></button><div data-step-process-content>
      ${row('<div data-variant="read" data-tool="read"></div>')}
      ${row('<div data-variant="others" data-tool="mcp__research__search-fetch-url"></div>')}
      ${row('<div data-variant="think"></div>', 'assistant-step')}
      ${row('<div></div>', 'context')}
      ${row('<div data-vesta-tool-row="search" data-tool="mcp__x__y"></div>')}
    </div></div>`
    stampKinds(document)
    const kinds = [...document.querySelectorAll('[data-vesta-kind]')].map(element => element.getAttribute('data-vesta-kind'))
    expect(kinds).toEqual(['run', 'read', 'web', 'think', 'context', 'search'])
  })

  it('marks a row whose tool view mounts after it, before the next paint', async () => {
    document.body.innerHTML = `<div data-step-process><div data-step-process-content>${row('')}</div></div>`
    stop = watchKinds(document)
    const flow = document.querySelector('[data-chat-flow-kind]')!
    expect(flow.hasAttribute('data-vesta-kind')).toBe(false)
    flow.innerHTML = '<div data-variant="edit" data-tool="edit"></div>'
    await Promise.resolve()
    expect(flow.getAttribute('data-vesta-kind')).toBe('edit')
  })

  it('follows a card title whose activity changes while the turn runs', async () => {
    document.body.innerHTML = '<div data-step-process><button data-process-activity="thinking"></button></div>'
    stop = watchKinds(document)
    const title = document.querySelector('button')!
    expect(title.getAttribute('data-vesta-kind')).toBe('think')
    title.setAttribute('data-process-activity', 'search')
    await Promise.resolve()
    expect(title.getAttribute('data-vesta-kind')).toBe('search')
  })
})
