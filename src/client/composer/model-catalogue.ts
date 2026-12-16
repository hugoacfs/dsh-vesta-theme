/**
 * The model picker's data: what it reads from DSH's model directory and how it orders it. Pure functions, so the
 * picker's search, recents and the thinking control's meter are tested without a page.
 *
 * Everything shown comes from fields DSH's catalogue really gives (`ModelCatalogModel`: id, name, description, the
 * thinking efforts and a provider badge; the provider's id and name). The one thing the theme keeps itself is the
 * list of recent picks, in this browser's storage.
 */
import type { ModelBadge, ModelChoice, ModelEffort, ModelEntry, ModelGroup } from '../dsh.ts'

/** A catalogue holding more models than this gets a search field and the recent picks first. */
export const SEARCH_AFTER = 6

/** How many recent picks lead the list. */
export const RECENT_SHOWN = 4

/** How many recent picks are kept. */
const RECENT_KEPT = 8

/** The browser storage key of the recent picks. */
export const RECENT_KEY = 'vesta-theme.recent-models'

/** Effort ids that mean "no thinking": the bottom of the scale, not part of a model's thinking range. */
const NO_THINKING = ['off', 'none']

/** One model with its provider. */
export interface CatalogueEntry {
  group: ModelGroup
  model: ModelEntry
  /** The pair's key, unique in the catalogue. */
  key: string
}

/** One section of the list: the recent picks, or the models (the rest of them when the recent picks lead). */
export interface CatalogueSection {
  id: 'recent' | 'models'
  /** The provider whose models these are, when the section is one provider's: its heading, said once. */
  provider?: string | undefined
  entries: readonly CatalogueEntry[]
}

/**
 * A provider and model's key.
 * @param provider - the provider id.
 * @param model - the model id.
 * @returns a key no other pair has.
 */
export function entryKey(provider: string, model: string): string {
  return JSON.stringify([provider, model])
}

/**
 * Every model of the catalogue, in the catalogue's order.
 * @param groups - the providers.
 * @returns the models with their providers.
 */
export function catalogueEntries(groups: readonly ModelGroup[]): CatalogueEntry[] {
  return groups.flatMap(group => group.models.map(model => ({ group, model, key: entryKey(group.id, model.id) })))
}

/**
 * How well a model matches one search term: lower is better, undefined is no match. The name counts most (its start,
 * then a word's start, then anywhere), then the model's id, its provider and its description.
 * @param entry - the model.
 * @param term - one lower-case term.
 * @returns the rank.
 */
function termRank(entry: CatalogueEntry, term: string): number | undefined {
  const name = entry.model.name.toLowerCase()
  if (name.startsWith(term)) return 0
  if (name.split(/[\s._:/-]+/).some(word => word.startsWith(term))) return 1
  if (name.includes(term)) return 2
  if (entry.model.id.toLowerCase().includes(term)) return 3
  if (entry.group.name.toLowerCase().includes(term) || entry.group.id.toLowerCase().includes(term)) return 4
  if (entry.model.description?.toLowerCase().includes(term) === true) return 5
  return undefined
}

/**
 * How well a model matches a search: every term must match somewhere.
 * @param entry - the model.
 * @param query - what was typed.
 * @returns the rank (lower is better), or undefined when it does not match.
 */
export function searchRank(entry: CatalogueEntry, query: string): number | undefined {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(term => term !== '')
  let total = 0
  for (const term of terms) {
    const rank = termRank(entry, term)
    if (rank === undefined) return undefined
    total += rank
  }
  return total
}

/**
 * The list's sections. With a search, the matching models, best first across providers, each naming its provider; without
 * one, the recent picks (when asked for) and then each provider's other models under the provider's name, said once.
 * A model is listed once, and the current one not at all: it is shown above the list (each thing once).
 * @param groups - the providers.
 * @param query - the search, or ''.
 * @param recent - recent picks' keys, the latest first ([] for none).
 * @param current - the current model's key, left out of the list.
 * @returns the sections, empty ones left out.
 */
export function arrangeCatalogue(groups: readonly ModelGroup[], query: string, recent: readonly string[], current?: string): CatalogueSection[] {
  const all = catalogueEntries(groups).filter(entry => entry.key !== current)
  if (query.trim() !== '') {
    const entries = all.map((entry, place) => ({ entry, place, rank: searchRank(entry, query) }))
      .filter((item): item is { entry: CatalogueEntry; place: number; rank: number } => item.rank !== undefined)
      .sort((a, b) => a.rank - b.rank || a.place - b.place)
      .map(item => item.entry)
    return entries.length > 0 ? [{ id: 'models', entries }] : []
  }
  const byKey = new Map(all.map(entry => [entry.key, entry]))
  const recentEntries = recent.map(key => byKey.get(key)).filter((entry): entry is CatalogueEntry => entry !== undefined).slice(0, RECENT_SHOWN)
  const taken = new Set(recentEntries.map(entry => entry.key))
  const rest = all.filter(entry => !taken.has(entry.key))
  const sections: CatalogueSection[] = []
  if (recentEntries.length > 0) sections.push({ id: 'recent', entries: recentEntries })
  for (const group of groups) {
    const entries = rest.filter(entry => entry.group.id === group.id)
    if (entries.length > 0) sections.push({ id: 'models', provider: group.name, entries })
  }
  return sections
}

