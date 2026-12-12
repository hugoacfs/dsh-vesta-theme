/** Stylesheets, as `scripts/css-plugin.ts` builds them. */
declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>
  export default classes
}
declare module '*.css?inline' {
  const sheet: string
  export default sheet
}

/**
 * The web app's shared primitives module (handed to every plugin bundle by the module loader). The theme reads only
 * its icon symbol table, to know which product icons this DSH build has (the theme service rejects unknown ids).
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  export const ICON_SYMBOLS: Readonly<Record<string, unknown>> | undefined
  /** DSH's disclosure row: the same row DSH's own tool views use, so the step timeline styles it like any step. */
  export const DisclosureRow: import('react').ComponentType<{
    icon: import('react').ReactNode
    title: string
    open: boolean
    expandable: boolean
    onToggle: () => void
    running?: boolean | undefined
    expandOnRowClick?: boolean | undefined
    collapsedContent?: import('react').ReactNode
    children?: import('react').ReactNode
  }> | undefined
}

/** Any file as text (`scripts/css-plugin.ts`). */
declare module '*?raw' {
  const text: string
  export default text
}
