// @vitest-environment jsdom
/** Configured tool rows name the work in plain English and show the result when opened. */
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ToolRow } from '../src/client/tools/ToolRow.tsx'
import { pageLabel, parseToolRows, resultPreview, RESULT_PREVIEW_CHARS, summaryOf, type ToolRowConfig } from '../src/client/tools/rows.ts'
import type { ToolViewProps } from '../src/client/dsh.ts'

afterEach(cleanup)

function useDisclosure() {
  const [expanded, setExpanded] = useState(false)
  return { expanded, toggle: () => { setExpanded(open => !open) } }
}

const args = (values: Record<string, unknown>) => ({ text: (k: string) => typeof values[k] === 'string' ? values[k] as string : undefined, value: (k: string) => values[k] })
const SEARCH: ToolRowConfig = { tool: 'mcp__research__search-web-search', kind: 'search' }
const NEWS: ToolRowConfig = { tool: 'mcp__research__search-news-search', kind: 'search', titles: { running: 'Searching the news', done: 'Searched the news', stopped: 'News search stopped' } }
const FETCH: ToolRowConfig = { tool: 'mcp__research__search-fetch-url', kind: 'page' }

function show(config: ToolRowConfig, values: Record<string, unknown>, phase: 'preparing' | 'start' | 'result', result: { text?: string; isError?: boolean; interrupted?: boolean } = {}) {
  const block = phase === 'result'
    ? { args: args(values), content: result.text === undefined ? [] : [{ type: 'text', text: result.text }], isError: result.isError === true || result.interrupted === true, ...(result.interrupted === true ? { error: { name: 'Interrupted', code: 'interrupted' } } : {}) }
    : { args: args(values) }
  const props = { toolName: config.tool, phase, block, useDisclosure, config } as unknown as ToolViewProps & { config: ToolRowConfig }
  return render(<ToolRow {...props} />)
}

describe('configured tool rows', () => {
  it('names a running search and shows the query', () => {
    const { container } = show(SEARCH, { query: 'Leeds weather Saturday' }, 'start')
    expect(container.textContent).toContain('Searching the web')
    expect(container.textContent).toContain('Leeds weather Saturday')
    expect(container.querySelector('[data-state]')?.getAttribute('data-state')).toBe('running')
  })

  it('settles a search and opens its results', () => {
    const { container } = show(SEARCH, { query: 'eclipse 2027' }, 'result', { text: '1. Solar eclipse of August 2, 2027' })
    expect(container.textContent).toContain('Searched the web')
    fireEvent.click(screen.getByRole('button'))
    expect(container.querySelector('pre')?.textContent).toBe('1. Solar eclipse of August 2, 2027')
  })

  it('names the site being read and links the page when done', () => {
    show(FETCH, { url: 'https://www.metoffice.gov.uk/weather/forecast/gcwcdy1z5' }, 'start')
    expect(screen.getByText('Reading metoffice.gov.uk')).toBeTruthy()
    cleanup()
    show(FETCH, { url: 'https://www.metoffice.gov.uk/' }, 'result', { text: 'Forecast' })
    expect(screen.getByText('Read metoffice.gov.uk')).toBeTruthy()
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://www.metoffice.gov.uk/')
  })

  it('never links an address that is not http(s)', () => {
    show(FETCH, { url: 'javascript:alert(1)' }, 'result', { text: 'x' })
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('uses configured titles and reports failed and stopped calls', () => {
    const stopped = show(NEWS, { query: 'x' }, 'result', { interrupted: true })
    expect(stopped.container.textContent).toContain('News search stopped')
    expect(stopped.container.querySelector('[data-state]')?.getAttribute('data-state')).toBe('stopped')
    cleanup()
    const failed = show(FETCH, { url: 'https://example.com/a' }, 'result', { text: 'HTTP 404', isError: true })
    expect(failed.container.textContent).toContain('Could not read example.com')
  })

  it('cannot be opened before there is a result', () => {
    show(SEARCH, { query: 'x' }, 'preparing')
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('tool row helpers', () => {
  it('keeps only well-formed settings, one per tool', () => {
    expect(parseToolRows([{ tool: 'a', kind: 'search' }, { tool: 'a', kind: 'page' }, { tool: 'b', kind: 'nope' }, 'x', { kind: 'page' }]))
      .toEqual([{ tool: 'a', kind: 'search', arg: undefined, titles: {} }])
    expect(parseToolRows(undefined)).toEqual([])
  })

  it('reads a search from query, or from DSH-style queries lists', () => {
    expect(summaryOf(SEARCH, k => ({ query: 'one' })[k])).toBe('one')
    expect(summaryOf(SEARCH, k => ({ queries: ['a', 'b'] } as Record<string, unknown>)[k])).toBe('a · b')
  })

  it('labels pages by host, adding a short path', () => {
    expect(pageLabel('https://www.bbc.co.uk/weather')).toBe('bbc.co.uk/weather')
    expect(pageLabel(`https://example.com/${'a'.repeat(40)}`)).toBe('example.com')
  })

  it('cuts long results', () => {
    expect(resultPreview({ content: [{ type: 'text', text: 'x'.repeat(RESULT_PREVIEW_CHARS + 10) }] })).toHaveLength(RESULT_PREVIEW_CHARS + 1)
  })
})