/** The part of `Storage` the recents use. */
type RecentStore = Pick<Storage, 'getItem' | 'setItem'>

/**
 * The browser's storage, when the page may use it.
 * @returns local storage, or undefined.
 */
function browserStore(): RecentStore | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/**
 * The recent picks, the latest first.
 * @param store - where they are kept (the browser's storage by default).
 * @returns their keys.
 */
export function readRecent(store: RecentStore | undefined = browserStore()): string[] {
  try {
    const value: unknown = JSON.parse(store?.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((key): key is string => typeof key === 'string').slice(0, RECENT_KEPT) : []
  } catch {
    return []
  }
}

/**
 * Note a pick as the latest.
 * @param choice - the provider and model picked.
 * @param store - where the picks are kept (the browser's storage by default).
 * @returns the new list.
 */
export function rememberPick(choice: Pick<ModelChoice, 'provider' | 'model'>, store: RecentStore | undefined = browserStore()): string[] {
  const key = entryKey(choice.provider, choice.model)
  const next = [key, ...readRecent(store).filter(other => other !== key)].slice(0, RECENT_KEPT)
  try { store?.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* private mode or full: recents are a convenience */ }
  return next
}

/** How many ticks the thinking meter draws, about: each effort gets the same share of them. */
const METER_TICKS = 40

/** The fewest ticks one effort gets (a model with many efforts). */
const MIN_TICKS = 4

/** One tick of the thinking meter. */
export interface MeterTick {
  /** How tall it stands, 0 (the baseline) to 1 (the top of the scale). */
  at: number
  /** Whether the chosen effort reaches it. */
  lit: boolean
}

/** The thinking meter for a model's efforts and the chosen one. */
export interface Meter {
  /** The chosen effort's place, or -1 when it is not on the scale. */
  index: number
  /** The ticks, left to right: the same number under each effort. */
  ticks: readonly MeterTick[]
}

/**
 * Whether an effort means "no thinking".
 * @param id - the effort's id.
 * @returns true for the bottom of the scale.
 */
export function isNoThinking(id: string): boolean {
  return NO_THINKING.includes(id)
}

/**
 * The thinking meter: a row of fine ticks that rise from the lowest thinking effort to the highest, lit as far as the
 * chosen one. An effort that means no thinking keeps flat, unlit ticks: with thinking off the meter is dark.
 * @param efforts - the model's efforts, lowest first (DSH's order).
 * @param id - the chosen effort.
 * @returns the chosen effort's place and the ticks.
 */
export function effortMeter(efforts: readonly ModelEffort[], id: string | undefined): Meter {
  const index = efforts.findIndex(effort => effort.id === id)
  const each = Math.max(MIN_TICKS, Math.round(METER_TICKS / Math.max(1, efforts.length)))
  const flat = efforts.filter(effort => isNoThinking(effort.id)).length * each
  const rising = efforts.length * each - flat
  const ticks: MeterTick[] = []
  let climbed = 0
  efforts.forEach((effort, place) => {
    const off = isNoThinking(effort.id)
    for (let i = 0; i < each; i++) {
      const at = off ? 0 : rising > 1 ? climbed / (rising - 1) : 1
      if (!off) climbed++
      ticks.push({ at: Math.round(at * 1000) / 1000, lit: !off && place <= index })
    }
  })
  return { index, ticks }
}

/**
 * Whether the catalogue says a model can think: it offers an effort other than "off".
 * @param model - the model.
 * @returns true when it has a thinking effort.
 */
export function canThink(model: ModelEntry): boolean {
  return (model.reasoning?.efforts ?? []).some(effort => !isNoThinking(effort.id))
}

/**
 * A badge's English text.
 * @param badge - the provider's badge.
 * @returns its text, or undefined when it has none.
 */
export function badgeText(badge: ModelBadge | undefined): string | undefined {
  if (badge === undefined) return undefined
  const text = typeof badge.text === 'string' ? badge.text : badge.text.en
  return typeof text === 'string' && text.trim() !== '' ? text : undefined
}

/**
 * Find a model in the catalogue.
 * @param state - the directory state.
 * @param state.groups - the providers.
 * @param choice - a provider and model.
 * @returns the model and its provider, if listed.
 */
export function findModel(state: { groups: readonly ModelGroup[] }, choice: Pick<ModelChoice, 'provider' | 'model'> | null): { group: ModelGroup; model: ModelEntry } | undefined {
  if (choice === null) return undefined
  const group = state.groups.find(g => g.id === choice.provider)
  const model = group?.models.find(m => m.id === choice.model)
  return group === undefined || model === undefined ? undefined : { group, model }
}
