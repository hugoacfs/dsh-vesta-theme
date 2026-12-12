import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { cssModules } from './scripts/css-plugin.ts'

export default defineConfig({
  plugins: [cssModules()],
  resolve: {
    alias: { '@deepseek-ai/dsh-client-ui-primitives': fileURLToPath(new URL('./tests/stubs/primitives.ts', import.meta.url)) },
  },
  test: { include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'] },
})
