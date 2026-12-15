/**
 * The new-chat screen, the "lit hearth": around DSH's blank home
 * (`conversation.hero.frame`, a wrapper slot), the date, a very large greeting for the time of day and a quiet prompt,
 * or, for a new chat in a folder, the folder and its count. Under it the Now strip as rich cards (what is in motion,
 * see home.ts), then, at the top level, the starters as a grid of cards; a folder with nothing in motion offers a few
 * Continue cards instead. Other plugins' readings (the `vesta-theme.home.cards` slot, see extra.tsx) stand last, at
 * the top level only, each group one quiet row; on a short screen it gives way after the theme's third and later rows
 * and before its first two (hero/layout.ts). DSH's composer stays at the bottom, where it sits once the chat starts. The theme's mark also
 * stands in for DSH's in DSH's headline (`conversation.hero.brand.mark`), which the stylesheet hides.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import type { Observable, RenderProps, SelectorHook, Translate } from '../dsh.ts'
import type { BrandData } from '../chats/ChatList.tsx'
import { Icon, KIT_ICON_NAMES, type IconName } from '../kit/index.ts'
import { homeContinue, homeDate, homeNow, homeTime, type HomeCard } from './home.ts'
import { trackHeroLayout } from './layout.ts'
import { MAX_STARTERS, type HomeData, type HomeStarter } from './source.ts'
import { fillComposer } from './starter.ts'
import { HOME_CARDS_OWNER, HOME_CARDS_SLOT } from './extra.tsx'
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

const KIND_ICON: Record<Exclude<HomeCard['kind'], 'running'>, IconName> = {
  job: 'terminal-window',
  task: 'clock',
  recent: 'chat-circle',
}

/** The theme's own starters: the title, its line and its icon. */
const BUILT_IN = [
  { title: 'starter.1', description: 'starter.1.description', icon: 'calendar-blank' },
  { title: 'starter.2', description: 'starter.2.description', icon: 'note-pencil' },
  { title: 'starter.3', description: 'starter.3.description', icon: 'file-text' },
  { title: 'starter.4', description: 'starter.4.description', icon: 'lightbulb' },
] as const satisfies readonly { title: VestaHeroKey; description: VestaHeroKey; icon: IconName }[]

/** The icon of a starter that names none (or one the theme does not have). */
export const STARTER_ICON: IconName = 'sparkle'

/** A starter as its card draws it. */
export interface StarterCard { text: string; description?: string | undefined; icon: IconName }

const isIcon = (name: string | undefined): name is IconName => name !== undefined && (KIT_ICON_NAMES as readonly string[]).includes(name)

/**
 * The starter cards: the configured ones, or the theme's own four. A configured starter that is one of the theme's own
 * by its text (the plain list every harness starts with) takes that one's line and icon where it sets none.
 * @param configured - the starters from the settings, when set.
 * @param t - the hero's copy.
 * @returns up to four cards.
 */
export function starterCards(configured: readonly HomeStarter[] | undefined, t: Translate<VestaHeroKey>): StarterCard[] {
  const own = BUILT_IN.map(entry => ({ text: t(entry.title), description: t(entry.description), icon: entry.icon as IconName }))
  // None configured: no starter cards; the home shows what is in motion and the latest chats instead.
  if (configured === undefined || configured.length === 0) return []
  return configured.slice(0, MAX_STARTERS).map((starter) => {
    const match = own.find(entry => entry.text.toLowerCase() === starter.text.toLowerCase())
    return { text: starter.text, description: starter.description ?? match?.description, icon: isIcon(starter.icon) ? starter.icon : match?.icon ?? STARTER_ICON }
  })
}

/** No logo on the new-chat screen. Kept as a switch. */
const showHomeMark = false

/** The halo blooms once per page load, the first time the screen shows. */
let bloomed = false

/**
 * How a task repeats, in words.
 * @param repeat - DSH's timing kind.
 * @param t - the hero's copy.
 * @returns the detail of a task's card.
 */
function repeatLine(repeat: string, t: Translate<VestaHeroKey>): string {
  if (repeat === 'daily') return t('task.daily')
  if (repeat === 'weekly') return t('task.weekly')
  if (repeat === 'at' || repeat === 'after') return t('task.once')
  return t('task.repeats')
}

/**
 * One rich card: its lead (the pilot light of a running chat, else its kind's icon) in a tinted circle, the title, and
 * a line with its state, where it is or how it repeats, and its time. A Continue card says where it is (its folder)
 * instead of repeating the strip's label.
 * @param props - the card, the time now, its action and the copy.
 * @returns a button.
 */
function Card({ card, now, onOpen, t }: { card: HomeCard; now: number; onOpen: () => void; t: Translate<VestaHeroKey> }) {
  const state = card.kind === 'recent' ? (card.folder ?? '') : t(`kind.${card.kind}`)
  const detail = card.kind === 'job' ? t('job.in', { chat: card.chatTitle })
    : card.kind === 'task' ? repeatLine(card.repeat, t)
      : card.kind === 'running' ? card.folder
        : undefined
  return (
    <button type="button" className={css.card} data-kind={card.kind} onClick={onOpen}>
      <span className={css.lead} aria-hidden="true">
        {card.kind === 'running' ? <span className={css.pilot} /> : <Icon name={KIND_ICON[card.kind]} />}
      </span>
      <span className={css.cardText}>
        <span className={css.cardTitle} data-card-title="">{card.title}</span>
        <span className={css.cardMeta}>
          {state !== '' ? <span className={css.state}>{state}</span> : null}
          {detail !== undefined && detail !== '' ? <span className={css.detail}>{detail}</span> : null}
          <span className={css.when}>{homeTime(card.at, now)}</span>
        </span>
      </span>
    </button>
  )
}

