import { createElement } from 'react'
/** Test stand-in for the web app's shared primitives module: an icon table with every id the theme might map. */
export const ICON_SYMBOLS: Readonly<Record<string, unknown>> = new Proxy({}, { has: () => true, getOwnPropertyDescriptor: () => ({ value: {}, enumerable: true, configurable: true }) })

/** Test stand-in for DSH's disclosure row: the same structure (a row with the leading icon, title and summary; the body when open). */
export function DisclosureRow(props: { icon: unknown; title: string; open: boolean; expandable: boolean; onToggle: () => void; collapsedContent?: unknown; children?: unknown }) {
  return createElement('div', null,
    createElement('div', { 'data-disclosure-row': '', role: props.expandable ? 'button' : undefined, onClick: props.expandable ? props.onToggle : undefined },
      createElement('span', null, props.icon as never), createElement('span', null, props.title), props.open ? null : props.collapsedContent as never),
    props.open ? props.children as never : null)
}
