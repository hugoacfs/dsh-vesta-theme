/**
 * The composer's access and model controls: pills that open the theme's own sheets. They stand in for
 * DSH's controls in the composer's `conversation.input.permission` and `conversation.input.model` seats and use the
 * same public routes DSH's own controls use: the harness's access catalogue and the chat's `/permission` command;
 * DSH's per-chat model directory.
 */
import { useState } from 'react'
import type { AccessMode, AccessSelection, ModelChoice, ModelDirectoryState, Observable, SelectorHook, Translate } from '../dsh.ts'
import { Button, Icon, Segmented, Sheet, Spinner } from '../kit/index.ts'
import type { VestaComposerKey } from './locales.ts'
import css from './Chips.module.css'

/** DSH's built-in modes that always ask first: full access and automatic review. */
export const ALWAYS_CONFIRM = ['danger-full-access', 'auto'] as const

/** DSH's built-in modes, whose catalogue names are their ids: the theme names them. */
const BUILT_IN = ['read-only', 'workspace-write', 'danger-full-access', 'auto', 'custom'] as const

/**
 * A mode's display name: the theme's for DSH's built-in modes named by their id, else the harness's name.
 * @param mode - the catalogue entry.
 * @param t - copy.
 * @returns the name to show.
 */
export function modeName(mode: AccessMode, t: Translate<VestaComposerKey>): string {
  return (BUILT_IN as readonly string[]).includes(mode.value) && (mode.name === mode.value || mode.name === '')
    ? t(`access.mode.${mode.value}` as VestaComposerKey)
    : mode.name
}

// ── Access ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the access control's registration injects. */
export interface AccessChipInjected {
  hooks: { accessModes: Observable<readonly AccessMode[] | null> }
  /** Switch this chat's mode; resolves false when the harness refused. */
  choose: (value: string) => Promise<boolean>
  /** Modes that ask before they turn on (the built-in ones and the theme's `confirmAccessModes` setting). */
  confirmModes: readonly string[]
}

/** Props of the access control. */
export interface AccessChipProps extends Omit<AccessChipInjected, 'hooks'> {
  locked?: boolean | undefined
  useAccessModes: SelectorHook<readonly AccessMode[] | null>
  useProjection: (name: 'permissions') => AccessSelection | undefined
  t: Translate<VestaComposerKey>
}

/**
 * The access control.
 * @param props - control props.
 * @returns the pill and its sheets, or nothing while the chat has no access mode.
 */
