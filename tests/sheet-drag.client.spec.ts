// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { DISMISS_DRAG, dismisses, restyledSheetOf } from '../src/client/sheets/drag.ts'

afterEach(() => { document.body.innerHTML = '' })

describe('drag-down sheets', () => {
  it('finds a picker dialog (a radio list or a review) but not other dialogs', () => {
    document.body.innerHTML = `
      <div role="presentation"><div role="dialog" id="picker"><h2>Working profile</h2><div role="radiogroup"><button role="radio" id="radio"></button></div></div></div>
      <div role="presentation"><div role="dialog" id="review"><dl><dt>Why</dt><dd id="dd">Reason</dd></dl></div></div>
      <div role="presentation"><div role="dialog"><p id="plain">Delete this chat?</p></div></div>`
    expect(restyledSheetOf(document.getElementById('radio'))?.id).toBe('picker')
    expect(restyledSheetOf(document.getElementById('dd'))?.id).toBe('review')
    expect(restyledSheetOf(document.getElementById('plain'))).toBeUndefined()
  })

  it("never takes DSH's Settings for a picker, though it holds radio groups", () => {
    document.body.innerHTML = `
      <div role="presentation"><div role="dialog" aria-modal="true" data-shortcut-modal="settings"><nav></nav>
        <div role="radiogroup"><button role="radio" id="appearance"></button></div></div></div>`
    expect(restyledSheetOf(document.getElementById('appearance'))).toBeUndefined()
  })

  it('finds the + menu only while the composer is empty, when it is a sheet', () => {
    document.body.innerHTML = `
      <div data-composer-card id="card"><div data-composer-input><p><br></p></div>
        <div data-trigger-menu id="menu"><div role="listbox"><button role="option" id="option"></button></div></div></div>`
    expect(restyledSheetOf(document.getElementById('option'))?.id).toBe('menu')
    document.querySelector('[data-composer-input] p')!.innerHTML = '<span data-lexical-text="true">/</span>'
    expect(restyledSheetOf(document.getElementById('option'))).toBeUndefined()
  })

  it('finds the composer statistics\' panels (session statistics, token usage, the context breakdown), not other dialogs', () => {
    document.body.innerHTML = `
      <div role="dialog" id="stats"><div><span>Session statistics</span></div><dl data-session-stats-details><dt>LLM time</dt><dd id="s-dd">2m</dd></dl></div>
      <div role="dialog" id="usage"><div><span>Token usage</span></div><dl data-session-stats-usage><dt>Output</dt><dd id="u-dd">8 tok</dd></dl></div>
      <div role="dialog" id="context"><div><span></span><span>30%</span></div><div></div><dl><div><dt><span aria-hidden="true"></span>Messages</dt><dd id="c-dd">28K</dd></div></dl></div>
      <div role="dialog"><dl><dt>Other</dt><dd id="other">x</dd></dl></div>`
    expect(restyledSheetOf(document.getElementById('s-dd'))?.id).toBe('stats')
    expect(restyledSheetOf(document.getElementById('u-dd'))?.id).toBe('usage')
    expect(restyledSheetOf(document.getElementById('c-dd'))?.id).toBe('context')
    expect(restyledSheetOf(document.getElementById('other'))).toBeUndefined()
  })

  it("finds DSH's own menus only while the phone frame shows them as bottom sheets", () => {
    document.body.innerHTML = `<div data-menu-material="translucent" id="menu"><div aria-hidden="true"></div><button role="menuitem" id="row"></button></div>`
    expect(restyledSheetOf(document.getElementById('row'))).toBeUndefined()
    document.body.insertAdjacentHTML('afterbegin', '<div data-vesta-phone=""></div>')
    expect(restyledSheetOf(document.getElementById('row'))?.id).toBe('menu')
  })

  it('closes past the same threshold as the theme sheet', () => {
    expect(dismisses(DISMISS_DRAG)).toBe(false)
    expect(dismisses(DISMISS_DRAG + 1)).toBe(true)
  })
})
