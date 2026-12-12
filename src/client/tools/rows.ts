/**
 * Configured tool rows: plain-English rows for tool calls DSH has no view of its own for (an MCP server's tools, for
 * example). Each entry in the theme's `toolRows` setting names a tool and how to read it:
 * - `search`: the summary is the search text (the `query` argument, or `queries` joined);
 * - `page`: the summary is the page (the `url` argument), shown as its site, and a finished read links the page.
 * Titles default per kind and can be set per tool. Pure helpers here; the row itself is `ToolRow.tsx`.
 */

/** How a configured tool reads. */
export type ToolRowKind = 'search' | 'page'

/** One configured tool row (the theme's `toolRows` setting). */
export interface ToolRowConfig {
  tool: string
  kind: ToolRowKind
  /** The argument holding the search text or address (default `query` or `url`). */
  arg?: string | undefined
  /** Titles per stage; `{site}` stands for the page's site. */
  titles?: Partial<Record<TitleStage, string>> | undefined
}

/** A row's state, matching DSH's tool row states (the step timeline's dot colours read them). */
export type RowState = 'preparing' | 'running' | 'ok' | 'error' | 'stopped'

/** Which title a state shows. */
export type TitleStage = 'running' | 'done' | 'failed' | 'stopped'

/** Default titles per kind. */
export const DEFAULT_TITLES: Record<ToolRowKind, Record<TitleStage, string>> = {
  search: { running: 'Searching the web', done: 'Searched the web', failed: 'Search failed', stopped: 'Search stopped' },
  page: { running: 'Reading {site}', done: 'Read {site}', failed: 'Could not read {site}', stopped: 'Stopped reading {site}' },
}

/**
 * Validate the `toolRows` setting, dropping malformed entries.
 * @param value - the setting as saved.
 * @returns usable entries, one per tool (the first wins).
 */
export function parseToolRows(value: unknown): ToolRowConfig[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: ToolRowConfig[] = []
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue
    const { tool, kind, arg, titles } = entry as Record<string, unknown>
    if (typeof tool !== 'string' || tool === '' || seen.has(tool) || (kind !== 'search' && kind !== 'page')) continue
    seen.add(tool)
    const cleanTitles: Partial<Record<TitleStage, string>> = {}
    if (typeof titles === 'object' && titles !== null) {
      for (const stage of ['running', 'done', 'failed', 'stopped'] as const) {
        const title = (titles as Record<string, unknown>)[stage]
        if (typeof title === 'string' && title !== '') cleanTitles[stage] = title
      }
    }
    out.push({ tool, kind, arg: typeof arg === 'string' && arg !== '' ? arg : undefined, titles: cleanTitles })
  }
  return out
}

/**
 * The stage a state shows a title for.
 * @param state - the row's state.
 * @returns the title stage.
 */
export function titleStage(state: RowState): TitleStage {
  switch (state) {
    case 'preparing':
    case 'running': return 'running'
    case 'ok': return 'done'
    case 'error': return 'failed'
    case 'stopped': return 'stopped'
  }
}

/**
 * The state of a settled call, read as DSH's own rows read it.
 * @param result - the settled result.
 * @returns ok, error, or stopped (interrupted).
 */
export function settledState(result: { isError: boolean; error?: { code: string } | undefined; meta?: unknown }): RowState {
  if (result.error?.code === 'interrupted') return 'stopped'
  const meta = result.meta
  const stopped = typeof meta === 'object' && meta !== null && !Array.isArray(meta) && (meta as { stopped?: unknown }).stopped === true
  return result.isError || stopped ? 'error' : 'ok'
}

/**
 * Parse an address the row may link to.
 * @param url - candidate address.
 * @returns the URL when it is http or https, else undefined.
 */
export function safeUrl(url: string): URL | undefined {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed : undefined
  } catch {
    // Not an absolute address: the row shows it as text and offers no link.
    return undefined
  }
}

/**
 * A page's short label: its host without `www.`, and its path when that is short.
 * @param url - the address.
 * @returns the label, or the text as given when it is not an http(s) address.
 */
export function pageLabel(url: string): string {
  const parsed = safeUrl(url)
  if (parsed === undefined) return url
  const host = parsed.hostname.replace(/^www\./, '')
  const path = parsed.pathname === '/' ? '' : parsed.pathname
  return path.length > 0 && path.length <= 32 ? `${host}${path}` : host
}

/** Longest result text an opened row shows; the full text stays in DSH's trajectory view. */
export const RESULT_PREVIEW_CHARS = 6000

/**
 * The result text shown when a row is opened.
 * @param result - the settled result.
 * @returns text blocks verbatim, other blocks as JSON, cut to {@link RESULT_PREVIEW_CHARS}.
 */
export function resultPreview(result: { content: readonly ({ type: string; text?: string })[]; error?: { name: string; code: string } | undefined }): string {
  const parts = result.content.map(block => block.type === 'text' && typeof block.text === 'string' ? block.text : JSON.stringify(block, null, 2))
  if (parts.length === 0 && result.error !== undefined) parts.push(`${result.error.name}: ${result.error.code}`)
  const text = parts.join('\n').trim()
  return text.length > RESULT_PREVIEW_CHARS ? `${text.slice(0, RESULT_PREVIEW_CHARS)}…` : text
}

/**
 * The summary a row shows for its arguments.
 * @param config - the tool's configuration.
 * @param read - reads one argument as text or a list of texts.
 * @returns the search text or the page address.
 */
export function summaryOf(config: ToolRowConfig, read: (key: string) => unknown): string {
  const key = config.arg ?? (config.kind === 'page' ? 'url' : 'query')
  const value = read(key) ?? (config.kind === 'search' && config.arg === undefined ? read('queries') : undefined)
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.filter(item => typeof item === 'string').join(' · ')
  return ''
}
