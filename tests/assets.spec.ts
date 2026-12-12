/** Uploaded fonts and marks: only real, clean files are kept, and only a signed-in browser reaches them. */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import { AssetRejected, AssetStore, checkAsset, MAX_BYTES } from '../src/assets.ts'
import { assetRoutes, fontRoutes, iconRoutes } from '../src/routes.ts'

const bytes = (text: string) => new TextEncoder().encode(text)
const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 1, 0, 0])
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const SVG = bytes('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>')

let dir = ''
afterEach(async () => { if (dir) await rm(dir, { recursive: true, force: true }) })

describe('checks', () => {
  it('accepts fonts by their bytes', () => {
    expect(checkAsset('font', WOFF2)).toBe('font/woff2')
    expect(checkAsset('font', new Uint8Array([0, 1, 0, 0, 9]))).toBe('font/ttf')
    expect(() => checkAsset('font', PNG)).toThrow(AssetRejected)
  })

  it('accepts PNG and clean SVG marks', () => {
    expect(checkAsset('mark', PNG)).toBe('image/png')
    expect(checkAsset('mark', SVG)).toBe('image/svg+xml')
  })

  it('refuses SVG that runs, embeds or links out', () => {
    for (const bad of [
      '<svg><script>alert(1)</script></svg>',
      '<svg onload="x()"></svg>',
      '<svg><foreignObject></foreignObject></svg>',
      '<svg><a href="https://example.com"><circle/></a></svg>',
      '<svg><use xlink:href="other.svg#a"/></svg>',
    ]) expect(() => checkAsset('mark', bytes(bad)), bad).toThrow(AssetRejected)
    expect(checkAsset('mark', bytes('<svg><defs><g id="a"/></defs><use href="#a"/></svg>'))).toBe('image/svg+xml')
  })

  it('refuses empty and oversized files', () => {
    expect(() => checkAsset('font', new Uint8Array())).toThrow(AssetRejected)
    expect(() => checkAsset('mark', new Uint8Array(MAX_BYTES.mark + 1).fill(0x89))).toThrow(/larger/)
  })
})

describe('store', () => {
  it('keeps, lists, serves and removes uploads', async () => {
    dir = await mkdtemp(join(tmpdir(), 'vesta-assets-'))
    const store = new AssetStore(join(dir, 'vesta-theme'))
    const entry = await store.add('mark', 'my mark<script>.svg', SVG)
    expect(entry).toMatchObject({ kind: 'mark', type: 'image/svg+xml', name: 'my markscript.svg' })
    expect((await new AssetStore(join(dir, 'vesta-theme')).list()).map(e => e.id)).toEqual([entry.id])
    expect((await store.read(entry.id))?.bytes.length).toBe(SVG.length)
    expect(await store.remove(entry.id)).toBe(true)
    expect(await store.read(entry.id)).toBeUndefined()
  })
})

/** A fake request and response for the route handler. */
function call(handler: ReturnType<typeof assetRoutes>, method: string, url: string, headers: Record<string, string> = {}, body?: Uint8Array) {
  const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(body)]), { method, url, headers }) as unknown as IncomingMessage
  const out: { status?: number | undefined; body?: string | undefined; headers: Record<string, string> } = { headers: {} }
  const res = {
    writeHead(status: number, headers: Record<string, string> = {}) { out.status = status; out.headers = headers; return this },
    end(data?: string | Buffer) { out.body = data === undefined ? undefined : String(data) },
  } as unknown as ServerResponse
  return handler(req, res).then(() => out)
}

describe('routes', () => {
  it('refuse everything without the harness\'s sign-in check, and a browser it refuses', async () => {
    dir = await mkdtemp(join(tmpdir(), 'vesta-assets-'))
    const store = new AssetStore(dir)
    expect((await call(assetRoutes(store, undefined), 'GET', '/vesta-theme/assets')).status).toBe(403)
    expect((await call(assetRoutes(store, () => 401), 'GET', '/vesta-theme/assets')).status).toBe(401)
  })

  it('need the theme\'s header for changes', async () => {
    dir = await mkdtemp(join(tmpdir(), 'vesta-assets-'))
    const handler = assetRoutes(new AssetStore(dir), () => undefined)
    expect((await call(handler, 'POST', '/vesta-theme/assets?kind=mark&name=a.svg', {}, SVG)).status).toBe(403)
    const created = await call(handler, 'POST', '/vesta-theme/assets?kind=mark&name=a.svg', { 'x-vesta-theme': '1' }, SVG)
    expect(created.status).toBe(201)
    const listed = await call(handler, 'GET', '/vesta-theme/assets')
    expect(JSON.parse(listed.body ?? '[]')).toHaveLength(1)
  })

  it('explain a refused file', async () => {
    dir = await mkdtemp(join(tmpdir(), 'vesta-assets-'))
    const handler = assetRoutes(new AssetStore(dir), () => undefined)
    const refused = await call(handler, 'POST', '/vesta-theme/assets?kind=font&name=x', { 'x-vesta-theme': '1' }, PNG)
    expect(refused.status).toBe(415)
    expect(refused.body).toContain('WOFF2')
  })
})

describe('packaged font route', () => {
  const read = async (name: string) => name === 'geist-latin-wght-normal-0123456789.woff2' ? new Uint8Array([1, 2, 3]) : undefined
  it('refuses without sign-in, serves only hashed WOFF2 names it has, and only reads', async () => {
    expect((await call(fontRoutes(read, undefined), 'GET', '/vesta-theme/fonts/geist-latin-wght-normal-0123456789.woff2')).status).toBe(403)
    const handler = fontRoutes(read, () => undefined)
    expect((await call(handler, 'GET', '/vesta-theme/fonts/geist-latin-wght-normal-0123456789.woff2')).status).toBe(200)
    expect((await call(handler, 'GET', '/vesta-theme/fonts/other-latin-0123456789.woff2')).status).toBe(404)
    expect((await call(handler, 'GET', '/vesta-theme/fonts/../index.js')).status).toBe(404)
    expect((await call(handler, 'GET', '/vesta-theme/fonts/LICENSE-geist.txt')).status).toBe(404)
    expect((await call(handler, 'POST', '/vesta-theme/fonts/geist-latin-wght-normal-0123456789.woff2')).status).toBe(405)
  })
})

describe('packaged icon route', () => {
  const read = async (name: string) => name === 'liquid-0123456789.json' ? new TextEncoder().encode('{}') : undefined
  it('refuses without sign-in, serves only hashed JSON names it has, as JSON, and only reads', async () => {
    expect((await call(iconRoutes(read, undefined), 'GET', '/vesta-theme/icons/liquid-0123456789.json')).status).toBe(403)
    const handler = iconRoutes(read, () => undefined)
    const served = await call(handler, 'GET', '/vesta-theme/icons/liquid-0123456789.json')
    expect(served.status).toBe(200)
    expect(served.headers['content-type']).toBe('application/json')
    expect((await call(handler, 'GET', '/vesta-theme/icons/LICENSE-withicons.txt')).status).toBe(404)
    expect((await call(handler, 'GET', '/vesta-theme/icons/../index.js')).status).toBe(404)
    expect((await call(handler, 'POST', '/vesta-theme/icons/liquid-0123456789.json')).status).toBe(405)
  })
})
