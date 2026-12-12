/**
 * The DSH contract: every member of DeepSeek Harness's browser side that the theme uses, described here instead of
 * importing DSH's type packages. Checked against DSH 0.2.2-rc.5. When a DSH release changes one of these,
 * this file and `compat.ts` are where the change lands; `scripts/compat-check.mjs` finds it.
 *
 * Only types: at run time the theme reaches DSH through the Cordis context it is given and the modules the web app
 * hands every plugin bundle (React, React DOM).
 */
import type { ComponentType } from 'react'

/** Undo a registration. */
export type Dispose = () => void

/** A value that can change, as DSH's slot renderer binds it (`hooks` compartment → `use<Name>` prop). */
export interface Observable<T> {
  getSnapshot(): T
  subscribe(listener: () => void): Dispose
}

/** A `use<Name>` prop bound by the renderer from an injected observable. */
export type SelectorHook<T> = <R>(select: (value: T) => R) => R

// ── Theme service (`ctx.theme`, ui-theme) ───────────────────────────────────────────────────────────────────────────

/** CSS custom properties a theme sets on the page. */
export type ThemeTokens = Record<`--${string}`, string>

/** SVG documents replacing DSH's product icons, keyed by symbol id (`dsw-icon-<glyph>-<regular|medium>`). */
export type IconReplacements = Record<string, string>

/** A registered theme. */
export interface ThemeDefinition {
  id: string
  colorScheme: 'light' | 'dark'
  tokens: ThemeTokens
  icons?: IconReplacements
}

/** Font roles DSH sizes separately. */
export type FontRole = 'text' | 'code' | 'terminal'

/** The active theme and the saved preference. */
export interface ThemeSnapshot {
  active: { id: string; colorScheme: 'light' | 'dark'; tokens: ThemeTokens }
  preference: string
  /** Font sizes in px, per role (DSH's Settings font size). */
  fontSizes: Record<FontRole, number>
  /** CSS font-family lists per role; empty for the default. */
  fontFamilies: Record<FontRole, string>
}

/** `ctx.theme`. */
export interface ThemeService {
  register(theme: ThemeDefinition): Dispose
  getTheme(): ThemeSnapshot
  setTheme(id: string): void
}

// ── Sessions (the renderer's standard `useSessions` prop) ─────────────────────────────────────────────────────────

/** One session as the browser holds it, as far as the theme reads it. */
export interface SessionSummary {
  id: string
  title?: string | undefined
  /** Views holding the session open; `mainView` above 0 is the chat on screen. */
  retainedBy: { mainView?: number }
}

/** The sessions state the `useSessions` selector reads. */
export interface SessionsState {
  byId: Readonly<Record<string, SessionSummary>>
}

// ── Chats: DSH's client session, workspace and navigation services ────────────────────────────────────────────────

/** One chat in DSH's session list (`ctx.sessions.list`). */
export interface SessionListRow {
  id: string
  displayTitle: string
  running: boolean
  blank: boolean
  updatedAt: number
  origin?: 'subagent'
  retainedBy: { mainView?: number }
}

/** DSH's session list. */
export interface SessionList {
  ids: readonly string[]
  byId: Readonly<Record<string, SessionListRow>>
}

/** The result of a session operation on the Host. */
export interface RemoteResult { ok: boolean; error?: { message: string } }

/** `ctx.sessions`: DSH's client sessions. */
export interface SessionsService {
  readonly list: Observable<SessionList>
  /** A chat's live binding, when it is connected. */
  binding(sessionId: string): SessionBinding | undefined
  /** Run an operation on a session while holding it open. */
  using<T>(sessionId: string, options: { source: string }, operation: (reference: { binding: { session: { rename(title: string): Promise<RemoteResult> } } }) => T | Promise<T>): Promise<T>
}

/** One chat's live binding, as far as the composer uses it. */
export interface SessionBinding {
  session: { command(text: string): Promise<RemoteResult & { value?: { matched: boolean } }> }
}

/** `ctx.workspaces`: DSH's workspace registry, pins and archive. */
export interface WorkspacesService {
  readonly list: Observable<{
    items: readonly { workspaceId: string; title: string; path: string; sessionIds: readonly string[] }[]
    pinnedSessionIds: readonly string[]
    archivedSessionIds: readonly string[]
  }>
  /** Register an existing directory as a workspace (the theme's folders; guarded: absent on older harnesses). */
  create?(input: { path: string }): Promise<{ workspaceId: string; title: string; path: string }>
  /** Rename a workspace. */
  rename?(workspaceId: string, title: string): Promise<unknown>
  /** Remove a workspace's registration; its directory, files and chats are never deleted. */
  delete?(workspaceId: string): Promise<void>
}

