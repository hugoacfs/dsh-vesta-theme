// @vitest-environment jsdom
/** The Vesta kit's controls keep their roles, states and callbacks. */
import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Badge, Button, Card, Chip, Gallery, Icon, IconButton, KIT_ICON_NAMES, ListRow, Segmented, SegmentedControl, Sheet, StateDot, Stepper, Surface,
  Switch, Toast, iconBody, iconPackStore,
} from '../src/client/kit/index.ts'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

/** The drag clock: every pointer event 500 ms after the last, so a drag is slow (no flick) whatever the machine's load. */
let dragClock = 0

/**
 * Fire a pointer event on a sheet's drag strip with a set time stamp. Real time stamps made the release speed depend on
 * how fast the test ran: a short drag read as a flick under load and closed the sheet.
 * @param target - the drag strip.
 * @param kind - the event.
 * @param clientY - the pointer's y.
 */
function drag(target: HTMLElement, kind: 'pointerDown' | 'pointerMove' | 'pointerUp', clientY: number): void {
  const event = createEvent[kind](target, { clientY, pointerId: 1, isPrimary: true })
  dragClock += 500
  Object.defineProperty(event, 'timeStamp', { value: dragClock })
  fireEvent(target, event)
}

describe('icons', () => {
  it('draws every kit icon in all three Phosphor weights with currentColor', () => {
    for (const name of KIT_ICON_NAMES) {
      for (const weight of ['regular', 'bold', 'fill'] as const) expect(iconBody(name, weight, 'phosphor')).toMatch(/^<path /)
    }
    iconPackStore.set('phosphor')
    const { container } = render(<Icon name="globe" />)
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

describe('kit consolidation', () => {
  it('keeps the old names and adds the design-system ones for the same components', () => {
    expect(SegmentedControl).toBe(Segmented)
    expect(Surface).toBe(Card)
  })

  it('offers a ghost button tone', () => {
    render(<Button tone="ghost">Cancel</Button>)
    expect(screen.getByRole('button', { name: 'Cancel' }).className).toMatch(/ghost/)
  })

  it('draws a card on the raised step with the floating shadow when asked', () => {
    const { container } = render(<Surface level="float" outlined>Body</Surface>)
    expect(container.firstElementChild?.className).toMatch(/level-float/)
    expect(container.firstElementChild?.className).toMatch(/outlined/)
  })
})

describe('segmented control keyboard (APG radio group)', () => {
  function Harness() {
    const [value, setValue] = useState<'a' | 'b' | 'c'>('b')
    return <Segmented label="Pick" value={value} onChange={setValue} segments={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }]} />
  }

  it('has one Tab stop, the chosen segment', () => {
    render(<Harness />)
    expect(screen.getAllByRole('radio').map(radio => radio.tabIndex)).toEqual([-1, 0, -1])
  })

  it('moves the choice and focus with the arrow keys, wrapping, and with Home and End', () => {
    render(<Harness />)
    const group = screen.getByRole('radiogroup', { name: 'Pick' })
    fireEvent.keyDown(group, { key: 'ArrowRight' })
    expect(screen.getByRole('radio', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'C' }))
    fireEvent.keyDown(group, { key: 'ArrowDown' })
    expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.keyDown(group, { key: 'ArrowLeft' })
    expect(screen.getByRole('radio', { name: 'C' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.keyDown(group, { key: 'Home' })
    expect(screen.getByRole('radio', { name: 'A' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.keyDown(group, { key: 'End' })
    expect(screen.getByRole('radio', { name: 'C' }).tabIndex).toBe(0)
  })

  it('ignores the keys while disabled', () => {
    const onChange = vi.fn()
    render(<Segmented label="Pick" value="a" disabled onChange={onChange} segments={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} />)
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' })
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('sheet: close button, focus, exit, drag', () => {
  function Opener({ detents }: { detents?: readonly ('medium' | 'large')[] }) {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => { setOpen(true) }}>Open</button>
        <Sheet open={open} onClose={() => { setOpen(false) }} title="Rename" detents={detents}>
          <input aria-label="Name" />
          <button type="button">Save</button>
        </Sheet>
      </>
    )
  }

  it('has a named close button that VoiceOver and the keyboard can reach', () => {
    const onClose = vi.fn()
    render(<Sheet open onClose={onClose} title="Model"><p>Body</p></Sheet>)
    const close = screen.getByRole('button', { name: 'Close' })
    fireEvent.click(close)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('keeps Tab inside the sheet, both ways', () => {
    render(<Sheet open onClose={() => {}} title="Rename"><input aria-label="Name" /><button type="button">Save</button></Sheet>)
    const dialog = screen.getByRole('dialog')
    const close = screen.getByRole('button', { name: 'Close' })
    const save = screen.getByRole('button', { name: 'Save' })
    save.focus()
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(document.activeElement).toBe(close)
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(save)
  })

  it('leaves the focus on a field that asks for it, and still returns it to the opener', () => {
    const Naming = () => {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => { setOpen(true) }}>Name it</button>
          <Sheet open={open} onClose={() => { setOpen(false) }} title="New folder"><input aria-label="Folder name" autoFocus /></Sheet>
        </>
      )
    }
    render(<Naming />)
    const opener = screen.getByRole('button', { name: 'Name it' })
    opener.focus()
    fireEvent.click(opener)
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Folder name' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(opener)
  })

  it('brings focus that leaves the open sheet back into it', () => {
    render(<><button type="button">Behind</button><Sheet open onClose={() => {}} title="Model"><p>Body</p></Sheet></>)
    act(() => { screen.getByRole('button', { name: 'Behind', hidden: true }).focus() })
    expect(document.activeElement).toBe(screen.getByRole('dialog'))
  })

  it('leaves with an exit animation, then unmounts and returns focus to the opener', () => {
    vi.useFakeTimers()
    render(<Opener />)
    const opener = screen.getByRole('button', { name: 'Open' })
    opener.focus()
    fireEvent.click(opener)
    expect(screen.getByRole('dialog', { name: 'Rename' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    // Still drawn while it slides away, marked as closing, and no longer takes clicks.
    const layer = document.querySelector('[data-vesta-sheet]')
    expect(layer?.className).toMatch(/closing/)
    expect(document.activeElement).toBe(opener)
    act(() => { vi.advanceTimersByTime(400) })
    expect(document.querySelector('[data-vesta-sheet]')).toBeNull()
  })

  it('gives Escape to the top sheet only', () => {
    const first = vi.fn()
    const second = vi.fn()
    render(<><Sheet open onClose={first} title="One"><p>1</p></Sheet><Sheet open onClose={second} title="Two"><p>2</p></Sheet></>)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(second).toHaveBeenCalledOnce()
    expect(first).not.toHaveBeenCalled()
  })

  it('opens at its first detent and steps to large on an upward drag of the grabber', () => {
    render(<Opener detents={['medium', 'large']} />)
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('data-detent')).toBe('medium')
    const handle = dialog.firstElementChild as HTMLElement
    drag(handle, 'pointerDown', 400)
    drag(handle, 'pointerMove', 300)
    drag(handle, 'pointerUp', 300)
    expect(dialog.getAttribute('data-detent')).toBe('large')
    drag(handle, 'pointerDown', 100)
    drag(handle, 'pointerMove', 250)
    drag(handle, 'pointerUp', 250)
    expect(dialog.getAttribute('data-detent')).toBe('medium')
  })

  it('follows the finger without re-rendering, and closes when dragged far enough down', () => {
    const onClose = vi.fn()
    render(<Sheet open onClose={onClose} title="Model"><p>Body</p></Sheet>)
    const dialog = screen.getByRole('dialog')
    const handle = dialog.firstElementChild as HTMLElement
    drag(handle, 'pointerDown', 100)
    drag(handle, 'pointerMove', 140)
    expect(dialog.style.transform).toBe('translateY(40px)')
    expect(dialog.hasAttribute('data-dragging')).toBe(true)
    drag(handle, 'pointerMove', 260)
    drag(handle, 'pointerUp', 260)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('springs back from a short drag', () => {
    const onClose = vi.fn()
    render(<Sheet open onClose={onClose} title="Model"><p>Body</p></Sheet>)
    const dialog = screen.getByRole('dialog')
    const handle = dialog.firstElementChild as HTMLElement
    drag(handle, 'pointerDown', 100)
    drag(handle, 'pointerMove', 130)
    drag(handle, 'pointerUp', 130)
    expect(onClose).not.toHaveBeenCalled()
    expect(dialog.style.transform).toBe('')
  })
})

describe('toast', () => {
  it('announces politely, hides itself after its duration and leaves with an animation', () => {
    vi.useFakeTimers()
    function Harness() {
      const [open, setOpen] = useState(true)
      return <Toast open={open} onDismiss={() => { setOpen(false) }} duration={1000}>Saved</Toast>
    }
    render(<Harness />)
    expect(screen.getByRole('status').textContent).toBe('Saved')
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('status').className).toMatch(/leaving/)
    act(() => { vi.advanceTimersByTime(300) })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('makes an error an alert with its action', () => {
    const onDismiss = vi.fn()
    const retry = vi.fn()
    render(<Toast open tone="error" onDismiss={onDismiss} duration={0} action={{ label: 'Retry', onClick: retry }}>Could not save</Toast>)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledOnce()
    expect(onDismiss).toHaveBeenCalledOnce()
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})

describe('gallery', () => {
  it('shows every kit component, with buttons in every tone and the DSH menu sample', () => {
    render(<Gallery onClose={() => {}} />)
    for (const name of ['Send', 'Delete', 'Block primary']) expect(screen.getAllByRole('button', { name }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('switch')).toHaveLength(5)
    expect(screen.getAllByRole('radiogroup').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByRole('menu', { name: 'Sample menu' }).hasAttribute('data-menu-material')).toBe(true)
    expect(screen.getByRole('tooltip')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Chat archived')
  })

  it('opens each sample sheet', () => {
    render(<Gallery onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Medium / large' }))
    expect(screen.getByRole('dialog', { name: 'All chats' }).getAttribute('data-detent')).toBe('medium')
  })
})
