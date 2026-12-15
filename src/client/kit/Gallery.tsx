/**
 * The kit gallery: every component in every state, for review (build plan phase 2; Hearth). Mounted by the Vesta
 * theme plugin only when its `gallery` setting is on and the page address ends in `#vesta-gallery`. It also shows
 * sample markup of DSH's menu, toast and tooltip, so the global stylesheets (styles/menus.css) can be reviewed here.
 */
import { useState, type ReactNode } from 'react'
import { Badge, Chip, Pill, type StateTone } from './Pill.tsx'
import { Button, IconButton, type ButtonTone, type IconButtonTone } from './Button.tsx'
import { Card, ListGroup, ListRow } from './List.tsx'
import { Segmented, Shimmer, Spinner, StateDot, Stepper, Switch } from './Controls.tsx'
import { Sheet } from './Sheet.tsx'
import { Toast } from './Toast.tsx'
import { LargeTitle, SectionTitle } from './Title.tsx'
import { Icon, KIT_ICON_NAMES } from './Icon.tsx'
import css from './Gallery.module.css'

/** Gallery props. */
export interface GalleryProps {
  onClose: () => void
}

const BUTTON_TONES: readonly ButtonTone[] = ['primary', 'secondary', 'ghost', 'plain', 'destructive']
const ICON_TONES: readonly IconButtonTone[] = ['plain', 'filled', 'accent', 'contrast']
const BADGE_TONES: readonly StateTone[] = ['neutral', 'accent', 'running', 'done', 'warning', 'error', 'info']
const SIZES = ['small', 'medium', 'large'] as const

/**
 * One labelled line of samples.
 * @param props - the label and the samples.
 * @returns the row.
 */
function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={css.sample}>
      <span className={css.sampleLabel}>{label}</span>
      <div className={css.wrap}>{children}</div>
    </div>
  )
}

/**
 * Render the gallery page.
 * @param props - gallery props.
 * @returns the page element.
 */
