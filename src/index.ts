/**
 * Vesta, Host half: declares the theme's per-harness settings (one value per harness, applied on all its devices,
 * CUST-8) in the settings namespace named after the theme's row, so the browser half can read and write them.
 * The browser half ships as `lib/client.js` (`exports["./client"]`).
 */
import type { Context } from '@deepseek-ai/cordis'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'
import { AssetStore } from './assets.ts'
import { ASSETS_PATH, FONTS_PATH, ICONS_PATH, assetRoutes, fontRoutes, iconRoutes, type RequestRejection } from './routes.ts'

/** The plugin's name. */
export const name = 'dsh-vesta-theme'

/** Saved per-harness theme settings. */
export interface Config {
  /** Which dark palette Dark mode (and System at night) uses. */
  darkPalette: 'dark' | 'oled'
  /** Offer the component kit gallery at `#vesta-gallery` (for reviewing the kit; off on real harnesses). */
  gallery: boolean
  /** Product name shown in the app and the browser tab. */
  brandName: string
  /** Environment badge beside the name (for example Stage or Production); empty for none. */
  environmentBadge: string
  /** Plain-English rows for tool calls DSH has no view for. */
  toolRows: ToolRowSetting[]
  /** Access modes that ask before they turn on, beyond DSH's full access and automatic review. */
  confirmAccessModes: string[]
  /** Access modes drawn in the danger red rather than the warning amber (they also ask first). */
  dangerAccessModes: string[]
  /** The font pack: IBM Plex, Fira, Geist, or System (the system fonts). `auto`, the default, is no choice yet: the
   * browser then shows System on Apple devices and Geist elsewhere. */
  fontPack: 'auto' | 'plex' | 'fira' | 'geist' | 'system'
  /** The answers' face: the UI's sans (default) or the reading serif. */
  readingFont: 'serif' | 'sans'
  /** The icon pack (Phosphor by default, Solar, Liquid glass, or DSH: DSH's own icons). */
  iconPack: 'phosphor' | 'solar' | 'liquid' | 'dsh'
  /** Liquid glass's tint: its own colours, every colour to the accent (amber), or blues to the accent and purples to gold (sunset). */
  iconTint: 'original' | 'amber' | 'sunset'
  /** The uploaded font in use (asset id), or empty for the pack's font. */
  font: string
  /** The uploaded mark in use (asset id), or empty for the theme's own. */
  mark: string
  /** Hide workspaces: no workspace choice anywhere in the theme; new chats always start in the fixed workspace. */
  hideWorkspaces: boolean
  /** The fixed workspace's folder path; empty for the first one made. Used while `hideWorkspaces` is on. */
  workspace: string
  /** Folders: while `hideWorkspaces` is on, the fixed workspace is the chat list's top level and every other workspace a folder. */
  folders: boolean
  /** Folders: also offer "Add an existing folder…" (DSH's folder picker) beside New folder, for a harness whose files are
   * the user's own, such as the desktop app's local mode. */
  existingFolders: boolean
  /** The native app's Vesta | This Mac switch: This Mac's icon, a laptop or a desktop. */
  localIcon: 'laptop' | 'desktop'
  /** The accent colour: Vesta's amber (default), or blue, which a native app's Local mode uses to set itself apart. */
  accent: 'amber' | 'blue'
  /** The suggestions on the new-chat screen: up to four cards, each filling the composer with its text when tapped.
   * An entry is a short prompt, or a prompt with a one-line description and an icon. An empty list shows the theme's
   * own. */
  starters: StarterSetting[]
}

/** One suggestion: the prompt alone, or the prompt with a one-line description and the name of one of the theme's icons
 * (for example `calendar-blank`, `lightbulb`, `code`; an unknown name draws the default). */
export type StarterSetting = string | { text: string; description?: string; icon?: string }

/** The suggestions a new harness starts with (the same four the browser half falls back to). */
export const DEFAULT_STARTERS: readonly string[] = ['Plan my day', 'Draft a message', 'Summarise a document', 'Brainstorm ideas']

/** One configured tool row. */
export interface ToolRowSetting {
  tool: string
  kind: 'search' | 'page'
  arg?: string
  titles?: { running?: string; done?: string; failed?: string; stopped?: string }
}