/** `ctx.uiWorkspace`: DSH's chat navigation, used by DSH's own chat and conversation plugins. */
export interface UiWorkspaceService {
  openSession(sessionId: string): void
  startSession(workspaceId?: string): void
  pinSession(sessionId: string): Promise<void>
  unpinSession(sessionId: string): Promise<void>
  /** Rejects with `rpcError.code === 'workspace/session-active'` when the chat still works and `stopActivity` is not set. */
  archiveSession(sessionId: string, options?: { stopActivity?: boolean }): Promise<void>
  /** Drops the archive mark; the chat returns to its place, without its pin. */
  unarchiveSession(sessionId: string): Promise<void>
  /** Create one child directory on the Host (DSH's folder picker; it needs the picker's browse capability). */
  createDirectory?(path: string, name: string): Promise<string>
}

// ── Composer: access modes and models ──────────────────────────────────────────────────────────────────────────────

/** One access mode in the harness's catalogue (`remote.permissionPresets.catalog()`). */
export interface AccessMode {
  value: string
  name: string
  description?: string
}

/** A chat's current access mode (its `permissions` projection). */
export interface AccessSelection { currentValue: string }

/** DSH's typed remote calls the composer uses (`ctx.remote`). */
export interface RemoteService {
  permissionPresets: { catalog(): Promise<{ ok: boolean; value?: { options: readonly AccessMode[] }; error?: { code: string; message: string } }> }
  /** The scheduled tasks (ui-schedule's catalogue), read by the new-chat cards. Absent without DSH's schedule plugin. */
  schedule?: { catalog(): Promise<{ ok: boolean; value?: readonly ScheduleEntry[] }> }
  /** Subscribe to a Host event. */
  $on(event: string, listener: () => void): () => void
}

/** A model choice. */
export interface ModelChoice { provider: string; model: string; reasoningEffort?: string }

/** One provider's models in the catalogue. */
export interface ModelGroup {
  id: string
  name: string
  models: readonly { id: string; name: string; description?: string; reasoning?: { efforts: readonly { id: string; name: string }[]; defaultEffort?: string } }[]
}

/** One chat's model directory state. */
export interface ModelDirectoryState {
  current: ModelChoice | null
  groups: readonly ModelGroup[]
  status: 'idle' | 'loading' | 'ready' | 'selecting' | 'error'
  pending: ModelChoice | null
  error: string | null
}

/** One chat's model directory (`ctx.modelDirectories.directoryFor(id)`, ui-model-selection). */
export interface ModelDirectory {
  readonly store: Observable<ModelDirectoryState>
  load(): Promise<ModelDirectoryState>
  select(choice: ModelChoice): Promise<{ ok: boolean }>
}

/** `ctx.modelDirectories`. */
export interface ModelDirectories {
  directoryFor(sessionId: string): ModelDirectory
}

// ── Locale service (`ctx.locale`) ───────────────────────────────────────────────────────────────────────────────────

/** Translate a key of a namespace, with `{name}` parameters. */
export type Translate<K extends string = string> = (key: K, params?: Record<string, string | number>) => string

/** `ctx.locale`. DSH requires a `zh` entry; the theme is English only and passes its English copy there. */
export interface LocaleService {
  register(namespace: string, dictionaries: { en: Record<string, string>; zh: Record<string, string> }): Dispose
  bind(namespace: string): Translate
}

// ── Slot service (`ctx.slots`, ui-renderer) ────────────────────────────────────────────────────────────────────────

/** A child slot an entry declares (and so may render). */
export interface ChildSlot { kind: 'single' | 'list' | 'keyed' | 'chain' | 'hoc'; scope: 'root' | 'session' | 'session-maybe' }

/** Options of one slot registration. */
export interface SlotRegistration {
  name: string
  /** Keyed slots: which key. */
  key?: string
  /** List slots: entry id (the same id at a lower priority stands in for another plugin's entry). */
  id?: string
  priority?: number
  order?: number
  locale?: string
  children?: Record<string, ChildSlot>
  inject?: (...args: never[]) => object
}

/** A registered entry, as `entries()` lists it. */
export interface SlotEntry { options: { key?: string; id?: string; name: string } }

/** `ctx.slots`. */
export interface SlotService {
  /** Run `factory` once the slot is declared (and again after it is redeclared); its registrations leave with the slot. */
  inject(slot: string, factory: () => Dispose | Generator<Dispose, void, unknown> | void): void
  register(options: SlotRegistration, component: ComponentType<never>): Dispose
  /** Root-scoped values every component receives (`hooks` become `use<Name>` props). */
  provideRoot(values: { hooks: Record<string, Observable<unknown>> }): Dispose
  entries(slot: string): readonly SlotEntry[]
  /** Entries of a slot with their registration options (labels of list entries included). */
  entriesOfSlot(slot: string): readonly { options: { id?: string; order?: number; label?: string | (() => string) } }[]
  subscribe(slot: string, listener: () => void): Dispose
  /** Names of declared slots, where the DSH version offers it (compat probes). */
  declared?(): readonly string[]
}

