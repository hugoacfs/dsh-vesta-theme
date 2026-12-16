// @vitest-environment jsdom
/**
 * The composer's attachment chips: the theme draws DSH's draft attachments itself, each as a chip in
 * the family of the foot's pills that always shows a picture, the name, the kind and size and a remove button, says
 * its upload's state in words, and wraps instead of hiding behind arrows. Dropped files go through DSH's own checks.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Attachments, chipNote, type AttachmentsProps } from '../src/client/composer/Attachments.tsx'
import { chipState, droppedFolders, fileKind, fileSize, fileTransfer, uploadProgress, watchFileDrops } from '../src/client/composer/attachments-model.ts'
import { en } from '../src/client/composer/add-locales.ts'
import { APP_FILE_DRAG_TYPE, type DraftAttachment, type DraftUpload } from '../src/client/dsh.ts'

afterEach(() => { cleanup(); document.body.replaceChildren() })

const here = dirname(fileURLToPath(import.meta.url))
const sheet = readFileSync(join(here, '../src/client/composer/Attachments.module.css'), 'utf8')
const conversation = readFileSync(join(here, '../src/styles/conversation.css'), 'utf8')

const t = ((key: keyof typeof en, params?: Record<string, string | number>) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''))) as AttachmentsProps['t']

const file = (name: string, size: number, type = ''): File => {
  const made = new File(['x'], name, { type })
  Object.defineProperty(made, 'size', { value: size })
  return made
}
const PHOTO: DraftAttachment = { kind: 'image', id: 'a', file: file('harbour.png', 1_258_291, 'image/png'), previewUrl: 'blob:harbour' }
const REPORT: DraftAttachment = { kind: 'file', id: 'b', file: file('quarterly-report.pdf', 180_009, 'application/pdf') }
const NOTES: DraftAttachment = { kind: 'file', id: 'c', file: file('notes', 300) }

function show(attachments: DraftAttachment[], uploads: Record<string, DraftUpload> = { b: { status: 'ready' }, c: { status: 'ready' } }, more: Partial<AttachmentsProps> = {}) {
  const props: AttachmentsProps = {
    attachments, uploads, canAcceptDrop: true, t,
    onAddFiles: vi.fn(), onRemoveAttachment: vi.fn(), onRetryFile: vi.fn(),
    uploadFailureText: reason => `Refused: ${reason}`,
    dropLimits: { count: 20, size: '50MB' },
    ...more,
  }
  render(<Attachments {...props} />)
  return props
}
const chip = (name: string): HTMLElement => screen.getByText(name).closest<HTMLElement>('[data-vesta-attachment]')!

describe('what a chip says', () => {
  it('reads the state from DSH\'s upload record: a file with none is on its way, an image with none is ready', () => {
    expect(chipState({ kind: 'file' }, undefined)).toBe('uploading')
    expect(chipState({ kind: 'image' }, undefined)).toBe('ready')
    expect(chipState({ kind: 'image' }, { status: 'uploading', loaded: 1, total: 4 })).toBe('uploading')
    expect(chipState({ kind: 'file' }, { status: 'ready' })).toBe('ready')
    expect(chipState({ kind: 'file' }, { status: 'error', message: 'offline' })).toBe('failed')
    expect(chipState({ kind: 'image' }, { status: 'error', message: 'no', reason: 'IMAGE_TOO_LARGE' })).toBe('refused')
  })

  it('writes sizes in the reader\'s units and kinds from the extension', () => {
    expect([fileSize(0), fileSize(502), fileSize(2400), fileSize(180_009), fileSize(1_258_291), fileSize(27 * 1024 * 1024), fileSize(3 * 1024 ** 3)])
      .toEqual(['0 B', '502 B', '2.3 KB', '176 KB', '1.2 MB', '27 MB', '3.0 GB'])
    expect(fileSize(Number.NaN)).toBe('')
    expect([fileKind('a.PDF'), fileKind('archive.tar.gz'), fileKind('notes'), fileKind('.env'), fileKind('odd.this-is-long')]).toEqual(['PDF', 'GZ', '', '', ''])
  })

  it('knows how far an upload is only when DSH knows the total', () => {
    expect(uploadProgress({ status: 'uploading', loaded: 1, total: 4 })).toBe(0.25)
    expect(uploadProgress({ status: 'uploading', loaded: 9, total: 4 })).toBe(1)
    expect(uploadProgress({ status: 'uploading', loaded: 1 })).toBeUndefined()
    expect(uploadProgress({ status: 'ready' })).toBeUndefined()
  })

  it('says the kind and size, or what the upload is doing, in words', () => {
    const refusal = (reason: string): string => `Refused: ${reason}`
    expect(chipNote('ready', PHOTO, undefined, refusal, t)).toBe('PNG · 1.2 MB')
    expect(chipNote('ready', NOTES, { status: 'ready' }, refusal, t)).toBe('File · 300 B')
    expect(chipNote('uploading', REPORT, { status: 'uploading', loaded: 2, total: 5 }, refusal, t)).toBe('Uploading 40%')
    expect(chipNote('uploading', REPORT, undefined, refusal, t)).toBe('Uploading…')
    expect(chipNote('failed', REPORT, { status: 'error' }, refusal, t)).toBe('Upload failed · Try again')
    expect(chipNote('refused', PHOTO, { status: 'error', reason: 'IMAGE_TOO_LARGE' }, refusal, t)).toBe('Refused: IMAGE_TOO_LARGE')
  })
})

describe('the chips', () => {
  it('draws nothing in the card while no file waits', () => {
    show([])
    expect(document.querySelector('[data-vesta-attachments]')).toBeNull()
  })

  it('shows every chip\'s picture, name, kind and size, and a remove button that is always there', () => {
    const props = show([PHOTO, REPORT, NOTES])
    const strip = screen.getByRole('group', { name: 'Attached files' })
    expect(strip.querySelectorAll('[data-vesta-attachment]')).toHaveLength(3)
    expect(chip('harbour.png').textContent).toContain('PNG · 1.2 MB')
    expect(chip('harbour.png').querySelector('img')?.getAttribute('src')).toBe('blob:harbour')
    expect(chip('quarterly-report.pdf').textContent).toContain('PDF · 176 KB')
    expect(chip('quarterly-report.pdf').querySelector('svg')).not.toBeNull()
    for (const name of ['harbour.png', 'quarterly-report.pdf', 'notes']) {
      expect(within(chip(name)).getByRole('button', { name: `Remove ${name}` })).toBeTruthy()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Remove quarterly-report.pdf' }))
    expect(props.onRemoveAttachment).toHaveBeenCalledWith('b')
  })

  it('opens an image in the kit\'s sheet, named for the file', () => {
    show([PHOTO])
    fireEvent.click(screen.getByRole('button', { name: /^View harbour\.png/ }))
    const dialog = screen.getByRole('dialog', { name: 'Preview: harbour.png' })
    expect(within(dialog).getByRole('img', { name: 'harbour.png' }).getAttribute('src')).toBe('blob:harbour')
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeTruthy()
  })

  it('says an upload\'s progress with a bar, and a file chip is not a button while there is nothing to press', () => {
    show([REPORT], { b: { status: 'uploading', loaded: 3, total: 4 } })
    expect(chip('quarterly-report.pdf').dataset.state).toBe('uploading')
    expect(chip('quarterly-report.pdf').textContent).toContain('Uploading 75%')
    expect(within(chip('quarterly-report.pdf')).getAllByRole('button')).toHaveLength(1)
    // No aria-busy on a button in the composer card: the card's own rules read it as DSH's send button.
    expect(chip('quarterly-report.pdf').querySelector('[aria-busy]')).toBeNull()
  })

  it('turns a failed upload\'s chip into its retry, and keeps remove beside it', () => {
    const props = show([PHOTO, REPORT], { a: { status: 'error', message: 'offline' }, b: { status: 'error', message: 'offline' } })
    fireEvent.click(screen.getByRole('button', { name: /^Try quarterly-report\.pdf again, Upload failed/ }))
    expect(props.onRetryFile).toHaveBeenCalledWith('b')
    // A failed image retries too; it does not open a preview of something that was not sent.
    fireEvent.click(screen.getByRole('button', { name: /^Try harbour\.png again/ }))
    expect(props.onRetryFile).toHaveBeenCalledWith('a')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove harbour.png' })).toBeTruthy()
  })

  it('keeps a refusal\'s reason in sight and offers no retry, only removal', () => {
    const props = show([PHOTO], { a: { status: 'error', message: 'no', reason: 'IMAGE_TOO_LARGE' } })
    expect(chip('harbour.png').dataset.state).toBe('refused')
    expect(chip('harbour.png').textContent).toContain('Refused: IMAGE_TOO_LARGE')
    expect(within(chip('harbour.png')).getAllByRole('button').map(button => button.getAttribute('aria-label'))).toEqual(['Remove harbour.png'])
    expect(props.onRetryFile).not.toHaveBeenCalled()
  })

  it('keeps the focus in the strip when a chip is removed from the keyboard, then gives it to the editor', () => {
    const card = document.createElement('div')
    card.setAttribute('data-composer-card', '')
    const editor = document.createElement('div')
    editor.setAttribute('data-composer-input', '')
    editor.setAttribute('contenteditable', 'true')
    editor.tabIndex = 0
    const seat = document.createElement('div')
    card.append(seat, editor)
    document.body.append(card)
    let attachments = [PHOTO, REPORT, NOTES]
    const remove = vi.fn((id: string) => { attachments = attachments.filter(attachment => attachment.id !== id) })
    const props = (): AttachmentsProps => ({
      attachments, uploads: { b: { status: 'ready' }, c: { status: 'ready' } }, canAcceptDrop: true, t,
      onAddFiles: vi.fn(), onRemoveAttachment: remove, onRetryFile: vi.fn(), uploadFailureText: reason => reason,
    })
    const { rerender } = render(<Attachments {...props()} />, { container: seat })
    const press = (name: string): void => {
      const button = screen.getByRole('button', { name: `Remove ${name}` })
      button.focus()
      fireEvent.click(button)
      rerender(<Attachments {...props()} />)
    }
    // The middle chip: the focus goes to the chip that took its place.
    press('quarterly-report.pdf')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove notes')
    // The last chip: to the one before.
    press('notes')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove harbour.png')
    // The only chip: to the editor.
    press('harbour.png')
    expect(document.activeElement).toBe(editor)
  })

  it('moves no focus when the press that removed a chip did not focus it', () => {
    let attachments = [PHOTO, REPORT]
    const props = (): AttachmentsProps => ({
      attachments, uploads: { b: { status: 'ready' } }, canAcceptDrop: true, t,
      onAddFiles: vi.fn(), onRemoveAttachment: (id) => { attachments = attachments.filter(attachment => attachment.id !== id) }, onRetryFile: vi.fn(), uploadFailureText: reason => reason,
    })
    const { rerender } = render(<Attachments {...props()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove harbour.png' }))
    rerender(<Attachments {...props()} />)
    expect(document.activeElement).toBe(document.body)
  })

  it('names a file that has no name', () => {
    show([{ kind: 'image', id: 'p', file: file('', 10, 'image/png'), previewUrl: 'blob:p' }])
    expect(screen.getByRole('button', { name: 'Remove Image' })).toBeTruthy()
  })
})

/** A drag event as a browser sends it, with a stand-in transfer (jsdom has no DataTransfer). */
function drag(type: string, transfer: { types: string[]; files?: File[]; items?: unknown[]; dropEffect?: string } | null, target: Element = document.body): Event & { dataTransfer: typeof transfer } {
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & { dataTransfer: typeof transfer }
  Object.defineProperty(event, 'dataTransfer', { value: transfer === null ? null : { files: [], items: [], ...transfer } })
  target.dispatchEvent(event)
  return event
}

