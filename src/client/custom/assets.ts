/**
 * The browser side of the theme's stored fonts and marks: their list (an observable), uploading and removing through
 * the theme's routes, and their addresses. Addresses are relative to the page, so a harness served under a path
 * (`/harness/`) reaches them too.
 */
import type { Observable } from '../dsh.ts'

/** One stored asset, as the routes list it. */
export interface AssetEntry {
  id: string
  kind: 'font' | 'mark'
  name: string
  type: string
  size: number
  created: string
}

/** The list's state. */
export interface AssetsState {
  entries: readonly AssetEntry[]
  loading: boolean
  /** The last failure's message, or null. */
  error: string | null
}

/**
 * An asset's address.
 * @param id - its id.
 * @returns the address, relative to the page.
 */
export function assetUrl(id: string): string {
  return new URL(`vesta-theme/assets/${encodeURIComponent(id)}`, document.baseURI).href
}

/** The stored assets, with the operations on them. */
export interface AssetsClient {
  readonly state: Observable<AssetsState>
  refresh(): Promise<void>
  upload(kind: 'font' | 'mark', file: File): Promise<AssetEntry | undefined>
  remove(id: string): Promise<void>
}

/**
 * Create the client.
 * @param fetcher - the fetch function (injectable for tests).
 * @returns the client.
 */
export function createAssetsClient(fetcher: typeof fetch = (...args) => fetch(...args)): AssetsClient {
  let state: AssetsState = { entries: [], loading: false, error: null }
  const listeners = new Set<() => void>()
  const set = (next: Partial<AssetsState>): void => {
    state = { ...state, ...next }
    for (const listener of [...listeners]) listener()
  }
  const errorOf = async (response: Response): Promise<string> => {
    try {
      const body = await response.json() as { error?: string }
      return body.error ?? `The harness answered ${String(response.status)}.`
    } catch {
      return `The harness answered ${String(response.status)}.`
    }
  }
  const base = (): string => new URL('vesta-theme/assets', document.baseURI).href
  const client: AssetsClient = {
    state: { getSnapshot: () => state, subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } } },
    async refresh() {
      set({ loading: true })
      try {
        const response = await fetcher(base(), { credentials: 'same-origin' })
        if (!response.ok) { set({ loading: false, error: await errorOf(response) }); return }
        set({ loading: false, error: null, entries: await response.json() as AssetEntry[] })
      } catch (error) {
        set({ loading: false, error: error instanceof Error ? error.message : String(error) })
      }
    },
    async upload(kind, file) {
      set({ loading: true, error: null })
      const url = `${base()}?kind=${kind}&name=${encodeURIComponent(file.name)}`
      try {
        const response = await fetcher(url, { method: 'POST', body: file, credentials: 'same-origin', headers: { 'x-vesta-theme': '1', 'content-type': file.type || 'application/octet-stream' } })
        if (!response.ok) { set({ loading: false, error: await errorOf(response) }); return undefined }
        const entry = await response.json() as AssetEntry
        set({ loading: false, entries: [entry, ...state.entries] })
        return entry
      } catch (error) {
        set({ loading: false, error: error instanceof Error ? error.message : String(error) })
        return undefined
      }
    },
    async remove(id) {
      const response = await fetcher(`${base()}/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'same-origin', headers: { 'x-vesta-theme': '1' } })
      if (!response.ok && response.status !== 404) { set({ error: await errorOf(response) }); return }
      set({ entries: state.entries.filter(entry => entry.id !== id) })
    },
  }
  return client
}
