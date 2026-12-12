/**
 * The new-chat screen: around DSH's blank home
 * (`conversation.hero.frame`, a wrapper slot), the date and a greeting for the time of day, or, for a new chat in a
 * folder, the folder; under it cards for what is in motion and recent there (see home.ts). The greeting has no logo. DSH's composer stays at the bottom, where it sits once the chat starts. The theme's mark still
 * stands in for DSH's in DSH's headline (`conversation.hero.brand.mark`), which the stylesheet hides.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import type { Observable, SelectorHook, Translate } from '../dsh.ts'
import type { BrandData } from '../chats/ChatList.tsx'
import { Icon, type IconName } from '../kit/index.ts'
import { homeCards, homeDate, homeTime, type HomeCard } from './home.ts'
import { trackHeroLayout } from './layout.ts'
import type { HomeData } from './source.ts'
import type { VestaHeroKey } from './locales.ts'
import css from './Hero.module.css'

/** What the hero registrations inject. */
export interface HeroInjected {
  hooks: { brand: Observable<BrandData>; home: Observable<HomeData | null> }
  /** Open a chat. */
  open: (chatId: string) => void
  /** Open the scheduled tasks (DSH's Automation tasks panel). */
  openTasks: () => void
  /** Follow these chats' background jobs while the screen shows; returns the unfollow. */
  watchJobs: (chatIds: readonly string[]) => () => void
}

/**
 * The greeting for an hour of the day.
 * @param hour - local hour, 0 to 23.
 * @returns the greeting's copy key.
 */
export function greetingKey(hour: number): VestaHeroKey {
  if (hour < 5) return 'greeting.night'
  if (hour < 12) return 'greeting.morning'
  if (hour < 18) return 'greeting.afternoon'
  return 'greeting.evening'
}

const KIND_ICON: Record<HomeCard['kind'], IconName> = {
  running: 'chat-circle',
  job: 'terminal-window',
  task: 'clock',
  recent: 'arrow-counter-clockwise',
}

/**
 * How a task repeats, in words.
 * @param repeat - DSH's timing kind.
 * @param t - the hero's copy.
 * @returns the line under the task's title.
 */
function repeatLine(repeat: string, t: Translate<VestaHeroKey>): string {
  if (repeat === 'daily') return t('task.daily')
  if (repeat === 'weekly') return t('task.weekly')
  if (repeat === 'at' || repeat === 'after') return t('task.once')
  return t('task.repeats')
}

/**
 * One card.
 * @param props - the card, the time now, its action and the copy.
 * @returns a button.
 */
function Card({ card, now, onOpen, t }: { card: HomeCard; now: number; onOpen: () => void; t: Translate<VestaHeroKey> }) {
  const sub = card.kind === 'running' ? (card.folder ?? t('running.sub'))
    : card.kind === 'job' ? t('job.in', { chat: card.chatTitle })
      : card.kind === 'task' ? repeatLine(card.repeat, t)
        : (card.folder ?? '')
  const when = card.kind === 'task' || card.kind === 'recent' ? homeTime(card.at, now) : ''
  return (
    <button type="button" className={css.card} data-kind={card.kind} onClick={onOpen}>
      <span className={css.cardHead}>
        <span className={css.tile} aria-hidden="true"><Icon name={KIND_ICON[card.kind]} /></span>
        <span className={css.kind}>{t(`kind.${card.kind}`)}</span>
        {card.kind === 'running' ? <span className={css.live} aria-hidden="true" /> : null}
        {when !== '' ? <span className={css.when}>{when}</span> : null}
      </span>
      <span className={css.cardTitle}>{card.title}</span>
      {sub !== '' ? <span className={css.cardSub}>{sub}</span> : null}
    </button>
  )
}

/**
 * The screen's frame around DSH's blank home.
 * @param props - DSH's wrapper props, the injected hooks and actions, and the copy.
 * @returns the screen.
 */
export function HeroFrame({ hero, children, useHome, open, openTasks, watchJobs, t }: { hero: boolean; children?: ReactNode; useHome: SelectorHook<HomeData | null>; open: HeroInjected['open']; openTasks: HeroInjected['openTasks']; watchJobs: HeroInjected['watchJobs']; t: Translate<VestaHeroKey> }) {
  const data = useHome(home => home)
  const watched = data?.jobsOn === true ? data.watch.join(',') : ''
  useEffect(() => {
    if (!hero || watched === '') return undefined
    return watchJobs(watched.split(','))
  }, [hero, watched, watchJobs])
  const now = Date.now()
  const cards = useMemo(() => data === null ? [] : homeCards({ chats: data.chats, jobs: data.jobs, tasks: data.tasks, now: Date.now(), untitled: t('untitled') }), [data, t])
  const rootRef = useRef<HTMLDivElement>(null)
  const greetingRef = useRef<HTMLDivElement>(null)
  const cardsRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = rootRef.current
    const greeting = greetingRef.current
    if (root !== null && greeting !== null) return trackHeroLayout(root, greeting, cardsRef.current)
  }, [hero, cards])
  if (!hero) return <>{children}</>
  const scope = data?.scope ?? { kind: 'top' as const }
  return (
    <div ref={rootRef} className={css.hero} data-vesta-hero="">
      <div ref={greetingRef} className={css.greeting}>
        <p className={css.date}>{homeDate(new Date(now))}</p>
        {scope.kind === 'folder'
          ? (
            <>
              <h1 className={css.title}><span className={css.folderTile} aria-hidden="true"><Icon name="folder" /></span>{scope.title}</h1>
              <span className={css.pill}>{scope.count === 1 ? t('folder.chat') : t('folder.chats', { count: scope.count })}</span>
            </>
          )
          : <h1 className={css.title}>{t(greetingKey(new Date(now).getHours()))}</h1>}
        {cards.length > 0
          ? (
            <nav ref={cardsRef} className={css.cards} aria-label={t('cards')}>
              {cards.map(card => (
                <Card key={card.key} card={card} now={now} t={t}
                  onOpen={() => { if (card.chatId !== undefined) open(card.chatId); else openTasks() }} />
              ))}
            </nav>
          )
          : null}
      </div>
      <div className={css.body}>{children}</div>
    </div>
  )
}

/**
 * The theme's mark in DSH's headline.
 * @param props - size and class from DSH, and the brand hook.
 * @returns the mark image.
 */
export function HeroMark({ size, className, useBrand }: { size: number; className?: string | undefined; useBrand: SelectorHook<BrandData> }) {
  const mark = useBrand(brand => brand.mark)
  return <img className={className} src={mark} width={size} height={size} alt="" data-vesta-hero-mark="" />
}
