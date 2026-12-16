/**
 * Other plugins' readings on the new-chat screen. The hero
 * declares one list slot, {@link HOME_CARDS_SLOT}; an entry there receives `renderHomeCards(group)` among its owner
 * props and returns what it gives back: one captioned group, drawn as ONE surface divided into cells by hairlines, an
 * instrument strip rather than a second set of cards. A reading is quieter than something to open: its name is a
 * caption, its value the body line, its detail a caption; the name's line ends with a short bar for a share, else
 * with the icon. The theme knows nothing about what a reading shows; the plugin passes plain data, so its readings follow
 * every palette, icon pack and future change of the look.
 *
 * The groups stand under the theme's own cards, at the top level only (a folder's screen is about that folder). A
 * group is one row at every width: its cells share the column while they fit and scroll sideways when they do not (a
 * narrow chat), so every reading stays on the screen. When the screen is short the row outlasts the theme's third and
 * later rows of cards but never its first two (hero/layout.ts), so it does not push Continue off a phone screen, and a
 * phone does not lose it first either.
 */
import type { CSSProperties, ReactNode } from 'react'
import { Icon, KIT_ICON_NAMES, type IconName } from '../kit/index.ts'
import css from './Hero.module.css'

/** The slot's name. A list: each entry draws one group (or nothing). Declared by the hero, rendered at the top level. */
export const HOME_CARDS_SLOT = 'vesta-theme.home.cards'

/** How many cards one group draws (the rest are dropped). */
export const HOME_CARDS_MAX = 6

/** What a card says about its state: the default, something to look at, or something wrong. */
export type HomeCardTone = 'neutral' | 'attention' | 'critical'

/** One reading card, as a plugin describes it. */
export interface HomeCardSpec {
  /** Stable within the group (React's key). */
  key: string
  /** The card's title, such as a device or a service ("RTX 3090"). */
  title: string
  /** The reading ("23.1 / 24 GB"). Keep it short: about fourteen characters show whole at every width. */
  value?: string | undefined
  /** A second fact under the value ("19% load"); it gives way first when space is short. */
  detail?: string | undefined
  /** One of the theme's icon names, drawn at the end of the title's line; an unknown one draws the default, none draws nothing. */
  icon?: string | undefined
  /** A fraction from 0 to 1, drawn as a short bar in the icon's place (decorative: put the number in `value`). */
  meter?: number | undefined
  tone?: HomeCardTone | undefined
  /** Makes the reading a button. Without it the reading is plain text. */
  onSelect?: (() => void) | undefined
}

/** One captioned group. */
export interface HomeCardGroup {
  /** The caption over the cards, and the group's accessible name ("Server"). */
  label: string
  cards: readonly HomeCardSpec[]
}

/** The owner props an entry of {@link HOME_CARDS_SLOT} receives. */
export interface HomeCardsOwnerProps {
  /** Draw one group in the theme's card look; returns null for an empty or malformed group. */
  renderHomeCards: (group: HomeCardGroup) => ReactNode
}

/** The icon of a card that names one the theme does not have. */
export const HOME_CARD_ICON: IconName = 'squares-four'

const TONES: readonly HomeCardTone[] = ['neutral', 'attention', 'critical']
const isIcon = (name: unknown): name is IconName => typeof name === 'string' && (KIT_ICON_NAMES as readonly string[]).includes(name)
const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim().slice(0, max) : undefined

/**
 * A share as a short bar: a quiet track and the used part over it, from the left. Decorative.
 * @param props - the share, 0 to 1.
 * @returns the bar.
 */
function Meter({ share }: { share: number }) {
  return <span className={css.meter} data-home-card-meter={share} style={{ '--home-reading-share': String(share) } as CSSProperties} />
}

/**
 * One reading: its name with its glyph, its value, its detail. A button when it has an action (with a row's states:
 * the hover and pressed wash, the focus ring, no press scale), else plain text.
 * @param props - the reading, and whether its group keeps a detail line.
 * @returns the cell.
 */
function Reading({ card, detailLine }: { card: HomeCardSpec; detailLine: boolean }) {
  const title = text(card.title, 96) ?? ''
  const value = text(card.value, 64)
  const detail = text(card.detail, 96)
  const tone = TONES.includes(card.tone as HomeCardTone) ? card.tone : 'neutral'
  const meter = typeof card.meter === 'number' && Number.isFinite(card.meter) ? Math.min(1, Math.max(0, card.meter)) : undefined
  // One glyph at the end of the name's line: the share as a bar, else the icon the plugin named.
  const glyph = meter !== undefined ? <Meter share={meter} />
    : card.icon !== undefined ? <Icon name={isIcon(card.icon) ? card.icon : HOME_CARD_ICON} />
      : null
  const body = (
    <>
      <span className={css.readingHead}>
        <span className={css.readingTitle} data-card-title="">{title}</span>
        {glyph !== null ? <span className={css.readingGlyph} aria-hidden="true">{glyph}</span> : null}
      </span>
      {value !== undefined ? <span className={css.readingValue}>{value}</span> : null}
      {/* One reading with a detail gives every cell of the group the line, so the values stay on one line. */}
      {detailLine ? <span className={css.readingDetail}>{detail ?? ''}</span> : null}
    </>
  )
  const onSelect = card.onSelect
  return typeof onSelect === 'function'
    ? <button type="button" className={css.reading} data-kind="extra" data-tone={tone} onClick={() => { onSelect() }}>{body}</button>
    : <div className={css.reading} data-kind="extra" data-tone={tone} data-static="">{body}</div>
}

/**
 * Draw one plugin group: its caption and up to {@link HOME_CARDS_MAX} readings on one surface, or nothing for an empty
 * or malformed one.
 * @param group - the group as the plugin describes it.
 * @returns the group.
 */
export function renderHomeCards(group: HomeCardGroup): ReactNode {
  const label = text(group?.label, 64)
  const cards = Array.isArray(group?.cards)
    ? group.cards.filter(card => card !== null && typeof card === 'object' && text(card.title, 96) !== undefined && typeof card.key === 'string').slice(0, HOME_CARDS_MAX)
    : []
  if (label === undefined || cards.length === 0) return null
  const detailLine = cards.some(card => text(card.detail, 96) !== undefined)
  return (
    <div className={css.extraGroup} role="group" aria-label={label} data-home-cards-group="">
      <p className={css.stripLabel} aria-hidden="true">{label}</p>
      <div className={css.readings}>
        <div className={css.readingsRow} data-home-cards-strip="">
          {cards.map(card => <Reading key={card.key} card={card} detailLine={detailLine} />)}
        </div>
      </div>
    </div>
  )
}

/** The owner props the hero hands the slot's entries (one object, so entries do not re-render for nothing). */
export const HOME_CARDS_OWNER: HomeCardsOwnerProps = Object.freeze({ renderHomeCards })
