/**
 * Large titles: a big heading at the top of a scrolling
 * screen that hands over to the compact bar title once scrolled past.
 * `useTitleCollapsed` reports when the large title has left the scroll view.
 */
import clsx from 'clsx'
import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import css from './Title.module.css'

/** Large title props. */
export interface LargeTitleProps {
  children: ReactNode
  /** Small line under the title. */
  subtitle?: ReactNode
  /** Trailing actions beside the title. */
  actions?: ReactNode
  className?: string | undefined
}

/**
 * Render a large title block.
 * @param props - title props.
 * @returns a header element.
 */
export function LargeTitle({ children, subtitle, actions, className }: LargeTitleProps) {
  return (
    <header className={clsx(css.large, className)}>
      <div className={css.row}>
        <h1 className={css.heading}>{children}</h1>
        {actions !== undefined ? <div className={css.actions}>{actions}</div> : null}
      </div>
      {subtitle !== undefined ? <div className={css.subtitle}>{subtitle}</div> : null}
    </header>
  )
}

/**
 * Watch whether a large title has scrolled out of view.
 * @param target - the large title element.
 * @param screen - which screen the title belongs to (a folder, say); a change starts watching afresh.
 * @returns true once less than half of the title is visible.
 */
export function useTitleCollapsed(target: RefObject<HTMLElement | null>, screen?: string): boolean {
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    // A new screen (`screen` changes) starts with its title in view, and its new title element is the one watched.
    setCollapsed(false)
    const node = target.current
    if (node === null || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(([entry]) => { setCollapsed((entry?.intersectionRatio ?? 1) < 0.5) }, { threshold: [0, 0.5, 1] })
    observer.observe(node)
    return () => { observer.disconnect() }
  }, [target, screen])
  return collapsed
}

/** Section heading props. */
export interface SectionTitleProps {
  children: ReactNode
  className?: string | undefined
}

/**
 * Render a section title (title 22, semibold).
 * @param props - section title props.
 * @returns a heading element.
 */
export function SectionTitle({ children, className }: SectionTitleProps) {
  return <h2 className={clsx(css.section, className)}>{children}</h2>
}
