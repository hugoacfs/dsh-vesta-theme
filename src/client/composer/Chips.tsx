/**
 * The composer's access and model controls: pills that open the theme's own sheets. They stand in for
 * DSH's controls in the composer's `conversation.input.permission` and `conversation.input.model` seats and use the
 * same public routes DSH's own controls use: the harness's access catalogue and the chat's `/permission` command;
 * DSH's per-chat model directory.
 *
 * The band shows every control of the chat, always, and each thing is shown once, in one
 * form: a pill opens its own
 * control and nothing else. The model pill ("Qwen · Medium") opens the model picker: the current model with its
 * thinking effort, and the other models to switch to. It does not list the band's other controls a second time.
 */
import { useState } from 'react'
import type { AccessMode, AccessSelection, ModelChoice, ModelDirectoryState, Observable, SelectorHook, Translate } from '../dsh.ts'
import { Icon, Sheet } from '../kit/index.ts'
import { ALWAYS_CONFIRM, DEFAULT_ACCESS, accessGlyph, accessTone, arrangeLadder, isElevated } from './access-ladder.ts'
import { AccessConfirm, AccessLadder, modeName, modeShortName, moveInChoices, tabStop } from './AccessPanel.tsx'
import type { VestaComposerKey } from './locales.ts'
import { findModel, rememberPick } from './model-catalogue.ts'
import { ModelPicker, isSearchable, pickerPanelClass, usePickerLayout } from './ModelPicker.tsx'
import css from './Chips.module.css'

export { ALWAYS_CONFIRM, DEFAULT_ACCESS, findModel, modeName, moveInChoices, tabStop }

// ── Access ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the access control's registration injects. */
export interface AccessChipInjected {
  hooks: { accessModes: Observable<readonly AccessMode[] | null> }
  /** Switch this chat's mode; resolves false when the harness refused. */
  choose: (value: string) => Promise<boolean>
  /** Modes that ask before they turn on (the built-in ones and the theme's `confirmAccessModes` setting). */
  confirmModes: readonly string[]
  /** Modes that ask first and are drawn in the danger red, not the warning amber (the theme's `dangerAccessModes`). */
  dangerModes?: readonly string[] | undefined
}

/** Props of the access control. */
export interface AccessChipProps extends Omit<AccessChipInjected, 'hooks'> {
  locked?: boolean | undefined
  useAccessModes: SelectorHook<readonly AccessMode[] | null>
  useProjection: (name: 'permissions') => AccessSelection | undefined
  t: Translate<VestaComposerKey>
}

/**
 * The access control: the pill, always on the band, and
 * the access panel it opens (AccessPanel.tsx).
 *
 * The pill is quiet while the mode is a usual one, and speaks when it matters (access-ladder.ts `accessTone`): at
 * workspace write and read only it is a glyph and a short name in tertiary ink with no fill (read only takes the eye:
 * calmer still); another ordinary mode wears the band's neutral pill; a mode that asks first always carries the
 * warning's wash, ink and shield, and tints the composer card's edge (conversation.css), so the signal survives a
 * narrow card where the pill keeps only its glyph.
 * @param props - control props.
 * @returns the pill and its panel, or nothing while the chat has no access mode.
 */
export function AccessChip({ locked, useAccessModes, useProjection, choose, confirmModes, dangerModes = [], t }: AccessChipProps) {
  const selection = useProjection('permissions')
  const modes = useAccessModes(value => value)
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState<AccessMode | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [pill, setPill] = useState<HTMLButtonElement | null>(null)
  const layout = usePickerLayout()
  if (selection === undefined || modes === null) return null
  const currentValue = pending ?? selection.currentValue
  const current = modes.find(mode => mode.value === currentValue) ?? { value: currentValue, name: currentValue }
  const name = modeName(current, t)
  const tone = accessTone(currentValue, confirmModes)
  const apply = (mode: AccessMode): void => {
    setPending(mode.value)
    setFailed(false)
    void choose(mode.value).then((ok) => { setPending(null); if (!ok) setFailed(true) })
  }
  const pick = (mode: AccessMode): void => {
    if (mode.value === selection.currentValue) { setOpen(false); return }
    // A mode that asks first turns the panel into the question; any other switches at once.
    if (isElevated(mode.value, confirmModes)) { setConfirm(mode); return }
    setOpen(false)
    apply(mode)
  }
  const title = confirm === null ? t('access.title') : t('access.confirmTitle', { name: modeName(confirm, t) })
  return (
    <>
      <button
        ref={setPill}
        type="button"
        className={css.chip}
        data-vesta-chip="access"
        data-access-tone={tone}
        data-elevated={tone === 'elevated' || undefined}
        data-danger={(tone === 'elevated' && dangerModes.includes(currentValue)) || undefined}
        data-default={currentValue === DEFAULT_ACCESS && tone !== 'elevated' ? '' : undefined}
        aria-label={t('access.label', { name })}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={locked === true}
        onClick={() => { setConfirm(null); setOpen(true) }}
      >
        <Icon name={accessGlyph(currentValue, confirmModes)} />
        <span className={css.chipLabel}>{modeShortName(current, t)}</span>
        <Icon name="caret-down" className={css.caret} />
      </button>
      {failed ? <span className={css.failed} role="status">{t('access.failed')}</span> : null}
      <Sheet
        open={open}
        onClose={() => { setOpen(false) }}
        title={t('access.title')}
        label={title}
        anchor={pill}
        className={pickerPanelClass(false)}
      >
        {confirm === null ? (
          <AccessLadder
            modes={arrangeLadder(modes, confirmModes)}
            current={currentValue}
            confirmModes={confirmModes}
            dangerModes={dangerModes}
            layout={layout}
            autoFocus={!touchScreen()}
            pick={pick}
            t={t}
          />
        ) : (
          <AccessConfirm
            mode={confirm}
            danger={dangerModes.includes(confirm.value)}
            layout={layout}
            turnOn={() => { setOpen(false); apply(confirm) }}
            cancel={() => { setOpen(false) }}
            t={t}
          />
        )}
      </Sheet>
    </>
  )
}