export function Gallery({ onClose }: GalleryProps) {
  const [on, setOn] = useState(true)
  const [off, setOff] = useState(false)
  const [seg, setSeg] = useState<'system' | 'oled' | 'dark' | 'light'>('oled')
  const [view, setView] = useState<'chat' | 'trajectory'>('chat')
  const [size, setSize] = useState(15)
  const [pill, setPill] = useState(true)
  const [sheet, setSheet] = useState<'none' | 'fit' | 'detents' | 'form' | 'confirm'>('none')
  const [toast, setToast] = useState<'none' | 'neutral' | 'done' | 'error'>('none')
  const [name, setName] = useState('Weekend plans')
  const closeSheet = (): void => { setSheet('none') }
  return (
    <div className={css.page}>
      <div className={css.bar}>
        <IconButton icon="caret-left" label="Close gallery" onClick={onClose} />
        <span className={css.barTitle}>Vesta kit</span>
        <Badge tone="neutral">Hearth</Badge>
      </div>
      <div className={css.content}>
        <LargeTitle subtitle="Every building block in every state, in the active palette">Kit gallery</LargeTitle>

        <section className={css.block}>
          <SectionTitle>Buttons</SectionTitle>
          {BUTTON_TONES.map(tone => (
            <Sample key={tone} label={tone}>
              <Button tone={tone} icon={tone === 'primary' ? 'arrow-up' : tone === 'destructive' ? 'trash' : undefined}>{tone === 'primary' ? 'Send' : tone === 'destructive' ? 'Delete' : 'Button'}</Button>
              <Button tone={tone} disabled>Disabled</Button>
              <Button tone={tone} size="small">Small</Button>
              <Button tone={tone} size="large">Large</Button>
            </Sample>
          ))}
          <Button tone="primary" block size="large">Block primary</Button>
        </section>

        <section className={css.block}>
          <SectionTitle>Icon buttons</SectionTitle>
          {ICON_TONES.map(tone => (
            <Sample key={tone} label={tone}>
              {SIZES.map(s => <IconButton key={s} icon={tone === 'contrast' ? 'stop' : tone === 'accent' ? 'arrow-up' : 'plus'} label={`${tone} ${s}`} tone={tone} size={s} />)}
              <IconButton icon="plus" label={`${tone} disabled`} tone={tone} disabled />
            </Sample>
          ))}
          <Sample label="toggled">
            <IconButton icon="sidebar-simple" label="Sidebar (on)" selected />
            <IconButton icon="sidebar-simple" label="Sidebar (off)" />
            <IconButton icon="push-pin" label="Pinned (on)" tone="filled" selected />
          </Sample>
        </section>

        <section className={css.block}>
          <SectionTitle>Switches, segmented controls, steppers</SectionTitle>
          <Sample label="switch">
            <Switch checked={on} onChange={setOn} label="Switch, starts on" />
            <Switch checked={off} onChange={setOff} label="Switch, starts off" />
            <Switch checked onChange={() => {}} label="Switch on, disabled" disabled />
            <Switch checked={false} onChange={() => {}} label="Switch off, disabled" disabled />
          </Sample>
          <Segmented
            label="Appearance"
            value={seg}
            onChange={setSeg}
            segments={[{ id: 'system', label: 'System', icon: 'circle-half' }, { id: 'oled', label: 'OLED', icon: 'moon-stars' }, { id: 'dark', label: 'Dark', icon: 'moon' }, { id: 'light', label: 'Light', icon: 'sun' }]}
          />
          <Segmented label="View" value={view} onChange={setView} segments={[{ id: 'chat', label: 'Chat' }, { id: 'trajectory', label: 'Trajectory' }]} />
          <Segmented label="View (disabled)" value="chat" onChange={() => {}} disabled segments={[{ id: 'chat', label: 'Chat' }, { id: 'trajectory', label: 'Trajectory' }]} />
          <Sample label="stepper">
            <Stepper value={size} min={12} max={22} onChange={setSize} label="Text size" unit="px" />
            <Stepper value={12} min={12} max={22} onChange={() => {}} label="At minimum" />
            <Stepper value={22} min={12} max={22} onChange={() => {}} label="At maximum" />
          </Sample>
        </section>

        <section className={css.block}>
          <SectionTitle>Pills, chips, badges</SectionTitle>
          <Sample label="pill">
            <Pill icon="lightbulb" chevron>Thought for 4s</Pill>
            <Pill icon="globe" selected={pill} onClick={() => { setPill(!pill) }}>Toggle me</Pill>
            <Pill icon="globe" selected>Selected</Pill>
            <Pill disabled>Disabled</Pill>
          </Sample>
          <Sample label="chip">
            <Chip icon="shield">Workspace</Chip>
            <Chip icon="brain">Auto</Chip>
            <Chip icon="shield-warning" tone="warning">Server access</Chip>
            <Chip icon="brain" compact>Compact on phone</Chip>
            <Chip icon="brain" disabled>Disabled</Chip>
          </Sample>
          <Sample label="badge">
            {BADGE_TONES.map(tone => <Badge key={tone} tone={tone}>{tone}</Badge>)}
            <Badge tone="neutral">12</Badge>
          </Sample>
        </section>

        <section className={css.block}>
          <SectionTitle>Cards and surfaces</SectionTitle>
          <div className={css.cards}>
            <Card>Surface</Card>
            <Card level="raised">Raised</Card>
            <Card level="float">Float</Card>
            <Card outlined>Outlined</Card>
            <Card tone="accent">Accent wash</Card>
            <Card tone="error">Error wash</Card>
          </div>
        </section>

        <section className={css.block}>
          <SectionTitle>Lists</SectionTitle>
          <ListGroup label="Settings" footer="Inset grouped list: hairlines stop at the text, rows answer a press.">
            <ListRow icon="moon-stars" title="Appearance" subtitle="OLED at night" chevron onClick={() => {}} />
            <ListRow icon="bell" title="Show thinking" trailing={<Switch checked={on} onChange={setOn} label="Show thinking" />} />
            <ListRow icon="text-aa" title="Text size" trailing={<Stepper value={size} min={12} max={22} onChange={setSize} label="Text size" unit="px" />} />
            <ListRow icon="brain" title="Model" trailing="Example model" chevron onClick={() => { setSheet('detents') }} />
            <ListRow icon="chat-circle" title="Selected row" selected onClick={() => {}} />
            <ListRow title="Plain row, no icon" trailing={<Badge tone="neutral">3</Badge>} />
          </ListGroup>
        </section>

        <section className={css.block}>
          <SectionTitle>Live states</SectionTitle>
          <Card tone="accent">
            <div className={css.live}>
              <Spinner />
              <Shimmer><b>Reading the forecast</b></Shimmer>
              <span className={css.counter}>step 3 · 0:07</span>
            </div>
          </Card>
          <Sample label="step dot">
            <StateDot tone="running" icon="file-text" running />
            <StateDot tone="done" icon="globe" />
            <StateDot tone="error" icon="x" />
            <StateDot tone="warning" icon="warning" />
            <StateDot tone="neutral" icon="lightbulb" />
          </Sample>
        </section>

        <section className={css.block}>
          <SectionTitle>Sheets</SectionTitle>
          <Sample label="open">
            <Button onClick={() => { setSheet('fit') }}>Fits its content</Button>
            <Button onClick={() => { setSheet('detents') }}>Medium / large</Button>
            <Button onClick={() => { setSheet('form') }}>With a field</Button>
            <Button tone="destructive" onClick={() => { setSheet('confirm') }}>Confirm</Button>
          </Sample>
        </section>

        <section className={css.block}>
          <SectionTitle>Toasts</SectionTitle>
          <Sample label="show">
            <Button onClick={() => { setToast('neutral') }}>Neutral</Button>
            <Button onClick={() => { setToast('done') }}>Done</Button>
            <Button onClick={() => { setToast('error') }}>Error with action</Button>
          </Sample>
          <Toast open inline onDismiss={() => {}} duration={0} icon="archive" action={{ label: 'Undo', onClick: () => {} }}>Chat archived</Toast>
        </section>

        <section className={css.block}>
          <SectionTitle>DSH menu, tooltip (styled by the theme)</SectionTitle>
          <div className={css.menuStage}>
            <div data-menu-material="translucent" className={css.menu} role="menu" aria-label="Sample menu">
              <div aria-hidden="true" className={css.menuMaterial} />
              <div role="presentation" className={css.menuLabel}>Chat</div>
              <button type="button" role="menuitem" className={css.menuItem}><Icon name="pencil-simple" />Rename</button>
              <button type="button" role="menuitem" className={css.menuItem}><Icon name="push-pin" />Pin</button>
              <button type="button" role="menuitem" className={css.menuItem} aria-disabled="true"><Icon name="folder" />Move to folder</button>
              <div role="separator" className={css.menuSeparator} />
              <button type="button" role="menuitem" className={`${css.menuItem} _danger_gallery`}><Icon name="trash" />Delete</button>
            </div>
            <div role="tooltip" className={css.tooltip}>Search chats ⌘K</div>
          </div>
        </section>

        <section className={css.block}>
          <SectionTitle>Icons</SectionTitle>
          <div className={css.icons}>
            {KIT_ICON_NAMES.map(name => <span key={name} title={name} className={css.iconCell}><Icon name={name} size={22} /></span>)}
          </div>
        </section>
      </div>

      <Sheet open={sheet === 'fit'} onClose={closeSheet} title="Model">
        <Segmented label="Effort" value={seg} onChange={setSeg}
          segments={[{ id: 'system', label: 'Low' }, { id: 'oled', label: 'Medium' }, { id: 'dark', label: 'High' }, { id: 'light', label: 'Max' }]} />
        <div className={css.gap} />
        <ListGroup>
          <ListRow icon="brain" title="Example model" subtitle="Local · 150k context" trailing={<Icon name="check" weight="bold" className={css.check} />} onClick={closeSheet} />
          <ListRow icon="sparkle" title="A hosted model" subtitle="API" onClick={closeSheet} />
        </ListGroup>
      </Sheet>

      <Sheet open={sheet === 'detents'} onClose={closeSheet} title="All chats" detents={['medium', 'large']}>
        <ListGroup label="Drag the grabber up for large, down for medium, flick to close">
          {Array.from({ length: 24 }, (_, i) => <ListRow key={i} icon="chat-circle" title={`Chat ${String(i + 1)}`} subtitle="Yesterday" chevron onClick={() => {}} />)}
        </ListGroup>
      </Sheet>

      <Sheet open={sheet === 'form'} onClose={closeSheet} title="Rename chat">
        <input className={css.field} value={name} aria-label="Chat name" onChange={event => { setName(event.target.value) }} />
        <div className={css.actions}>
          <Button tone="secondary" block onClick={closeSheet}>Cancel</Button>
          <Button tone="primary" block onClick={closeSheet}>Save</Button>
        </div>
      </Sheet>

      <Sheet open={sheet === 'confirm'} onClose={closeSheet} title="Delete this chat?">
        <p className={css.note}>It cannot be brought back.</p>
        <div className={css.actions}>
          <Button tone="destructive" block size="large" onClick={closeSheet}>Delete</Button>
          <Button tone="ghost" block size="large" onClick={closeSheet}>Cancel</Button>
        </div>
      </Sheet>

      <Toast
        open={toast !== 'none'}
        tone={toast === 'none' ? 'neutral' : toast}
        onDismiss={() => { setToast('none') }}
        action={toast === 'error' ? { label: 'Retry', onClick: () => {} } : undefined}
      >
        {toast === 'error' ? 'Could not save the settings' : toast === 'done' ? 'Settings saved' : 'Copied to the clipboard'}
      </Toast>
    </div>
  )
}
