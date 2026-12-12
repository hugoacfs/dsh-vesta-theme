const EDITOR = "[data-composer-input][contenteditable='true']:not([aria-disabled='true'])"

/** Mark editor focus, including DSH autofocus. Only an edit gesture animates the entrance. */
export function trackComposerCorners(): () => void {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let tabAt = -Infinity
  let active: HTMLElement | undefined

  const clear = (): void => {
    active?.remove()
    active = undefined
  }
  const show = (target: EventTarget | null, animate: boolean): void => {
    if (!(target instanceof Element)) return
    const editor = target.closest(EDITOR)
    const card = editor?.closest('[data-composer-card]')
    if (!card || editor !== document.activeElement) return
    const entering = animate && !motion.matches
    if (!entering && active?.parentElement === card) return
    clear()
    const layer = document.createElement('span')
    layer.dataset.vestaComposerCorners = ''
    layer.setAttribute('aria-hidden', 'true')
    for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
      const mark = document.createElement('span')
      mark.dataset.corner = corner
      layer.append(mark)
    }
    if (entering) {
      layer.setAttribute('data-entering', '')
      layer.addEventListener('animationend', () => layer.removeAttribute('data-entering'), { once: true })
    }
    // DSH locates the composer controls by their position as the last child.
    card.prepend(layer)
    active = layer
  }
  const onClick = (event: MouseEvent): void => {
    if (event.button !== 0 || event.detail !== 1) return
    const selection = document.getSelection()
    if (selection && !selection.isCollapsed && document.activeElement?.contains(selection.anchorNode)) return
    show(event.target, true)
  }
  const onKeyDown = (event: KeyboardEvent): void => { tabAt = event.key === 'Tab' ? performance.now() : -Infinity }
  const onPointerDown = (): void => { tabAt = -Infinity }
  const onFocus = (event: FocusEvent): void => {
    const fromTab = performance.now() - tabAt < 500
    tabAt = -Infinity
    show(event.target, fromTab)
  }
  const settle = (): void => { active?.removeAttribute('data-entering') }

  document.addEventListener('click', onClick, true)
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  document.addEventListener('focusin', onFocus, true)
  document.addEventListener('focusout', clear, true)
  motion.addEventListener('change', settle)
  show(document.activeElement, false)
  return () => {
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeyDown, true)
    document.removeEventListener('focusin', onFocus, true)
    document.removeEventListener('focusout', clear, true)
    motion.removeEventListener('change', settle)
    clear()
  }
}