export function AccessChip({ locked, useAccessModes, useProjection, choose, confirmModes, t }: AccessChipProps) {
  const selection = useProjection('permissions')
  const modes = useAccessModes(value => value)
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState<AccessMode | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  if (selection === undefined || modes === null) return null
  const currentValue = pending ?? selection.currentValue
  const current = modes.find(mode => mode.value === currentValue)
  const name = current === undefined ? currentValue : modeName(current, t)
  const apply = (mode: AccessMode): void => {
    setPending(mode.value)
    setFailed(false)
    void choose(mode.value).then((ok) => { setPending(null); if (!ok) setFailed(true) })
  }
  const pick = (mode: AccessMode): void => {
    setOpen(false)
    if (mode.value === selection.currentValue) return
    if ((ALWAYS_CONFIRM as readonly string[]).includes(mode.value) || confirmModes.includes(mode.value)) setConfirm(mode)
    else apply(mode)
  }
  const elevated = (ALWAYS_CONFIRM as readonly string[]).includes(currentValue) || confirmModes.includes(currentValue)
  return (
    <>
      <button
        type="button"
        className={css.chip}
        data-vesta-chip="access"
        data-elevated={elevated || undefined}
        aria-label={t('access.label', { name })}
        disabled={locked === true}
        onClick={() => { setOpen(true) }}
      >
        <Icon name={elevated ? 'shield-warning' : 'shield'} />
        <span className={css.chipLabel}>{name}</span>
        <Icon name="caret-down" className={css.caret} />
      </button>
      {failed ? <span className={css.failed} role="status">{t('access.failed')}</span> : null}
      <Sheet open={open} onClose={() => { setOpen(false) }} title={t('access.title')}>
        <div className={css.options} role="radiogroup" aria-label={t('access.title')}>
          {modes.map(mode => (
            <button key={mode.value} type="button" role="radio" aria-checked={mode.value === currentValue} className={css.option} onClick={() => { pick(mode) }}>
              <span className={css.optionText}>
                <span className={css.optionName}>{modeName(mode, t)}</span>
                {mode.description === undefined ? null : <span className={css.optionDesc}>{mode.description}</span>}
              </span>
              {mode.value === currentValue ? <Icon name="check" className={css.check} /> : null}
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={confirm !== null} onClose={() => { setConfirm(null) }} title={confirm === null ? undefined : t('access.confirmTitle', { name: modeName(confirm, t) })}>
        {confirm === null ? null : (
          <div className={css.confirm}>
            <p>{confirm.description ?? t('access.confirm')}</p>
            {confirm.description === undefined ? null : <p className={css.confirmNote}>{t('access.confirm')}</p>}
            <Button block tone="destructive" onClick={() => { const mode = confirm; setConfirm(null); apply(mode) }}>{t('access.turnOn')}</Button>
            <Button block onClick={() => { setConfirm(null) }}>{t('cancel')}</Button>
          </div>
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
 * Find a model in the catalogue.
 * @param state - the directory state.
 * @param choice - a provider and model.
 * @returns the model and its provider, if listed.
 */
export function findModel(state: Pick<ModelDirectoryState, 'groups'>, choice: ModelChoice | null) {
  if (choice === null) return undefined
  const group = state.groups.find(g => g.id === choice.provider)
  const model = group?.models.find(m => m.id === choice.model)
  return group === undefined || model === undefined ? undefined : { group, model }
}

/**
 * The model control.
 * @param props - control props.
 * @returns the pill and its sheet.
 */
export function ModelChip({ locked, useModelDirectory, load, select, t }: ModelChipProps) {
  const state = useModelDirectory(value => value)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const choice = state.pending ?? state.current
  const found = findModel(state, choice)
  const name = found?.model.name ?? choice?.model ?? t('model.choose')
  const efforts = found?.model.reasoning?.efforts ?? []
  const effort = choice?.reasoningEffort ?? found?.model.reasoning?.defaultEffort
  const effortName = efforts.find(e => e.id === effort)?.name
  const choose = (next: ModelChoice): void => {
    setFailed(false)
    void select(next).then((ok) => { if (!ok) setFailed(true) })
  }
  return (
    <>
      <button
        type="button"
        className={css.chip}
        data-vesta-chip="model"
        aria-label={t('model.label', { name })}
        disabled={locked === true}
        onClick={() => { load(); setOpen(true) }}
      >
        <Icon name="brain" />
        <span className={css.chipLabel}>{name}</span>
        {effortName === undefined ? null : <span className={css.chipDetail}>{effortName}</span>}
        <Icon name="caret-down" className={css.caret} />
      </button>
      {failed ? <span className={css.failed} role="status">{t('model.failed')}</span> : null}
      <Sheet open={open} onClose={() => { setOpen(false) }} title={t('model.title')}>
        <div className={css.modelSheet}>
          {efforts.length > 1 && choice !== null && found !== undefined ? (
            <div className={css.effort}>
              <span className={css.effortLabel}>{t('model.effort')}</span>
              <Segmented
                label={t('model.effort')}
                value={effort ?? efforts[0]?.id ?? ''}
                onChange={(id: string) => { choose({ provider: choice.provider, model: choice.model, reasoningEffort: id }) }}
                segments={efforts.map(e => ({ id: e.id, label: e.name }))}
              />
            </div>
          ) : null}
          {state.groups.length === 0
            ? <p className={css.loading}>{state.status === 'loading' ? <Spinner size={14} /> : null} {t('model.loading')}</p>
            : state.groups.map(group => (
              <div key={group.id} className={css.group}>
                <div className={css.groupName}>{group.name}</div>
                <div className={css.options} role="radiogroup" aria-label={group.name}>
                  {group.models.map((model) => {
                    const selected = choice?.provider === group.id && choice.model === model.id
                    return (
                      <button
                        key={model.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={css.option}
                        onClick={() => { setOpen(false); if (!selected) choose({ provider: group.id, model: model.id }) }}
                      >
                        <span className={css.optionText}>
                          <span className={css.optionName}>{model.name}</span>
                          {model.description === undefined ? null : <span className={css.optionDesc}>{model.description}</span>}
                        </span>
                        {selected ? <Icon name="check" className={css.check} /> : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
        </div>
      </Sheet>
    </>
  )
}
