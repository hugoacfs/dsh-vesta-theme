// @vitest-environment jsdom
/** The Vesta kit's controls keep their roles, states and callbacks. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Badge, Button, Chip, Icon, IconButton, KIT_ICON_NAMES, ListRow, Segmented, Sheet, StateDot, Stepper, Switch, iconBody } from '../src/client/kit/index.ts'

afterEach(cleanup)

describe('icons', () => {
  it('draws every kit icon in all three Phosphor weights with currentColor', () => {
    for (const name of KIT_ICON_NAMES) {
      for (const weight of ['regular', 'bold', 'fill'] as const) expect(iconBody(name, weight, 'phosphor')).toMatch(/^<path /)
    }
    const { container } = render(<Icon name="globe" pack="phosphor" />)
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('fill')).toBe('currentColor')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
  })

  it('names an icon only when given a label', () => {
    render(<Icon name="bell" label="Reminder" />)
    expect(screen.getByRole('img', { name: 'Reminder' })).toBeTruthy()
  })
})

describe('buttons', () => {
  it('calls back and stays a plain button by default', () => {
    const onClick = vi.fn()
    render(<Button tone="primary" onClick={onClick}>Send</Button>)
    const button = screen.getByRole('button', { name: 'Send' })
    expect(button.getAttribute('type')).toBe('button')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('gives icon buttons an accessible name and a pressed state when selected', () => {
    render(<IconButton icon="sidebar-simple" label="Sidebar" selected />)
    expect(screen.getByRole('button', { name: 'Sidebar' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('renders chips with their label and a chevron', () => {
    const { container } = render(<Chip icon="brain">Auto</Chip>)
    expect(screen.getByRole('button', { name: 'Auto' })).toBeTruthy()
    expect(container.querySelectorAll('svg')).toHaveLength(2)
  })

  it('renders badges as text', () => {
    render(<Badge tone="done">Done</Badge>)
    expect(screen.getByText('Done')).toBeTruthy()
  })
})

describe('controls', () => {
  it('toggles a switch through its callback and exposes the switch role', () => {
    const onChange = vi.fn()
    render(<Switch checked={false} onChange={onChange} label="Show thinking" />)
    const control = screen.getByRole('switch', { name: 'Show thinking' })
    expect(control.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(control)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('selects one segment as a radio group', () => {
    const onChange = vi.fn()
    render(<Segmented label="Appearance" value="dark" onChange={onChange}
      segments={[{ id: 'oled', label: 'OLED' }, { id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }]} />)
    expect(screen.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'OLED' }))
    expect(onChange).toHaveBeenCalledWith('oled')
  })

  it('keeps the stepper within its range', () => {
    const onChange = vi.fn()
    render(<Stepper value={22} min={12} max={22} onChange={onChange} label="Text size" />)
    expect((screen.getByRole('button', { name: 'Text size +' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Text size −' }))
    expect(onChange).toHaveBeenCalledWith(21)
  })

  it('marks a running step dot with its state and keeps it decorative', () => {
    const { container } = render(<StateDot tone="running" icon="file-text" running />)
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('list rows', () => {
  it('becomes a button only when it opens something', () => {
    const onClick = vi.fn()
    const { rerender } = render(<ListRow title="Appearance" />)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<ListRow title="Appearance" chevron onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: /Appearance/ }))
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('sheet', () => {
  it('renders nothing while closed', () => {
    render(<Sheet open={false} onClose={() => {}} title="Model"><p>Body</p></Sheet>)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens as a named modal dialog in the document body and closes on Escape and the backdrop', () => {
    const onClose = vi.fn()
    render(<Sheet open onClose={onClose} title="Model"><p>Body</p></Sheet>)
    const dialog = screen.getByRole('dialog', { name: 'Model' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(dialog)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    const backdrop = dialog.previousElementSibling as HTMLElement
    fireEvent.click(backdrop)
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
