/**
 * Tool kinds: every step on the timeline shows its tool's icon in a small circle tinted by
 * what the step does, so a turn's work reads at a glance (searching, reading, changing files, running commands, the
 * web, thinking, context). The kind comes from what DSH already says about the row (its row variant, its process
 * activity), the theme's own `toolRows` setting, and, for tools DSH has no row for (an MCP server's tools, for
 * example), the words of the tool's name. Pure helpers here; `stampKinds` marks DSH's rows for the stylesheet.
 */

/** What a step does; each kind has a tint (`--vesta-tool-tint-<kind>`). */
export type ToolKind = 'search' | 'read' | 'edit' | 'run' | 'web' | 'think' | 'context' | 'other'

/** Every kind, in the order the stylesheet lists them. */
export const TOOL_KINDS: readonly ToolKind[] = ['search', 'read', 'edit', 'run', 'web', 'think', 'context', 'other']

/** DSH's tool row variants (`data-variant` on its tool rows). */
const VARIANT_KINDS: Record<string, ToolKind> = {
  search: 'search',
  read: 'read',
  write: 'edit',
  edit: 'edit',
  bash: 'run',
  code: 'run',
  think: 'think',
}

/** DSH's tool names whose variant says less than the tool does. */
const TOOL_NAME_KINDS: Record<string, ToolKind> = {
  web_fetch: 'web',
  web_search: 'search',
  pwsh: 'run',
  apply_patch: 'edit',
  str_replace_editor: 'edit',
  run_code: 'run',
  terminal_open: 'run',
  terminal_read: 'run',
  terminal_signal: 'run',
  job_output: 'run',
  job_kill: 'run',
  job_list: 'run',
  session_search: 'search',
  session_event_search: 'search',
  todo_write: 'edit',
}

/** DSH's process activities (`data-process-activity` on a step card's title row). */
const ACTIVITY_KINDS: Record<string, ToolKind> = {
  thinking: 'think',
  read: 'read',
  readImage: 'read',
  search: 'search',
  edit: 'edit',
  write: 'edit',
  commands: 'run',
  code: 'run',
  webSearch: 'search',
  webFetch: 'web',
}

/**
 * Words in a tool's name that say what it does, strongest first: a browser or a page beats a search ("search-fetch-url"
 * reads a page), a search beats a read ("memory-search"), and so on.
 */
const NAME_WORDS: readonly (readonly [ToolKind, readonly string[]])[] = [
  ['web', ['browser', 'navigate', 'fetch', 'url', 'page', 'screenshot', 'snapshot', 'http', 'click']],
  ['search', ['search', 'find', 'grep', 'glob', 'recall', 'query', 'lookup', 'similar']],
  ['run', ['bash', 'shell', 'exec', 'run', 'command', 'terminal', 'pwsh', 'script', 'job']],
  ['edit', ['write', 'edit', 'patch', 'update', 'apply', 'replace', 'create', 'add', 'delete', 'remove', 'rename', 'move', 'undo', 'save']],
  ['read', ['read', 'get', 'list', 'view', 'open', 'cat', 'inspect', 'show', 'history', 'status', 'note', 'notes', 'file', 'files']],
]

/**
 * The words of a tool's name: an MCP prefix (`mcp__server__`) dropped, split on separators and camel case.
 * @param name - the wire tool name.
 * @returns lower-case words.
 */
