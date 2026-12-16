/**
 * The DSH contract: every member of DeepSeek Harness's browser side that the theme uses, described here instead of
 * importing DSH's type packages (DIST-3). Checked against DSH 0.2.2-rc.5. When a DSH release changes one of these,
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
  /** A chat's own scope, as DSH's per-chat services take it (the suggestion menu's controller). Absent on older DSH. */
  scope?(sessionId: string): object | undefined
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
    items: readonly { workspaceId: string; title: string; path: string; createdAt?: string | number; sessionIds: readonly string[] }[]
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
  /** Run a chat command and read its result (DSH's `remote.commands`, a service of its own). */
  commands?: { execute(sessionId: string, line: string, attachments: readonly never[]): Promise<{ ok: boolean; value?: { result: CommandResult } }> }
  /** Subscribe to a Host event. */
  $on(event: string, listener: () => void): () => void
}

/** A chat command's result. */
export interface CommandResult { kind: 'success' | 'error'; text?: string | undefined }

// ── Capabilities: another plugin's contract (vesta-capabilities), read by the theme's stand-in for its control ─────

/** The list entry the Capabilities plugin registers in the composer's left seat; the same id at a lower priority stands in for it. */
export const CAPABILITIES_ENTRY = { slot: 'conversation.input.left', id: 'vesta-capabilities', order: -10 } as const

/** One configured group of tools. `icon` names a DSH product glyph (`globe-outline`). */
export interface CapabilityGroup {
  modeLines?: Record<string, string> | undefined
  id: string
  label: string
  description: string
  icon?: string | undefined
  /** Always on; it has no switch. */
  locked: boolean
}

/** A chat's `vestaCapabilities` projection: the catalogue and this chat's switches. */
export interface CapabilityView {
  revision: number
  /** Group ids off and in effect. */
  off: readonly string[]
  /** Group ids off once a change made during a reply applies; `null` when none waits. */
  pending: readonly string[] | null
  /** Group ids off in a new chat. Absent from older builds of the plugin, which is read as none. */
  defaults?: readonly string[] | undefined
  groups: readonly CapabilityGroup[]
  /** Agent presets the switches apply to; `null` means every preset. */
  presets: readonly string[] | null
}

/** A model choice. */
export interface ModelChoice { provider: string; model: string; reasoningEffort?: string }

/** One adapter-owned thinking effort of a model (`ModelReasoningEffort`). */
export interface ModelEffort { id: string; name: string; description?: string }

/**
 * A provider-authored label beside a model's name (`LlmModelBadge`): one literal, or translations keyed by language
 * with a required English entry.
 */
export interface ModelBadge { text: string | Readonly<Record<string, string>>; tone: 'neutral' | 'info' | 'success' | 'warning' }

/** One model of a provider (`ModelCatalogModel`): every field DSH's catalogue gives the browser. */
export interface ModelEntry {
  id: string
  name: string
  description?: string
  reasoning?: { efforts: readonly ModelEffort[]; defaultEffort?: string }
  badge?: ModelBadge
}

/** One provider's models in the catalogue. */
export interface ModelGroup {
  id: string
  name: string
  models: readonly ModelEntry[]
}

