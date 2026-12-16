/**
 * The theme's uploaded fonts and marks (CUST-1 to CUST-5), kept by the harness in `<profile>/vesta-theme/`: each file
 * under its id, and `index.json` listing them. Only real font files (WOFF2, WOFF, TrueType, OpenType) and images (PNG,
 * or SVG without scripts, event handlers, embedded documents or outside links) are accepted, within size limits; the
 * bytes are checked, not the name or the declared type.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** What an asset is for. */
export type AssetKind = 'font' | 'mark'

/** One stored asset. */
export interface AssetEntry {
  id: string
  kind: AssetKind
  /** The name it was uploaded with (display only). */
  name: string
  /** The content type it is served with. */
  type: string
  size: number
  /** ISO-8601 time of upload. */
  created: string
}

/** Largest accepted file per kind, in bytes. */
export const MAX_BYTES: Record<AssetKind, number> = { font: 3 * 1024 * 1024, mark: 512 * 1024 }

/** Why an upload was refused. */
export class AssetRejected extends Error {
  override readonly name = 'AssetRejected'
}

/**
 * Identify a font by its first bytes.
 * @param bytes - the file.
 * @returns its content type, or undefined when it is not a font this theme accepts.
 */
export function fontType(bytes: Uint8Array): string | undefined {
  const head = String.fromCharCode(...bytes.subarray(0, 4))
  if (head === 'wOF2') return 'font/woff2'
  if (head === 'wOFF') return 'font/woff'
  if (head === 'OTTO') return 'font/otf'
  if (head === 'true' || (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0)) return 'font/ttf'
  return undefined
}

/** Markup an SVG mark must not contain: anything that runs, embeds, or reaches outside the file. */
const SVG_FORBIDDEN = [
  /<script\b/i, /<foreignObject\b/i, /<iframe\b/i, /<embed\b/i, /<object\b/i, /<!ENTITY/i, /<\?xml-stylesheet/i,
  /\son[a-z]+\s*=/i, /javascript:/i, /data:text\/html/i,
]

/**
 * Check an image mark.
 * @param bytes - the file.
 * @returns its content type.
 * @throws {AssetRejected} when it is not a PNG or a clean SVG.
 */
export function markType(bytes: Uint8Array): string {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  if (!/<svg[\s>]/i.test(text)) throw new AssetRejected('Marks must be PNG or SVG images.')
  if (SVG_FORBIDDEN.some(pattern => pattern.test(text))) throw new AssetRejected('This SVG contains scripts, embedded content or event handlers, which marks may not have.')
  // Links may only point inside the file (#id); anything else would reach outside it.
  for (const match of text.matchAll(/\b(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)) {
    if (!match[1]?.startsWith('#')) throw new AssetRejected('This SVG links outside itself, which marks may not do.')
  }
  return 'image/svg+xml'
}

/**
 * Check an upload and give its content type.
 * @param kind - font or mark.
 * @param bytes - the file.
 * @returns the content type to serve it with.
 * @throws {AssetRejected} when the file is too big or not of an accepted kind.
 */
export function checkAsset(kind: AssetKind, bytes: Uint8Array): string {
  if (bytes.length === 0) throw new AssetRejected('The file is empty.')
  if (bytes.length > MAX_BYTES[kind]) throw new AssetRejected(`The file is larger than ${String(MAX_BYTES[kind] / 1024)} kB.`)
  if (kind === 'mark') return markType(bytes)
  const type = fontType(bytes)
  if (type === undefined) throw new AssetRejected('Fonts must be WOFF2, WOFF, TrueType or OpenType files.')
  return type
}

/** The stored assets of one harness profile. */
export class AssetStore {
  private index: AssetEntry[] | undefined

  /**
   * @param dir - the folder that holds them (`<profile>/vesta-theme`).
   */
  constructor(private readonly dir: string) {}

  private async load(): Promise<AssetEntry[]> {
    if (this.index !== undefined) return this.index
    try {
      const parsed: unknown = JSON.parse(await readFile(join(this.dir, 'index.json'), 'utf8'))
      this.index = Array.isArray(parsed) ? parsed.filter(isEntry) : []
    } catch {
      // No index yet (first upload) or an unreadable one: start empty; files without an entry are never served.
      this.index = []
    }
    return this.index
  }

  private async save(entries: AssetEntry[]): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    const temporary = join(this.dir, `index.json.${randomUUID()}.tmp`)
    await writeFile(temporary, JSON.stringify(entries, null, 2), { mode: 0o600 })
    await rename(temporary, join(this.dir, 'index.json'))
    this.index = entries
  }

  /** @returns every stored asset, newest first. */
  async list(): Promise<AssetEntry[]> {
    return [...await this.load()].sort((a, b) => b.created.localeCompare(a.created))
  }

  /**
   * Store an upload after checking it.
   * @param kind - font or mark.
   * @param name - the uploaded file's name (display only).
   * @param bytes - the file.
   * @returns the new entry.
   * @throws {AssetRejected} when the file is refused.
   */
  async add(kind: AssetKind, name: string, bytes: Uint8Array): Promise<AssetEntry> {
    const type = checkAsset(kind, bytes)
    const entry: AssetEntry = {
      id: randomUUID(), kind, name: name.replace(/[^\w .()-]/g, '').slice(0, 80) || kind, type, size: bytes.length, created: new Date().toISOString(),
    }
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    await writeFile(join(this.dir, entry.id), bytes, { mode: 0o600 })
    await this.save([...await this.load(), entry])
    return entry
  }

  /**
   * Read one asset.
   * @param id - its id.
   * @returns the entry and its bytes, or undefined when there is none.
   */
  async read(id: string): Promise<{ entry: AssetEntry; bytes: Buffer } | undefined> {
    const entry = (await this.load()).find(item => item.id === id)
    if (entry === undefined) return undefined
    return { entry, bytes: await readFile(join(this.dir, entry.id)) }
  }

  /**
   * Remove one asset.
   * @param id - its id.
   * @returns whether it existed.
   */
  async remove(id: string): Promise<boolean> {
    const entries = await this.load()
    if (!entries.some(item => item.id === id)) return false
    await this.save(entries.filter(item => item.id !== id))
    await rm(join(this.dir, id), { force: true })
    return true
  }
}

function isEntry(value: unknown): value is AssetEntry {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.id === 'string' && /^[0-9a-f-]{36}$/.test(v.id) && (v.kind === 'font' || v.kind === 'mark')
    && typeof v.name === 'string' && typeof v.type === 'string' && typeof v.size === 'number' && typeof v.created === 'string'
}