export function nameWords(name: string): string[] {
  return name.replace(/^mcp__[^_]+(?:_[^_]+)*?__/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(word => word !== '')
}

/**
 * The kind of a tool from its name alone.
 * @param name - the wire tool name.
 * @returns the kind, or `other` when the name says nothing known.
 */
export function kindOfName(name: string): ToolKind {
  const known = TOOL_NAME_KINDS[name]
  if (known !== undefined) return known
  const words = new Set(nameWords(name))
  for (const [kind, list] of NAME_WORDS) if (list.some(word => words.has(word))) return kind
  return 'other'
}

/** What a step row tells about its tool. */
export interface StepFacts {
  /** DSH's flow kind of the row (`tool-call`, `context`, `assistant-step`, `compaction`, …). */
  flow?: string | null | undefined
  /** DSH's row variant (`data-variant`). */
  variant?: string | null | undefined
  /** The wire tool name (`data-tool`). */
  tool?: string | null | undefined
  /** The theme's configured row kind (`toolRows`: `search` or `page`). */
  configured?: string | null | undefined
}

/**
 * The kind of one step.
 * @param facts - what the row says.
 * @returns the kind, or undefined when the row has not said enough yet (its tool view has not mounted).
 */
export function stepKind({ flow, variant, tool, configured }: StepFacts): ToolKind | undefined {
  if (flow === 'context' || flow === 'compaction') return 'context'
  if (configured === 'search') return 'search'
  if (configured === 'page') return 'web'
  if (tool !== null && tool !== undefined && tool !== '') {
    const named = TOOL_NAME_KINDS[tool]
    if (named !== undefined) return named
    const byVariant = variant === null || variant === undefined ? undefined : VARIANT_KINDS[variant]
    return byVariant ?? kindOfName(tool)
  }
  if (variant !== null && variant !== undefined) return VARIANT_KINDS[variant] ?? 'other'
  return undefined
}

/**
 * The kind of a step card's title row, from DSH's process activity.
 * @param activity - `data-process-activity`.
 * @returns the kind.
 */
export function activityKind(activity: string | null): ToolKind {
  return activity === null ? 'other' : ACTIVITY_KINDS[activity] ?? 'other'
}

/** The mark the stylesheet reads. */
export const KIND_ATTRIBUTE = 'data-vesta-kind'
/** A step row on the timeline, and a step card's title row. */
export const STEP_ROW = '[data-step-process-content] > [data-chat-flow-kind]'
export const GROUP_TITLE = '[data-step-process] button[data-process-activity]'

/**
 * Mark one step row or card title with its kind (only when it changed, so the mark costs no style work otherwise).
 * @param element - a step row or a card title row.
 */
export function stampKind(element: Element): void {
  let kind: ToolKind | undefined
  if (element.matches(GROUP_TITLE)) {
    kind = activityKind(element.getAttribute('data-process-activity'))
  } else {
    const row = element.querySelector('[data-tool], [data-variant]')
    kind = stepKind({
      flow: element.getAttribute('data-chat-flow-kind'),
      variant: row?.getAttribute('data-variant'),
      tool: element.querySelector('[data-tool]')?.getAttribute('data-tool'),
      configured: element.querySelector('[data-vesta-tool-row]')?.getAttribute('data-vesta-tool-row'),
    })
  }
  if (kind === undefined) return
  if (element.getAttribute(KIND_ATTRIBUTE) !== kind) element.setAttribute(KIND_ATTRIBUTE, kind)
}

/**
 * Mark every step row and card title in or around a changed part of the page.
 * @param root - the changed element (or the whole document).
 */
export function stampKinds(root: Element | Document): void {
  if (root instanceof Element) {
    const row = root.closest(STEP_ROW)
    if (row !== null) stampKind(row)
    const title = root.closest(GROUP_TITLE)
    if (title !== null) stampKind(title)
  }
  for (const element of root.querySelectorAll(`${STEP_ROW}, ${GROUP_TITLE}`)) stampKind(element)
}

/**
 * Keep the timeline's rows marked with their kinds: once over the page, then for every element DSH adds (a row, its
 * tool view mounting a moment later, a card title). The marks are set in the observer's callback, before the next
 * paint, so a row never shows untinted first.
 * @param doc - the page.
 * @returns a function that stops watching.
 */
export function watchKinds(doc: Document): () => void {
  stampKinds(doc)
  if (typeof MutationObserver === 'undefined') return () => {}
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target instanceof Element) stampKinds(record.target)
        continue
      }
      for (const node of record.addedNodes) if (node instanceof Element) stampKinds(node)
    }
  })
  // A card's title row changes its activity in place while the turn runs.
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-process-activity'] })
  return () => { observer.disconnect() }
}