describe('dropping files', () => {
  it('takes drags of files, and of an in-app file only over the composer; any other drag is left alone', () => {
    document.body.innerHTML = '<div data-composer-card><p id="in"></p></div><p id="out"></p>'
    const over = (types: string[], target: string) => fileTransfer(drag('dragover', { types }, document.getElementById(target)!) as unknown as DragEvent) !== null
    expect(over(['Files'], 'out')).toBe(true)
    expect(over(['text/plain'], 'out')).toBe(false)
    expect(over([APP_FILE_DRAG_TYPE], 'in')).toBe(true)
    expect(over([APP_FILE_DRAG_TYPE], 'out')).toBe(false)
    expect(fileTransfer(drag('dragover', null) as unknown as DragEvent)).toBeNull()
  })

  it('tells the folders among dropped files by the browser\'s entry API', () => {
    const [folder, plain] = [file('photos', 0), file('a.txt', 1)]
    const items = [{ kind: 'string' }, { kind: 'file', webkitGetAsEntry: () => ({ isDirectory: true }) }, { kind: 'file', webkitGetAsEntry: () => ({ isDirectory: false }) }]
    expect([...droppedFolders({ items } as unknown as DataTransfer, [folder, plain])]).toEqual([folder])
    expect(droppedFolders({ items: [{ kind: 'file' }] } as unknown as DataTransfer, [plain]).size).toBe(0)
  })

  it('invites while files are over the page, counts nested enters, and adds what is dropped through the composer', () => {
    const invite = vi.fn()
    const add = vi.fn()
    const stop = watchFileDrops({ accepts: () => true, add, invite, readAppDrag: undefined })
    const dropped = file('a.png', 5, 'image/png')
    expect(drag('dragenter', { types: ['Files'] }).defaultPrevented).toBe(true)
    drag('dragenter', { types: ['Files'] })
    expect(invite).toHaveBeenLastCalledWith(true)
    drag('dragleave', { types: ['Files'] })
    expect(invite).not.toHaveBeenCalledWith(false)
    const over = drag('dragover', { types: ['Files'] })
    expect([over.defaultPrevented, over.dataTransfer?.dropEffect]).toEqual([true, 'copy'])
    drag('drop', { types: ['Files'], files: [dropped] })
    expect(invite).toHaveBeenLastCalledWith(false)
    expect(add).toHaveBeenCalledWith([dropped], new Set())
    stop()
    drag('dragenter', { types: ['Files'] })
    expect(invite).toHaveBeenCalledTimes(3)
  })

  it('refuses a drop while the composer cannot take files, and says so with the cursor', () => {
    const add = vi.fn()
    const stop = watchFileDrops({ accepts: () => false, add, invite: vi.fn(), readAppDrag: undefined })
    expect(drag('dragover', { types: ['Files'] }).dataTransfer?.dropEffect).toBe('none')
    drag('drop', { types: ['Files'], files: [file('a.png', 5)] })
    expect(add).not.toHaveBeenCalled()
    stop()
  })

  it('resolves an in-app drag to its file, without the invitation, and ignores drags that are not files', () => {
    document.body.innerHTML = '<div data-composer-card><p id="in"></p></div>'
    const invite = vi.fn()
    const add = vi.fn()
    const original = file('from-chat.png', 9, 'image/png')
    const stop = watchFileDrops({ accepts: () => true, add, invite, readAppDrag: () => original })
    const target = document.getElementById('in')!
    drag('dragenter', { types: [APP_FILE_DRAG_TYPE] }, target)
    expect(invite).not.toHaveBeenCalledWith(true)
    drag('drop', { types: [APP_FILE_DRAG_TYPE] }, target)
    expect(add).toHaveBeenCalledWith([original], new Set())
    expect(drag('dragenter', { types: ['text/plain'] }).defaultPrevented).toBe(false)
    stop()
  })

  it('shows one invitation with the image limits, or that files cannot be added now, and adds through DSH', () => {
    const props = show([], {}, {})
    act(() => { drag('dragenter', { types: ['Files'] }) })
    const invitation = document.querySelector<HTMLElement>('[data-vesta-drop]')!
    expect([invitation.dataset.vestaDrop, invitation.getAttribute('role')]).toEqual(['open', 'status'])
    expect(invitation.textContent).toBe('Drop to attachUp to 20 images, 50MB each')
    const dropped = file('a.png', 5, 'image/png')
    act(() => { drag('drop', { types: ['Files'], files: [dropped] }) })
    expect(document.querySelector('[data-vesta-drop]')).toBeNull()
    expect(props.onAddFiles).toHaveBeenCalledWith([dropped], new Set())
    cleanup()
    show([], {}, { canAcceptDrop: false })
    act(() => { drag('dragenter', { types: ['Files'] }) })
    expect(document.querySelector<HTMLElement>('[data-vesta-drop]')!.textContent).toBe('Files cannot be added right now')
  })
})

