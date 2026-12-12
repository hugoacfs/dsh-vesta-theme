/**
 * A configured tool row: plain-English title, the search text or page as its summary, the result text when opened,
 * and a link to a page that was read. Built on DSH's own disclosure row and keeping DSH's row attributes (`data-tool`,
 * `data-state`), so the step timeline draws its dot and rail as for any other step.
 */
import { memo, type MouseEvent } from 'react'
import { DisclosureRow } from '@deepseek-ai/dsh-client-ui-primitives'
import type { ToolViewProps } from '../dsh.ts'
import { Icon } from '../kit/index.ts'
import { DEFAULT_TITLES, pageLabel, resultPreview, safeUrl, settledState, summaryOf, titleStage, type RowState, type ToolRowConfig } from './rows.ts'
import css from './ToolRow.module.css'

/** What the row's registration injects: its tool's configuration. */
export interface ToolRowInjected {
  config: ToolRowConfig
}

/** Keep a link click from toggling the row; the browser still follows the link. */
function stopLinkClick(event: MouseEvent<HTMLAnchorElement>): void {
  event.stopPropagation()
}

/**
 * Render one configured tool call.
 * @param props - DSH's tool view props and the tool's configuration.
 * @returns the row.
 */
export const ToolRow = memo(function ToolRow(props: ToolViewProps & ToolRowInjected) {
  const { toolName, config, useDisclosure } = props
  const { expanded, toggle } = useDisclosure()
  const state: RowState = props.phase === 'result' ? settledState(props.block) : props.phase === 'start' ? 'running' : 'preparing'
  const raw = summaryOf(config, key => props.block.args.value(key) ?? props.block.args.text(key))
  const site = config.kind === 'page' ? (safeUrl(raw)?.hostname.replace(/^www\./, '') ?? (raw === '' ? 'a page' : pageLabel(raw))) : ''
  const stage = titleStage(state)
  const title = (config.titles?.[stage] ?? DEFAULT_TITLES[config.kind][stage]).replaceAll('{site}', site)
  const summary = config.kind === 'page' ? pageLabel(raw) : raw
  const output = props.phase === 'result' ? resultPreview(props.block) : ''
  const expandable = output !== ''
  const href = config.kind === 'page' && state === 'ok' ? safeUrl(raw)?.href : undefined
  if (DisclosureRow === undefined) return null
  return (
    <div className={css.root} data-tool={toolName} data-state={state} data-vesta-tool-row={config.kind}>
      <DisclosureRow
        icon={<Icon name={config.kind === 'page' ? 'file-text' : 'globe'} />}
        title={title}
        open={expanded && expandable}
        expandable={expandable}
        onToggle={toggle}
        running={state === 'running' || state === 'preparing'}
        expandOnRowClick
        collapsedContent={summary === '' ? null : (
          <>
            <span className={css.sep} aria-hidden />
            {href === undefined
              ? <span className={css.summary}>{summary}</span>
              : <a className={css.link} href={href} target="_blank" rel="noopener noreferrer" onClick={stopLinkClick}>{summary}</a>}
          </>
        )}
      >
        <div className={css.body}>
          {summary === '' ? null : <div className={css.detail}>{summary}</div>}
          <pre className={css.output}>{output}</pre>
        </div>
      </DisclosureRow>
    </div>
  )
})
