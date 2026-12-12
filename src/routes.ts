/**
 * The theme's own HTTP routes, on the harness's web server, for the browser half's customisation (CUST):
 * - `GET  /vesta-theme/assets`          the stored fonts and marks (JSON);
 * - `GET  /vesta-theme/assets/<id>`     one asset's bytes;
 * - `POST /vesta-theme/assets?kind=font|mark&name=…` an upload (the file as the body);
 * - `DELETE /vesta-theme/assets/<id>`   remove one;
 * - `GET  /vesta-theme/fonts/<file>`     one of the packaged font packs' WOFF2 files (read-only, from the bundle's
 *   `lib/fonts/`; the names carry a content hash, so they are cached for good).
 * Every request must come from a browser the harness has signed in (DSH's `connection.requestRejection`; without that
 * check every request is refused). Changes also need the `x-vesta-theme` header, which another site's page cannot send
 * without the harness agreeing to it first.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { AssetRejected, MAX_BYTES, type AssetKind, type AssetStore } from './assets.ts'

/** The routes' path prefix. */
export const ASSETS_PATH = '/vesta-theme/assets'
/** The packaged fonts' path prefix. */
export const FONTS_PATH = '/vesta-theme/fonts'

/** Where the packaged icon packs are served. */
export const ICONS_PATH = '/vesta-theme/icons'

/** DSH's sign-in check: a status to refuse with, or undefined for a signed-in browser. */
export type RequestRejection = (request: IncomingMessage) => 401 | 403 | undefined

const send = (res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}): void => {
  const json = body === undefined ? undefined : JSON.stringify(body)
  res.writeHead(status, { 'cache-control': 'no-store', ...(json === undefined ? {} : { 'content-type': 'application/json' }), ...headers })
  res.end(json)
}

/**
 * Read a request body up to a limit.
 * @param req - the request.
 * @param limit - largest accepted size in bytes.
 * @returns the bytes, or undefined when the body is larger than the limit.
 */
async function readBody(req: IncomingMessage, limit: number): Promise<Uint8Array | undefined> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = chunk as Buffer
    size += buffer.length
    if (size > limit) return undefined
    chunks.push(buffer)
  }
  return new Uint8Array(Buffer.concat(chunks))
}

/**
 * Create the routes' handler.
 * @param store - the profile's asset store.
 * @param rejection - DSH's sign-in check, when the harness has one (refuse everything otherwise).
 * @returns the handler for the prefix route.
 */
export function assetRoutes(store: AssetStore, rejection: RequestRejection | undefined) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const refused = rejection === undefined ? 403 : rejection(req)
    if (refused !== undefined) { send(res, refused); return }
    const url = new URL(req.url ?? '/', 'http://localhost')
    const rest = url.pathname.slice(ASSETS_PATH.length).replace(/^\/+/, '')
    const changes = req.method === 'POST' || req.method === 'DELETE'
    if (changes && req.headers['x-vesta-theme'] !== '1') { send(res, 403); return }
    try {
      if (req.method === 'GET' && rest === '') { send(res, 200, await store.list()); return }
      if (req.method === 'GET') {
        const found = await store.read(rest)
        if (found === undefined) { send(res, 404); return }
        res.writeHead(200, {
          'content-type': found.entry.type,
          'content-length': String(found.bytes.length),
          'cache-control': 'private, max-age=31536000, immutable',
          'x-content-type-options': 'nosniff',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
        })
        res.end(found.bytes)
        return
      }
      if (req.method === 'POST' && rest === '') {
        const kind = url.searchParams.get('kind')
        if (kind !== 'font' && kind !== 'mark') { send(res, 400, { error: 'kind must be font or mark' }); return }
        const bytes = await readBody(req, MAX_BYTES[kind as AssetKind])
        if (bytes === undefined) { send(res, 413, { error: `The file is larger than ${String(MAX_BYTES[kind as AssetKind] / 1024)} kB.` }); return }
        send(res, 201, await store.add(kind, url.searchParams.get('name') ?? kind, bytes))
        return
      }
      if (req.method === 'DELETE' && rest !== '') { send(res, (await store.remove(rest)) ? 204 : 404); return }
      send(res, 405, undefined, { allow: 'GET, POST, DELETE' })
    } catch (error) {
      if (error instanceof AssetRejected) { send(res, 415, { error: error.message }); return }
      send(res, 500, { error: 'The theme could not handle this request.' })
    }
  }
}

/** A packaged font file's name: lower-case words, a 10-character hash, `.woff2`; nothing else is served. */
const FONT_FILE = /^[a-z0-9-]+-[0-9a-f]{10}\.woff2$/

/** A packaged icon pack's name: lower-case words, a 10-character hash, `.json`; nothing else is served. */
const ICON_FILE = /^[a-z0-9-]+-[0-9a-f]{10}\.json$/

/**
 * Create a handler for one folder of packaged, content-hashed files.
 * @param prefix - the route's path.
 * @param pattern - the file names served.
 * @param type - their content type.
 * @param read - reads a packaged file by name (undefined when there is none).
 * @param rejection - DSH's sign-in check, when the harness has one (refuse everything otherwise).
 * @returns the handler for the prefix route.
 */
function packagedRoutes(prefix: string, pattern: RegExp, type: string, read: (name: string) => Promise<Uint8Array | undefined>, rejection: RequestRejection | undefined) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const refused = rejection === undefined ? 403 : rejection(req)
    if (refused !== undefined) { send(res, refused); return }
    if (req.method !== 'GET') { send(res, 405, undefined, { allow: 'GET' }); return }
    const name = new URL(req.url ?? '/', 'http://localhost').pathname.slice(prefix.length).replace(/^\/+/, '')
    if (!pattern.test(name)) { send(res, 404); return }
    const bytes = await read(name).catch(() => undefined)
    if (bytes === undefined) { send(res, 404); return }
    res.writeHead(200, {
      'content-type': type,
      'content-length': String(bytes.length),
      'cache-control': 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    })
    res.end(bytes)
  }
}

/**
 * Create the packaged fonts' handler.
 * @param read - reads a packaged file by name (undefined when there is none).
 * @param rejection - DSH's sign-in check, when the harness has one (refuse everything otherwise).
 * @returns the handler for the prefix route.
 */
export function fontRoutes(read: (name: string) => Promise<Uint8Array | undefined>, rejection: RequestRejection | undefined) {
  return packagedRoutes(FONTS_PATH, FONT_FILE, 'font/woff2', read, rejection)
}

/**
 * Create the packaged icon packs' handler (the packs fetched only when chosen, such as Liquid glass).
 * @param read - reads a packaged file by name (undefined when there is none).
 * @param rejection - DSH's sign-in check, when the harness has one (refuse everything otherwise).
 * @returns the handler for the prefix route.
 */
export function iconRoutes(read: (name: string) => Promise<Uint8Array | undefined>, rejection: RequestRejection | undefined) {
  return packagedRoutes(ICONS_PATH, ICON_FILE, 'application/json', read, rejection)
}
