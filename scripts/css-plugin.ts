/**
 * Stylesheets for the theme's browser bundle, as DSH's own client build does them (lightningcss inside the bundle):
 * - `x.module.css` becomes its class-name map, and its stylesheet is added to the page once, tagged
 *   `data-vesta-css="<file>"`, when the bundle runs;
 * - `x.css?inline` becomes its text, for code that mounts the sheet itself (and removes it on teardown);
 * - `x?raw` (any file, such as an SVG) becomes its text as is.
 * Both resolve to virtual ids ending in `.mjs`, so neither rolldown's nor Vite's own CSS handling touches them.
 * Works as a rolldown (tsdown) and a Vite (vitest) plugin.
 */
import { readFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { transform } from 'lightningcss'

const ROOT = resolve(import.meta.dirname, '..')
const PREFIX = '\0vesta-css:'
const SUFFIX = '.mjs'

/** The plugin's hooks, in the shape rolldown and Vite share. */
export interface CssPlugin {
  name: string
  enforce: 'pre'
  resolveId(source: string, importer: string | undefined): string | null
  load(id: string): string | null
}

/**
 * Create the plugin.
 * @returns the plugin.
 */
export function cssModules(): CssPlugin {
  return {
    name: 'vesta-css',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.endsWith('?raw')) {
        const file = resolve(importer === undefined ? process.cwd() : dirname(importer), source.slice(0, -'?raw'.length))
        return `${PREFIX}raw:${relative(ROOT, file).split(sep).join('/')}${SUFFIX}`
      }
      const inline = source.endsWith('.css?inline')
      if (!inline && !source.endsWith('.module.css')) return null
      const file = resolve(importer === undefined ? process.cwd() : dirname(importer), inline ? source.slice(0, -'?inline'.length) : source)
      return `${PREFIX}${inline ? 'inline:' : 'module:'}${relative(ROOT, file).split(sep).join('/')}${SUFFIX}`
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null
      const body = id.slice(PREFIX.length, -SUFFIX.length)
      const inline = body.startsWith('inline:')
      const file = body.slice(body.indexOf(':') + 1)
      const source = readFileSync(resolve(ROOT, file))
      if (body.startsWith('raw:')) return `export default ${JSON.stringify(source.toString('utf8'))}`
      if (inline) {
        const { code } = transform({ filename: file, code: source, minify: true })
        return `export default ${JSON.stringify(code.toString())}`
      }
      const { code, exports } = transform({
        filename: file, code: source, minify: true, cssModules: { pattern: 'vt-[local]-[hash]' },
      })
      // Lightning CSS returns its class map in arbitrary order. Stabilize the packaged client bytes.
      const entries = Object.entries(exports ?? {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      const names = Object.fromEntries(entries.map(([local, entry]) =>
        [local, [entry.name, ...entry.composes.map(c => c.name)].join(' ')]))
      // The tag is the file's path inside the package, so two sheets with the same file name never shadow each other.
      const tag = file
      return [
        `const css = ${JSON.stringify(code.toString())};`,
        `if (typeof document !== 'undefined' && document.querySelector('style[data-vesta-css=${JSON.stringify(tag)}]') === null) {`,
        `  const style = document.createElement('style'); style.dataset.vestaCss = ${JSON.stringify(tag)}; style.textContent = css; document.head.appendChild(style);`,
        '}',
        `export default ${JSON.stringify(names)};`,
      ].join('\n')
    },
  }
}