// ── Model ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the model control's registration injects (per chat). */
export interface ModelChipInjected {
  hooks: { modelDirectory: Observable<ModelDirectoryState> }
  load: () => void
  select: (choice: ModelChoice) => Promise<boolean>
}

/** Props of the model control. */
export interface ModelChipProps extends Omit<ModelChipInjected, 'hooks'> {
  locked?: boolean | undefined
  useModelDirectory: SelectorHook<ModelDirectoryState>
  t: Translate<VestaComposerKey>
}

/**
 * Whether this is a touch screen: the picker then opens without putting the caret in its search field (no keyboard
 * the user did not ask for).
 * @returns true for a coarse pointer.
 */
function touchScreen(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

/**
 * The model control: the pill and the model picker (ModelPicker.tsx): a small widget anchored to the pill on wide
 * screens, a bottom sheet made for the thumb on the phone.
 * @param props - control props.
 * @returns the pill and its picker.
 */
export function ModelChip({ locked, useModelDirectory, load, select, t }: ModelChipProps) {
  const state = useModelDirectory(value => value)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [pill, setPill] = useState<HTMLButtonElement | null>(null)
  const choice = state.pending ?? state.current
  const found = findModel(state, choice)
  const name = found?.model.name ?? choice?.model ?? t('model.choose')
  const efforts = found?.model.reasoning?.efforts ?? []
  const effort = choice?.reasoningEffort ?? found?.model.reasoning?.defaultEffort
  const effortName = efforts.find(e => e.id === effort)?.name ?? (found === undefined ? state.retainedEffort : undefined)
  const choose = (next: ModelChoice): void => {
    setFailed(false)
    void select(next).then((ok) => { if (!ok) setFailed(true) })
  }
  const searchable = isSearchable(state)
  const layout = usePickerLayout()

  return (
    <>
      <button
        ref={setPill}
        type="button"
        className={css.chip}
        data-vesta-chip="model"
        aria-label={t('model.label', { name: effortName === undefined ? name : `${name}, ${effortName}` })}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={locked === true}
        onClick={() => { load(); setOpen(true) }}
      >
        <Icon name="brain" />
        <span className={css.chipLabel}>{name}</span>
        {effortName === undefined ? null : <span className={css.chipDetail}>{effortName}</span>}
        <Icon name="caret-down" className={css.caret} />
      </button>
      {failed ? <span className={css.failed} role="status">{t('model.failed')}</span> : null}
      <Sheet
        open={open}
        onClose={() => { setOpen(false) }}
        title={t('model.title')}
        label={t('model.title')}
        anchor={pill}
        detents={searchable ? ['medium', 'large'] : undefined}
        className={pickerPanelClass(searchable)}
      >
        <ModelPicker
          state={state}
          choice={choice}
          layout={layout}
          autoFocus={!touchScreen()}
          t={t}
          retry={load}
          pick={(next) => {
            setOpen(false)
            // The model being left is a recent one too: it then leads the list, one tap back.
            if (choice !== null) rememberPick(choice)
            rememberPick(next)
            if (choice?.provider !== next.provider || choice.model !== next.model) choose(next)
          }}
          setEffort={(id) => { if (choice !== null) choose({ provider: choice.provider, model: choice.model, reasoningEffort: id }) }}
        />
      </Sheet>
    </>
  )
}