/**
 * The screen's frame around DSH's blank home.
 * @param props - DSH's wrapper props, the injected hooks and actions, and the copy.
 * @returns the screen.
 */
export function HeroFrame({ hero, children, useHome, useBrand, open, openTasks, watchJobs, t, renderSlot }: { hero: boolean; children?: ReactNode; renderSlot?: RenderProps['renderSlot'] | undefined; useHome: SelectorHook<HomeData | null>; useBrand?: SelectorHook<BrandData> | undefined; open: HeroInjected['open']; openTasks: HeroInjected['openTasks']; watchJobs: HeroInjected['watchJobs']; t: Translate<VestaHeroKey> }) {
  const data = useHome(home => home)
  const mark = useBrand?.(brand => brand.mark) ?? ''
  const watched = data?.jobsOn === true ? data.watch.join(',') : ''
  useEffect(() => {
    if (!hero || watched === '') return undefined
    return watchJobs(watched.split(','))
  }, [hero, watched, watchJobs])
  const now = Date.now()
  const scope = data?.scope ?? { kind: 'top' as const }
  const inFolder = scope.kind === 'folder'
  const strip = useMemo((): { kind: 'now' | 'continue' | 'none'; cards: HomeCard[] } => {
    if (data === null) return { kind: 'none', cards: [] }
    const moving = homeNow({ chats: data.chats, jobs: data.jobs, tasks: data.tasks, now: Date.now(), untitled: t('untitled') })
    if (moving.length > 0) return { kind: 'now', cards: moving }
    // Nothing in motion: the latest chats to pick up again, in a folder and at the top level alike.
    const latest = homeContinue({ chats: data.chats })
    return latest.length > 0 ? { kind: 'continue', cards: latest } : { kind: 'none', cards: [] }
  }, [data, t])
  // The starters belong to the top level, under the Now strip when something is running.
  const starters = useMemo((): readonly StarterCard[] => inFolder ? [] : starterCards(data?.starters, t), [inFolder, data?.starters, t])
  const rootRef = useRef<HTMLDivElement>(null)
  const greetingRef = useRef<HTMLDivElement>(null)
  const stripRef = useRef<HTMLElement>(null)
  const startersRef = useRef<HTMLElement>(null)
  const extraRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = rootRef.current
    const greeting = greetingRef.current
    if (root === null || greeting === null) return undefined
    // Read on every fit: other plugins' groups come and go after this effect ran (a group that loads its data later).
    const strips = (): HTMLElement[] => [
      stripRef.current, startersRef.current,
      ...Array.from(extraRef.current?.querySelectorAll<HTMLElement>('[data-home-cards-strip]') ?? []),
    ].filter(element => element !== null)
    return trackHeroLayout(root, greeting, strips)
  }, [hero, strip, starters])
  const bloom = useRef(!bloomed)
  useEffect(() => { if (hero) bloomed = true }, [hero])
  if (!hero) return <>{children}</>
  return (
    <div ref={rootRef} className={css.hero} data-vesta-hero="">
      <div ref={greetingRef} className={css.greeting} data-scope={scope.kind}>
        {scope.kind === 'folder'
          ? (
            <>
              <span className={css.folderTile} aria-hidden="true"><Icon name="folder" /></span>
              <p className={css.date}>{homeDate(new Date(now))}</p>
              <h1 className={css.title}>{scope.title}</h1>
              <p className={css.count}>{scope.count === 1 ? t('folder.chat') : t('folder.chats', { count: scope.count })}</p>
            </>
          )
          : (
            <>
              {/* No mark here by default: the greeting is the screen's one title. */}
              {showHomeMark && mark !== ''
                ? <span className={css.mark} data-bloom={bloom.current ? '' : undefined} aria-hidden="true"><img src={mark} alt="" data-vesta-home-mark="" /></span>
                : null}
              <p className={css.date}>{homeDate(new Date(now))}</p>
              <h1 className={css.title}><span className={css.ember}>{t(greetingKey(new Date(now).getHours()))}</span></h1>
              <p className={css.prompt}>{t('prompt')}</p>
            </>
          )}
        {strip.cards.length > 0
          ? (
            <>
              <p className={css.stripLabel}>{t(strip.kind === 'now' ? 'now' : 'continue')}</p>
              <nav ref={stripRef} className={css.cards} data-strip={strip.kind} aria-label={t(strip.kind === 'now' ? 'now' : 'continue')}>
                {strip.cards.map(card => (
                  <Card key={card.key} card={card} now={now} t={t}
                    onOpen={() => { if (card.chatId !== undefined) open(card.chatId); else openTasks() }} />
                ))}
              </nav>
            </>
          )
          : null}
        {starters.length > 0
          ? (
            <nav ref={startersRef} className={css.starters} data-strip="starters" aria-label={t('starters')}>
              {starters.map((starter, index) => (
                <button key={`${index}:${starter.text}`} type="button" className={css.starter} onClick={() => { if (rootRef.current !== null) fillComposer(rootRef.current, starter.text) }}>
                  <span className={css.starterIcon} aria-hidden="true"><Icon name={starter.icon} /></span>
                  <span className={css.starterText}>
                    <span className={css.starterTitle} data-starter-title="">{starter.text}</span>
                    {starter.description !== undefined ? <span className={css.starterDesc}>{starter.description}</span> : null}
                  </span>
                </button>
              ))}
            </nav>
          )
          : null}
        {/* Other plugins' readings: last on the screen; hero/layout.ts says when they give way. */}
        {!inFolder && renderSlot !== undefined
          ? <div ref={extraRef} className={css.extra} data-strip="extra">{renderSlot(HOME_CARDS_SLOT, HOME_CARDS_OWNER)}</div>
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
