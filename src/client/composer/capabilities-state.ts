/**
 * What the Capabilities control shows, read from the plugin's projection (dsh.ts `CapabilityView`): each group's
 * switch as the user last set it, what differs from a new chat's defaults, and the words for the pill.
 */
import type { CapabilityGroup, CapabilityView } from '../dsh.ts'

/** Switches the user has just set and the Host has not yet answered for, by group id (`true` is on). */
export type Wanted = Readonly<Record<string, boolean>>

/** One group that has a switch. */
export interface CapabilityRow {
  group: CapabilityGroup
  /** As the user last set it: the waiting change counts, and so does a switch still on its way to the Host. */
  on: boolean
  /** Set while Vesta replies: it applies from the next message. */
  waiting: boolean
}

/** A chat's capabilities as the control shows them. */
export interface CapabilityRead {
  /** The groups with a switch, in the catalogue's order. */
  rows: readonly CapabilityRow[]
  /** The groups that are always on. */
  locked: readonly CapabilityGroup[]
  /** The groups switched off, in the catalogue's order. */
  off: readonly CapabilityGroup[]
  /** Whether the switches differ from a new chat's. */
  changed: boolean
}

/**
 * Read a chat's capabilities.
 * @param view - the chat's projection.
 * @param wanted - switches set here that the projection does not show yet.
 * @returns the rows, the locked groups, what is off and whether that differs from the defaults.
 */
export function readCapabilities(view: CapabilityView, wanted: Wanted = {}): CapabilityRead {
  const target = view.pending ?? view.off
  const defaults = view.defaults ?? []
  const rows = view.groups.filter(group => !group.locked).map((group): CapabilityRow => ({
    group,
    on: wanted[group.id] ?? !target.includes(group.id),
    waiting: view.pending !== null && view.off.includes(group.id) !== view.pending.includes(group.id),
  }))
  return {
    rows,
    locked: view.groups.filter(group => group.locked),
    off: rows.filter(row => !row.on).map(row => row.group),
    changed: rows.some(row => row.on === defaults.includes(row.group.id)),
  }
}

/**
 * Drop the switches the projection has caught up with.
 * @param wanted - switches set here.
 * @param view - the chat's projection now.
 * @returns the switches still on their way; the same object when none arrived.
 */
export function settle(wanted: Wanted, view: CapabilityView): Wanted {
  const target = view.pending ?? view.off
  const left = Object.entries(wanted).filter(([id, on]) => on === target.includes(id))
  return left.length === Object.keys(wanted).length ? wanted : Object.fromEntries(left)
}

/** What the pill says: nothing of its own while the chat has its defaults, else what is off. */
export type PillWords =
  | { kind: 'default' }
  | { kind: 'all-on' }
  /** One group is off: its name where there is room, the count where there is not. */
  | { kind: 'one'; name: string }
  | { kind: 'count'; count: number }

/**
 * The pill's words for a chat.
 * @param read - the chat's capabilities.
 * @returns what the pill says.
 */
export function pillWords(read: CapabilityRead): PillWords {
  if (!read.changed) return { kind: 'default' }
  const [only] = read.off
  if (only === undefined) return { kind: 'all-on' }
  return read.off.length === 1 ? { kind: 'one', name: only.label } : { kind: 'count', count: read.off.length }
}

/** The most group names the summary spells out; past it, the count alone speaks and the list shows which. */
export const NAMED_OFF = 3
