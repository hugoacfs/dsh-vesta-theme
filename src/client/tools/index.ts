/**
 * The tool rows part: registers the theme's row for each tool named in the `toolRows` setting, in DSH's tool view slot
 * (keyed by tool name). Re-registers when the setting changes.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigForm, Dispose } from '../dsh.ts'
import { ToolRow, type ToolRowInjected } from './ToolRow.tsx'
import { parseToolRows } from './rows.ts'

/**
 * Install the tool rows.
 * @param ctx - the theme's context.
 * @param settings - the theme's settings row.
 */
export function applyToolRows(ctx: Context, settings: ConfigForm<{ toolRows: unknown }>): void {
  ctx.slots.inject('tool.call.toolview', () => {
    let registered: Dispose[] = []
    let signature = ''
    const sync = (): void => {
      const rows = parseToolRows(settings.getSnapshot().value?.toolRows)
      const next = JSON.stringify(rows)
      if (next === signature) return
      signature = next
      for (const dispose of registered) dispose()
      registered = rows.map(config => ctx.slots.register({
        name: 'tool.call.toolview',
        key: config.tool,
        // Below a view DSH or another plugin registers for the same tool (priority 0): this one stands in for it.
        priority: -1,
        inject: (): ToolRowInjected => ({ config }),
      }, ToolRow))
    }
    sync()
    const off = settings.subscribe(sync)
    return () => { off(); for (const dispose of registered) dispose() }
  })
}
