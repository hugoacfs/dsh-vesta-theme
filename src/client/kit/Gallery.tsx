/**
 * The kit gallery: every component in its states, for review. Mounted by the Vesta theme plugin only when its `gallery` setting
 * is on and the page address ends in `#vesta-gallery`.
 */
import { useState } from 'react'
import { Badge, Chip, Pill } from './Pill.tsx'
import { Button, IconButton } from './Button.tsx'
import { Card, ListGroup, ListRow } from './List.tsx'
import { Segmented, Shimmer, Spinner, StateDot, Stepper, Switch } from './Controls.tsx'
import { Sheet } from './Sheet.tsx'
import { LargeTitle, SectionTitle } from './Title.tsx'
import { Icon, KIT_ICON_NAMES } from './Icon.tsx'
import css from './Gallery.module.css'

/** Gallery props. */
export interface GalleryProps {
  onClose: () => void
}

/**
 * Render the gallery page.
 * @param props - gallery props.
 * @returns the page element.
 */
export function Gallery({ onClose }: GalleryProps) {
  const [on, setOn] = useState(true)
  const [seg, setSeg] = useState<'system' | 'oled' | 'dark' | 'light'>('oled')
  const [size, setSize] = useState(15)
  const [sheet, setSheet] = useState(false)
  return (
    <div className={css.page}>
      <div className={css.bar}>
        <IconButton icon="caret-left" label="Close gallery" onClick={onClose} />
        <span className={css.barTitle}>Vesta kit</span>
        <Badge tone="accent">Stage</Badge>
      </div>
      <div className={css.content}>
        <LargeTitle subtitle="Every building block, in the active palette">Kit gallery</LargeTitle>

        <section className={css.block}>
          <SectionTitle>Buttons</SectionTitle>
          <div className={css.wrap}>
            <Button tone="primary" icon="arrow-up">Send</Button>
            <Button tone="secondary">Secondary</Button>
            <Button tone="plain">Plain</Button>
            <Button tone="destructive" icon="trash">Delete</Button>
            <Button tone="primary" pill size="small">Pill small</Button>
            <Button tone="secondary" disabled>Disabled</Button>
          </div>
          <div className={css.wrap}>
            <IconButton icon="plus" label="Add" tone="filled" />
            <IconButton icon="microphone" label="Voice" tone="filled" />
            <IconButton icon="arrow-up" label="Send" tone="accent" />
            <IconButton icon="stop" label="Stop" tone="contrast" />
            <IconButton icon="dots-three" label="More" />
            <IconButton icon="sidebar-simple" label="Sidebar" selected />
          </div>
        </section>

        <section className={css.block}>
          <SectionTitle>Pills, chips, badges</SectionTitle>
          <div className={css.wrap}>
            <Pill icon="lightbulb" chevron>Thought for 4s</Pill>
            <Pill icon="globe" selected>Selected</Pill>
            <Chip icon="shield">Workspace</Chip>
            <Chip icon="brain">Auto</Chip>
            <Chip icon="shield-warning" tone="warning">Server access</Chip>
          </div>
          <div className={css.wrap}>
            <Badge tone="neutral">Neutral</Badge>
            <Badge tone="running">Running</Badge>
            <Badge tone="done">Done</Badge>
            <Badge tone="warning">Warning</Badge>
            <Badge tone="error">Error</Badge>
            <Badge tone="info">Info</Badge>
          </div>
        </section>

        <section className={css.block}>
          <SectionTitle>States</SectionTitle>
          <Card tone="accent">
            <div className={css.live}>
              <Spinner />
              <Shimmer><b>Reading example.com</b></Shimmer>
              <span className={css.counter}>step 3 · 0:07</span>
            </div>
          </Card>
          <div className={css.wrap}>
            <StateDot tone="running" icon="file-text" running />
            <StateDot tone="done" icon="globe" />
            <StateDot tone="error" icon="x" />
            <StateDot tone="warning" icon="warning" />
            <StateDot tone="neutral" icon="lightbulb" />
          </div>
        </section>

        <section className={css.block}>
          <SectionTitle>Controls</SectionTitle>
          <ListGroup label="Settings" footer="Grouped list with an inset hairline, a switch, a stepper and a value.">
            <ListRow icon="moon-stars" title="Appearance" subtitle="OLED at night" chevron onClick={() => {}} />
            <ListRow icon="bell" title="Show thinking" trailing={<Switch checked={on} onChange={setOn} label="Show thinking" />} />
            <ListRow icon="text-aa" title="Text size" trailing={<Stepper value={size} min={12} max={22} onChange={setSize} label="Text size" unit="px" />} />
            <ListRow icon="brain" title="Model" trailing="Example model" chevron onClick={() => { setSheet(true) }} />
          </ListGroup>
          <Segmented
            label="Appearance"
            value={seg}
            onChange={setSeg}
            segments={[{ id: 'system', label: 'System', icon: 'circle-half' }, { id: 'oled', label: 'OLED', icon: 'moon-stars' }, { id: 'dark', label: 'Dark', icon: 'moon' }, { id: 'light', label: 'Light', icon: 'sun' }]}
          />
        </section>

        <section className={css.block}>
          <SectionTitle>Icons</SectionTitle>
          <div className={css.icons}>
            {KIT_ICON_NAMES.map(name => <span key={name} title={name} className={css.iconCell}><Icon name={name} size={22} /></span>)}
          </div>
        </section>

        <Button tone="primary" block size="large" onClick={() => { setSheet(true) }}>Open a sheet</Button>
      </div>

      <Sheet open={sheet} onClose={() => { setSheet(false) }} title="Model">
        <Segmented label="Effort" value={seg} onChange={setSeg}
          segments={[{ id: 'system', label: 'Low' }, { id: 'oled', label: 'Medium' }, { id: 'dark', label: 'High' }, { id: 'light', label: 'Max' }]} />
        <div className={css.gap} />
        <ListGroup>
          <ListRow icon="brain" title="Example model" subtitle="Local · 150k context" trailing={<Icon name="check" weight="bold" className={css.check} />} onClick={() => { setSheet(false) }} />
          <ListRow icon="sparkle" title="Claude Haiku 5.5" subtitle="API" onClick={() => { setSheet(false) }} />
        </ListGroup>
      </Sheet>
    </div>
  )
}