/** Settings schema. `volatile` marks values the browser may read and change at run time (only those reach the browser). */
export const Config = z.object({
  darkPalette: z.union(['dark', 'oled']).default('dark').volatile(),
  gallery: z.boolean().default(false).volatile(),
  brandName: z.string().default('Vesta').volatile(),
  environmentBadge: z.string().default('').volatile(),
  toolRows: z.array(z.object({
    tool: z.string().required(),
    kind: z.union(['search', 'page']).required(),
    arg: z.string(),
    titles: z.object({ running: z.string(), done: z.string(), failed: z.string(), stopped: z.string() }),
  })).default([]).volatile(),
  confirmAccessModes: z.array(z.string()).default([]).volatile(),
  dangerAccessModes: z.array(z.string()).default([]).volatile(),
  fontPack: z.union(['auto', 'plex', 'fira', 'geist', 'system']).default('geist').volatile(),
  readingFont: z.union(['serif', 'sans']).default('sans').volatile(),
  iconPack: z.union(['phosphor', 'solar', 'liquid', 'dsh']).default('solar').volatile(),
  iconTint: z.union(['original', 'amber', 'sunset']).default('sunset').volatile(),
  font: z.string().default('').volatile(),
  mark: z.string().default('').volatile(),
  hideWorkspaces: z.boolean().default(true).volatile(),
  workspace: z.string().default('').volatile(),
  folders: z.boolean().default(true).volatile(),
  existingFolders: z.boolean().default(false).volatile(),
  accent: z.union(['amber', 'blue']).default('amber').volatile(),
  localIcon: z.union(['laptop', 'desktop']).default('laptop').volatile(),
  starters: z.array(z.union([
    z.string(),
    z.object({ text: z.string().required(), description: z.string(), icon: z.string() }),
  ])).default([]).volatile(),
})

/** DSH's web server, sign-in check and profile, as far as the routes use them. */
interface RoutesScope extends Context {
  webServer: { register(route: { kind: 'prefix'; path: string; handler: (req: IncomingMessage, res: ServerResponse) => void }): () => void }
  connection: { requestRejection?: RequestRejection }
  profileContext: { dir: string }
}

/** The settings service members the theme uses (DSH's `ctx.settings`). */
interface SettingsScope extends Context {
  settings: { configure(options: { auto: boolean }, fiber: Context['fiber']): () => void }
}

/**
 * Register the customisation routes and the settings namespace once DSH's services are there.
 * @param ctx - host plugin context.
 */
export function apply(ctx: Context): void {
  // The customisation routes (uploaded fonts and marks), kept in the profile folder.
  ctx.inject(['webServer', 'connection', 'profileContext'], (child) => {
    const scope = child as RoutesScope
    const store = new AssetStore(join(scope.profileContext.dir, 'vesta-theme'))
    const rejection = typeof scope.connection.requestRejection === 'function' ? scope.connection.requestRejection.bind(scope.connection) : undefined
    const handle = assetRoutes(store, rejection)
    scope.effect(() => scope.webServer.register({ kind: 'prefix', path: ASSETS_PATH, handler: (req, res) => { void handle(req, res) } }), 'vesta-theme: asset routes')
    // The packaged font packs, beside this file in the bundle (lib/fonts/).
    const fontsDir = join(dirname(fileURLToPath(import.meta.url)), 'fonts')
    const fonts = fontRoutes(async name => new Uint8Array(await readFile(join(fontsDir, name))), rejection)
    scope.effect(() => scope.webServer.register({ kind: 'prefix', path: FONTS_PATH, handler: (req, res) => { void fonts(req, res) } }), 'vesta-theme: font routes')
    // The icon packs fetched only when chosen (lib/icons/).
    const iconsDir = join(dirname(fileURLToPath(import.meta.url)), 'icons')
    const icons = iconRoutes(async name => new Uint8Array(await readFile(join(iconsDir, name))), rejection)
    scope.effect(() => scope.webServer.register({ kind: 'prefix', path: ICONS_PATH, handler: (req, res) => { void icons(req, res) } }), 'vesta-theme: icon routes')
  })
  ctx.inject(['settings'], (child) => {
    const scope = child as SettingsScope
    scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber))
  })
}