/** What the renderer gives a component besides its owner props. */
export interface RenderProps {
  /** `fallback` renders while no entry occupies the slot. */
  renderSlot: (slot: string, owner: object, options?: { entryKey?: string; fallback?: React.ReactNode }) => React.ReactNode
}

// ── Settings forms (`ctx.configForms`, ui-settings) ─────────────────────────────────────────────────────────────────

/** One config row's saved values in the browser. */
export interface ConfigForm<T> {
  getSnapshot(): { value?: Partial<T> | undefined }
  subscribe(listener: () => void): Dispose
  /** Resolves false when the harness refused the write (it does not throw). */
  set<K extends keyof T & string>(key: K, value: T[K]): Promise<boolean>
}

/** `ctx.configForms`. */
export interface ConfigForms {
  get<T>(rowId: string): ConfigForm<T>
}

// ── Layout service (`ctx.layout`): provided by the theme's frame in place of ui-layout ─────────────────────────────

/** The main panel shown: null is the conversation. */
export interface PanelInfo { readonly activePanelId: string | null }

/** `ctx.layout`, the contract DSH's plugins call (rc.5: unchanged in 0.2.3-alpha.4). */
export interface LayoutService {
  readonly panelInfo: Observable<PanelInfo>
  selectPanel(panelId: string | null): void
  beginNavigation(): AbortSignal
  toggleSidebar(): void
  openRightbar(track: boolean, fullscreen: boolean): void
  closeRightbar(): void
}

// ── Chat rows (`conversation.chat.node`, ui-chat) ─────────────────────────────────────────────────────────────────

/** The turn a chat row belongs to, as far as the turn summary reads it. */
export interface ChatTurn {
  status: 'open' | 'closed'
  start?: { time: number } | undefined
  end?: { time: number; data: { reason: { kind: string } } } | undefined
}

/** Where a chat row sits. */
export type ChatLocation =
  | { kind: 'turn' | 'step'; turn: ChatTurn }
  | { kind: 'root' | 'session' | 'other' }

/** The fold control DSH hands the `turn-process` row. */
export interface TurnProcessControl {
  hasContent: boolean
  foldable: boolean
  open: boolean
  setOpen(open: boolean): void
}

/** Props of the `turn-process` row (the turn summary). */
export interface TurnProcessRowProps {
  node: {
    location: ChatLocation
    data: { turn: number; toolCallCount: number; subagentCount: number }
  }
  turnProcess?: TurnProcessControl | undefined
}

/** The keyed command view used by the Capabilities and Goal commands. */
export const COMMAND_VIEW_SLOT = 'conversation.chat.commandview'

/** The saved command outcome passed to a keyed command view. */
export interface CommandHistoryRowProps {
  node: { outcome: { kind: 'success' | 'error'; text?: string | undefined } | null }
}

// ── Tool views (`tool.call.toolview`, keyed by tool name; ui-tool) ─────────────────────────────────────────────────

/** The lazy argument reader DSH gives tool views. */
export interface ToolArgs {
  text(key: string): string | undefined
  value(key: string): unknown
}

/** A settled tool call as a view reads it. */
export interface ToolResult {
  args: ToolArgs
  content: readonly ({ type: 'text'; text: string } | { type: string })[]
  isError: boolean
  error?: { name: string; code: string } | undefined
  meta?: unknown
}

/** Props of a tool view, by stage of the call. */
export type ToolViewProps = {
  toolName: string
  useDisclosure: () => { expanded: boolean; toggle: () => void }
} & (
  | { phase: 'preparing' | 'start'; block: { args: ToolArgs } }
  | { phase: 'result'; block: ToolResult }
)

declare module '@deepseek-ai/cordis' {
  interface Context {
    theme: ThemeService
    locale: LocaleService
    slots: SlotService
    configForms: ConfigForms
  }
  interface Events {
    'theme/change'(snapshot: ThemeSnapshot): void
  }
}

/** One scheduled task as DSH's schedule catalogue lists it, as far as the new-chat cards read it. */
export interface ScheduleEntry {
  id: string
  title: string
  /** The timing kind: `after`, `at`, `every`, `daily`, `weekly`, `cron` or `rrule`. */
  kind: string
  /** The next run (ISO time). */
  scheduledAt?: string
  status: 'active' | 'paused' | 'ended'
  /** Where it delivers: one chat, or a new chat each time (created in `create.cwd`). */
  target: { kind: string; sessionId?: string; create?: { cwd?: string } }
}

/** One background job (DSH's `JobView`), as far as the new-chat cards read it. */
export interface JobInfo {
  id: string
  label: string
  status: 'running' | 'stopping' | 'completed' | 'killed' | 'failed'
  startedAt: number
}

/** DSH's background-jobs service (`ctx.jobs`, job-controller): rows per chat, loaded while watched. */
export interface JobsService {
  readonly state: Observable<{ readonly rows: Readonly<Record<string, readonly JobInfo[]>> }>
  /** Load and follow one chat's jobs; returns the unwatch. */
  watchRows(sessionId: string): () => void
}
