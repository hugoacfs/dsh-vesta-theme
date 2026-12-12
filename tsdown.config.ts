import { defineConfig } from 'tsdown'
import { cssModules } from './scripts/css-plugin.ts'

/**
 * Two bundles, without type checking (`pnpm run typecheck` does that):
 * - the Host plugin (`lib/index.js`): ESM for Node; Cordis stays external (the running harness supplies it), the
 *   settings schema library is bundled;
 * - the browser half (`lib/client.js`): DSH's client bundle format, one CommonJS factory handed to the web app's module
 *   loader, whose `require` supplies React, React DOM and the other modules the web app shares with every plugin bundle.
 *   Everything else (the component kit, Phosphor's paths, clsx, the stylesheets) is inside it.
 */
const PAGE_MODULES = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client',
  '@deepseek-ai/cordis', '@deepseek-ai/dsh-client-store', '@deepseek-ai/dsh-client-ui-primitives',
]

export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    outDir: 'lib',
    format: ['esm'],
    platform: 'node',
    target: 'es2024',
    fixedExtension: false,
    dts: false,
    clean: false,
    // The settings schema library goes inside, so an installed copy needs nothing beside it (its schemas are plain data
    // DSH's settings read, so a copy of its own works); Cordis stays the harness's.
    deps: { alwaysBundle: ['@deepseek-ai/schemastery'] },
  },
  {
    entry: { client: 'src/client/index.ts' },
    outDir: 'lib',
    format: ['cjs'],
    platform: 'browser',
    target: 'es2022',
    fixedExtension: false,
    outExtensions: () => ({ js: '.js' }),
    dts: false,
    clean: false,
    plugins: [cssModules()],
    deps: { neverBundle: PAGE_MODULES, alwaysBundle: ['clsx'] },
    banner: 'window.__ModuleLoader__.load({id:`dsh-vesta-theme`,factory:require=>{var module={exports:{}};var exports=module.exports;',
    footer: 'return module.exports}});',
  },
])
