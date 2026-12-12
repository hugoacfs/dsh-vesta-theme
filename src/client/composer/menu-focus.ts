/** Let the launcher open at the current caret before taking focus away from the soft keyboard. */
export function focusTappedComposerMenu(event: MouseEvent): void {
  if (event.detail === 0 || event.button !== 0 || !(event.target instanceof Element)) return
  if (!window.matchMedia?.('(pointer: coarse)').matches) return
  // The command launcher sits immediately before the hidden file input in the composer toolbar.
  const launcher = event.target.closest<HTMLButtonElement>(
    '[data-composer-card] button[aria-haspopup="listbox"]:enabled:has(+ input[type="file"])',
  )
  const editor = document.activeElement
  if (launcher && editor?.matches('[data-composer-input]') && launcher.closest('[data-composer-card]')?.contains(editor)) {
    launcher.focus({ preventScroll: true })
  }
}