describe('the look', () => {
  const rule = (css: string, selector: string): string => {
    const at = css.indexOf(`${selector} {`)
    return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
  }

  it('makes a chip one of the foot\'s pills: the fill, the hairline finish, the pills\' corner; 36 tall, 44 on touch', () => {
    const chipRule = rule(sheet, '.chip')
    expect(chipRule).toContain('background-color: var(--vesta-fill)')
    expect(chipRule).toContain('box-shadow: var(--vesta-finish)')
    expect(chipRule).toContain('border-radius: var(--vesta-composer-control-radius')
    expect(rule(sheet, '.strip')).toContain('--chip: var(--vesta-h-36)')
    expect(sheet.slice(sheet.indexOf('@media (pointer: coarse)'))).toContain('--chip: var(--vesta-h-44)')
  })

  it('never hides remove: no hover, opacity or visibility rule touches it', () => {
    const removes = [...sheet.matchAll(/\.remove[^{]*\{[^}]*\}/g)].map(match => match[0]).join('\n')
    expect(removes).not.toMatch(/opacity|visibility|display: none/)
    expect(sheet).not.toMatch(/\.chip:hover\s+\.remove/)
  })

  it('wraps under a mouse and swipes on touch; a problem is marked on the edge and said in the error ink', () => {
    expect(rule(sheet, '.strip')).toContain('flex-wrap: wrap')
    expect(sheet.slice(sheet.indexOf('@media (pointer: coarse)'))).toContain('flex-wrap: nowrap')
    expect(sheet).toMatch(/\.chip:is\(\[data-state='failed'\], \[data-state='refused'\]\) \.note \{\s*color: var\(--vesta-error\)/)
  })

  it('keeps the composer\'s words under the chips until the first character', () => {
    expect(conversation).toContain("[data-composer-card]:has([data-vesta-attachments]) > [data-input-scroll] [data-composer-input]:not([data-composer-composing]):is(:empty, :has(> p:only-child > br:only-child))::after")
    expect(conversation).toMatch(/::after \{\s*content: var\(--vesta-composer-placeholder, 'Ask Vesta'\);\s*position: absolute/)
  })
})