/** One chat's model directory state. */
export interface ModelDirectoryState {
  current: ModelChoice | null
  groups: readonly ModelGroup[]
  status: 'idle' | 'loading' | 'ready' | 'selecting' | 'error'
  pending: ModelChoice | null
  error: string | null
  /** Whether the saved choice is in the catalogue; null while unresolved. Absent on older DSH. */
  routable?: boolean | null
  /** The saved effort's name, kept when the chosen model left the catalogue. */
  retainedEffort?: string
  /** Providers whose catalogue failed to load (the others stay usable). */
  failures?: readonly { id: string; name: string; message: string }[]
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

// ── Composer: the suggestion menu (`ctx.inputTriggers`, ui-input-trigger) ──────────────────────────────────────────

/** One row of DSH's suggestion menu (the + menu's commands, a `/` command or skill, an `@` file, folder or chat). */
export interface TriggerCandidate {
  /** Its identity, and what is typed to reach it (`/name`). */
  name: string
  /** A display title, when it is not the name. */
  label?: string
  description?: string
  /** A reference glyph, or an icon component of DSH's own set (drawn by the icon pack). */
  icon?: 'file' | 'folder' | 'session' | ComponentType<{ size?: number }>
  /** A heading shared by neighbouring rows. */
  section?: string
  /** The row can be opened in place (a folder): Tab or its arrow. */
  drill?: boolean
}

/** One step of a source's path above the menu (the folder being browsed). */
export interface TriggerCrumb { label: string; value: string; current?: boolean }

/** One source's rows. */
export interface TriggerGroup {
  source: string
  /** False when the rows' own sections name everything. */
  showGroupTitle?: boolean
  status: 'pending' | 'ready'
  items: readonly TriggerCandidate[]
}

/** The menu's state (`MenuState`). */
export interface TriggerMenuState {
  open: boolean
  /** What opened it: the typed token, or the + button's caret. One object for as long as the query stands. */
  hit: { trigger: string; query: string } | null
  groups: readonly TriggerGroup[]
  /** The row the arrow keys and the pointer share. */
  highlight: { source: string; index: number } | null
}

/** One chat's menu controller (`ctx.inputTriggers.sessionOf`): DSH keeps the state and the keyboard; a view draws it. */
export interface TriggerController {
  readonly menu: Observable<TriggerMenuState>
  readonly headers: Observable<ReadonlyMap<string, readonly TriggerCrumb[]>>
  /** The source the + button opened, until the composer next reads its text. Absent on older DSH. */
  readonly launcher?: Observable<string | null>
  pick(source: string, index: number, action?: 'pick' | 'drill'): void
  pickCrumb(source: string, index: number): void
  hover(source: string, index: number): void
  dismiss(): void
}

/** The id of DSH's own menu in the composer's overlay seat (`conversation.input.overlay`), which the theme's stands in for. */
export const SUGGESTION_MENU_ENTRY = 'slash-menu'

/** `ctx.inputTriggers`. */
export interface InputTriggers {
  sessionOf(scope: object): TriggerController
}

// ── Composer: draft attachments (the `conversation.input.attachments` seat) ───────────────────────────────────────

/** One file waiting in the composer. An image carries a preview address. */
export type DraftAttachment =
  | { kind: 'image'; id: string; file: File; previewUrl: string }
  | { kind: 'file'; id: string; file: File }

/** Where a draft's upload stands. A refusal carries the Host's `reason`: trying again cannot help. */
export type DraftUpload =
  | { status: 'uploading'; loaded: number; total?: number }
  | { status: 'ready' }
  | { status: 'error'; message?: string; reason?: string }

/** What DSH hands the attachments seat (`ComposerAttachmentsOwnerProps`). */
export interface AttachmentsOwnerProps {
  attachments: readonly DraftAttachment[]
  /** Whether files may be added now. */
  canAcceptDrop: boolean
  /** Add files through the composer's own checks; `directories` are the members of `files` that are folders. */
  onAddFiles: (files: readonly File[], directories?: ReadonlySet<File>) => void
  onRemoveAttachment: (id: string) => void
  uploads: Readonly<Record<string, DraftUpload>>
  onRetryFile: (id: string) => void
  /** The Host's refusal in words. */
  uploadFailureText: (reason: string) => string
  /** The image limits, ready to show. */
  dropLimits?: { count: number; size: string } | undefined
}

/** The data type of a file dragged from inside the app (an image in a message): DSH's `FILE_DRAG_TOKEN_TYPE`. */
export const APP_FILE_DRAG_TYPE = 'application/x-dsh-file'

/** `ctx.fileDrag` (ui-file-drag): resolves an in-app drag to its file. Optional. */
export interface FileDragService {
  read(transfer: DataTransfer): File | undefined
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

// ── Context menus (`ctx.contextMenus`, ui-context-menu; optional) ───────────────────────────────────────────────────

/** One row a contribution adds to a context menu (labels already in the reader's language). */
export interface ContextMenuAction {
  id: string
  label: string
  /** A glyph registered in the `contextMenu.icon` keyed slot under `key`. */
  icon?: { key: string }
  separatorBefore?: boolean
  disabled?: boolean
  danger?: boolean
  run?: () => void | Promise<void>
}

/** One row as a resolved menu shows it (`id` namespaced by its contribution: `<contribution>/<action>`). */
export type ContextMenuActionView = Omit<ContextMenuAction, 'run'>

/** The targets the theme resolves menus for: a chat (DSH's workspace plugin's chat actions) and the chat header. */
export type ContextMenuTarget =
  | { kind: 'session'; value: { sessionId: string; displayTitle: string } }
  | { kind: 'sessionHeader'; value: { sessionId: string } }

/** One resolved menu, owned by its caller (`ctx.contextMenus.resolve`). */
export interface ContextMenuResolution {
  readonly source: Observable<readonly ContextMenuActionView[]>
  /** Settles once every contribution has answered. */
  readonly ready: Promise<void>
  /** Run one row's action (and dispose the resolution). */
  select(id: string): void
  dispose(): void
}

/** `ctx.contextMenus`: rows for the menus DSH opens on a target kind (the chat header's "⋯" is `sessionHeader`). */
export interface ContextMenus {
  register(contribution: {
    id: string
    target: string
    order: number
    /** What re-resolves the rows while the menu is open. */
    observe?(target: { sessionId: string }): readonly Observable<unknown>[]
    resolve(target: { sessionId: string }, signal: AbortSignal): readonly ContextMenuAction[] | Promise<readonly ContextMenuAction[]>
  }): Dispose
  /** Resolve a target's menu without opening it. */
  resolve(target: ContextMenuTarget): ContextMenuResolution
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
    /** `messageCount`: replies written before the final answer (optional: the summary counts steps without it). */
    data: { turn: number; toolCallCount: number; subagentCount: number; messageCount?: number | undefined }
  }
  turnProcess?: TurnProcessControl | undefined
}

/** The keyed command view used by the Capabilities and Goal commands. */
export const COMMAND_VIEW_SLOT = 'conversation.chat.commandview'

/** The saved command outcome passed to a keyed command view. */
export interface CommandHistoryRowProps {
  node: {
    /** What followed the command's name, as it was sent (`home off`). */
    args?: string | undefined
    outcome: { kind: 'success' | 'error'; text?: string | undefined } | null
  }
}

// ── Approvals (`conversation.approval.detail`, declared by ui-approval) ────────────────────────────────────────────

/** The seat under an approval's reason: what the call it waits on will do. */
export const APPROVAL_DETAIL_SLOT = 'conversation.approval.detail'

/** A chat node as the approval detail reads it; `root` is the tool call of a `tool-call` node. */
export interface ApprovalChatNode {
  kind: string
  data?: { root?: { callId?: string | undefined; name?: string | undefined; argsRaw?: string | undefined; phase?: string | undefined } | undefined } | undefined
}

/** Props of the approval detail: the correlated call, and DSH's reader of the chat's nodes. */
export interface ApprovalDetailProps {
  callId: string
  useChat: <T>(select: (chat: { nodes: ReadonlyMap<string, ApprovalChatNode> }) => T) => T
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
