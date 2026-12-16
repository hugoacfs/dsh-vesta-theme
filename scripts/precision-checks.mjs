// The precision proof, measured in the page by scripts/browser-matrix.mjs
// --precision: control heights from the allowed set, type per role from the table, radii from the scale, every gap and
// padding a 4px multiple, block rhythm, column edges and the sidebar's two lines within 0.5px, tabular numbers.
//
// `measure` runs inside the page (page.evaluate) and returns failures as { check, selector, file, value, want }.
// An element can be excused with a written reason: `--vesta-qa-exempt: "why"` on that element (a custom property set
// on the element itself, not inherited from its parent); excused items are listed with their reason, not as failures.

/** The spec's rules, handed to the page. */
export const RULES = {
  heights: [28, 32, 36, 44],
  radii: [4, 8, 12, 16, 22],
  rhythm: [0, 8, 12, 16, 24, 32],
  /** Type table: [role, size, line height, weights, tracking em, uppercase]. Body differs per platform. */
  type: {
    common: [
      ['display', 34, 40, [700], -0.022, false],
      ['title-1', 28, 36, [700], -0.02, false],
      ['title-2', 22, 28, [600], -0.012, false],
      ['headline', 17, 24, [600], -0.004, false],
      ['subhead', 13, 16, [500], 0, false],
      ['caption', 12, 16, [400], 0.01, false],
      ['overline', 11, 16, [600], 0.08, true],
    ],
    desktop: [['greeting', 48, 56, [700], -0.02, false], ['body', 15, 20, [400], 0, false]],
    phone: [['body', 17, 24, [400], 0, false]],
  },
  sidebarIconCentre: 24,
  sidebarTextStart: 48,
}

/**
 * In-page measurement. Must be self-contained (it is serialised into the page).
 * @param {{ rules: typeof RULES, size: 'desktop' | 'phone', screen: string }} args
 * @returns {{ failures: object[], exempt: object[], counts: Record<string, number> }}
 */
export function measure({ rules, size, screen }) {
  const failures = []
  const exempt = []
  const counts = { heights: 0, type: 0, radius: 0, gaps: 0, rhythm: 0, columns: 0, sidebar: 0, numbers: 0 }
  const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol
  const px = v => Number.parseFloat(v) || 0

  // Module class hash → source file, from the theme's labelled style elements.
  const fileOfHash = new Map()
  for (const style of document.querySelectorAll('style[data-vesta-css]')) {
    const file = style.getAttribute('data-vesta-css')
    for (const m of (style.textContent ?? '').matchAll(/\.vt-[A-Za-z0-9]+-([A-Za-z0-9_]{6})\b/g)) if (!fileOfHash.has(m[1])) fileOfHash.set(m[1], file)
  }
  const cleanClass = c => c.replace(/^(vt-[A-Za-z0-9]+)-[A-Za-z0-9_]{6}$/, '$1').replace(/^(_[a-zA-Z]+)_[a-z0-9]{5}_\d+$/, '$1')
  const fileOf = el => {
    for (const c of el.classList ?? []) { const m = /^vt-[A-Za-z0-9]+-([A-Za-z0-9_]{6})$/.exec(c); if (m && fileOfHash.has(m[1])) return fileOfHash.get(m[1]) }
    return 'DSH markup (styled by src/styles/*.css)'
  }
  const step = el => {
    let s = el.tagName.toLowerCase()
    const cls = [...(el.classList ?? [])].filter(c => !/^(shiki|css-variables)$/.test(c)).slice(0, 2).map(cleanClass)
    if (cls.length) s += '.' + cls.join('.')
    for (const a of ['data-slot', 'role', 'data-vesta-chip', 'data-composer-control']) if (el.hasAttribute(a)) s += `[${a}${el.getAttribute(a) ? `="${el.getAttribute(a)}"` : ''}]`
    for (const a of el.getAttributeNames()) if (/^data-vesta-/.test(a) && a !== 'data-vesta-chip' && s.length < 90) s += `[${a}]`
    return s
  }
  const selectorOf = el => {
    const parts = [step(el)]
    let n = el.parentElement
    for (let i = 0; n && n !== document.body && n !== document.documentElement && i < 6 && parts.length < 3; i++, n = n.parentElement) {
      if ([...(n.classList ?? [])].some(c => c.startsWith('vt-')) || n.getAttributeNames().some(a => /^data-(slot|vesta-|composer-card|chat-flow-kind|shortcut-modal)/.test(a))) parts.unshift(step(n))
    }
    const label = el.getAttribute('aria-label') ?? (el.children.length === 0 ? el.textContent?.trim() : '')
    return parts.join(' > ') + (label ? ` "${label.replace(/\s+/g, ' ').slice(0, 28)}"` : '')
  }
  const exemption = el => {
    const own = getComputedStyle(el).getPropertyValue('--vesta-qa-exempt').trim()
    if (!own) return ''
    const parent = el.parentElement ? getComputedStyle(el.parentElement).getPropertyValue('--vesta-qa-exempt').trim() : ''
    return own === parent ? '' : own
  }
  const fail = (check, el, value, want) => {
    counts[check]++
    const reason = exemption(el)
    const item = { check, selector: selectorOf(el), file: fileOf(el), value, want, screen }
    if (reason) exempt.push({ ...item, reason })
    else failures.push(item)
  }
  // Visible and on top somewhere (not under a scrim or another layer).
  const shown = (el, rect = el.getBoundingClientRect()) => {
    if (rect.width < 1 || rect.height < 1) return false
    if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) return false
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false
    const x = Math.min(Math.max(rect.left + rect.width / 2, 1), innerWidth - 1)
    const y = Math.min(Math.max(rect.top + rect.height / 2, 1), innerHeight - 1)
    const hit = document.elementFromPoint(x, y)
    return hit !== null && (hit === el || el.contains(hit) || hit.contains(el))
  }
  const READING = "[data-chat-flow-kind='assistant-step']:not([data-step-process-content] > *)"
  const inReading = el => el.closest(READING) !== null && el.closest('[data-step-process-content], [data-vesta-chats]') === null
  const inBubble = el => el.closest('[data-message-bubble]') !== null
  const mono = cs => /mono|menlo|consolas|courier/i.test(cs.fontFamily)

  const all = [...document.querySelectorAll('body *')].filter(el => !(el instanceof SVGElement) && el.tagName !== 'STYLE' && el.tagName !== 'SCRIPT')
  const visible = all.filter(el => shown(el))

  // 1. Control heights.
  const CONTROL = 'button, input:not([type=hidden]), select, [role=button], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [role=option], [role=tab], [role=radio], [role=switch], [role=checkbox], [role=searchbox]'
  for (const el of visible) {
    if (!el.matches(CONTROL) || inReading(el)) continue
    if (el.matches('input') && el.closest('label, [class*="field"], [class*="search"]')) continue
    const h = Math.round(el.getBoundingClientRect().height * 100) / 100
    // Reported to the nearest 0.5px, so sub-pixel differences between engines read as one failure.
    if (!rules.heights.some(a => near(h, a))) fail('heights', el, `${Math.round(h * 2) / 2}px`, rules.heights.join(' / '))
  }

  // 2. Type, 7. tabular numbers.
  const table = [...rules.type.common, ...rules.type[size]]
  const ownText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() !== '')
  for (const el of visible) {
    if (!ownText(el) || el.closest('svg')) continue
    const cs = getComputedStyle(el)
    const fs = px(cs.fontSize), lh = cs.lineHeight === 'normal' ? NaN : px(cs.lineHeight), fw = Number(cs.fontWeight)
    const ls = cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing)
    const upper = cs.textTransform === 'uppercase'
    const got = `${fs}/${Number.isNaN(lh) ? 'normal' : Math.round(lh * 100) / 100} w${fw} ls ${Math.round(ls * 100) / 100}px${upper ? ' upper' : ''}`
    const text = el.textContent.trim()
    if (mono(cs)) {
      if (Number.isNaN(lh) || lh % 4 > 0.01) fail('type', el, got + ' (mono)', 'line height on the 4px grid')
      continue
    }
    if (inReading(el) && !/^H[1-6]$/.test(el.tagName)) {
      const want = Math.round(fs * 1.6 / 4) * 4
      const strong = el.closest('strong, b, th') !== null
      if (!near(lh, want, 0.01) || !(fw === 400 || (strong && fw === 600)) || !near(ls, 0, 0.01)) fail('type', el, got + ' (reading)', `${fs}/${want} w400${strong ? '|600' : ''} ls 0`)
      continue
    }
    if (inBubble(el)) {
      if (Number.isNaN(lh) || lh % 4 > 0.01 || fw !== 400) fail('type', el, got + ' (user message)', 'line height on the 4px grid, w400')
      continue
    }
    const selected = el.closest('[aria-selected=true], [aria-checked=true], [aria-current]:not([aria-current=false]), [aria-pressed=true], [class*="elected"], [class*="On-"]') !== null
    const match = table.find(([, s, l, ws, em, up]) => near(fs, s, 0.01) && near(lh, l, 0.01) && (ws.includes(fw) || (selected && fw === 600)) && near(ls, em * s, 0.06) && up === upper)
    if (!match) {
      const bySize = table.filter(r => near(fs, r[1], 0.01)).map(r => `${r[0]} ${r[1]}/${r[2]} w${r[3].join('|')} ${r[4]}em${r[5] ? ' upper' : ''}`)
      fail('type', el, got, bySize.length ? bySize.join(' or ') : `a size from the table (${table.map(r => r[1]).join(', ')})`)
    }
    if (/\d/.test(text) && !/tabular-nums/.test(cs.fontVariantNumeric) && !inBubble(el)) {
      fail('numbers', el, cs.fontVariantNumeric || 'normal', 'tabular-nums')
    }
  }

  // 3. Radii.
  for (const el of visible) {
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
    if (corners.every(c => px(c) === 0)) continue
    const bad = corners.map(c => {
      const v = c.includes('%') ? px(c) / 100 * Math.min(rect.width, rect.height) : px(c)
      if (v === 0 || v >= Math.min(rect.width, rect.height) / 2 - 0.5) return null
      return rules.radii.some(r => near(v, r, 0.01)) ? null : c
    }).filter(Boolean)
    if (bad.length) fail('radius', el, [...new Set(bad)].join(' '), `${rules.radii.join(' / ')} / full`)
  }

  // 4. Gaps, paddings and margins on the 4px grid.
  for (const el of visible) {
    const cs = getComputedStyle(el)
    const vals = []
    for (const p of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft']) vals.push([p, cs[p]])
    if (/flex|grid/.test(cs.display)) { vals.push(['rowGap', cs.rowGap]); vals.push(['columnGap', cs.columnGap]) }
    // Margins above 64px are `auto` resolved by layout (centring, pushing to the end), not chosen lengths.
    const bad = vals.filter(([p, v]) => v && v !== 'normal' && v !== 'auto' && px(v) !== 0 && Math.abs(px(v)) % 4 > 0.01 && !(p.startsWith('margin') && Math.abs(px(v)) > 64))
    if (bad.length) fail('gaps', el, bad.map(([p, v]) => `${p.replace(/(padding|margin)(Top|Right|Bottom|Left)/, (_, a, b) => a[0] + b[0].toLowerCase()).replace('rowGap', 'row-gap').replace('columnGap', 'col-gap')} ${Math.round(px(v) * 100) / 100}`).join(', '), 'multiples of 4px')
  }

  // 5. Vertical rhythm between answer blocks.
  for (const answer of document.querySelectorAll(READING)) {
    const blocks = [...answer.querySelectorAll(':scope p, :scope ul, :scope ol, :scope pre, :scope table, :scope blockquote, :scope h1, :scope h2, :scope h3, :scope h4, :scope hr')]
      .filter(b => !b.parentElement.closest('p, ul, ol, pre, table, blockquote, li') && shown(b))
    for (let i = 1; i < blocks.length; i++) {
      const gap = Math.round((blocks[i].getBoundingClientRect().top - blocks[i - 1].getBoundingClientRect().bottom) * 100) / 100
      if (!rules.rhythm.some(r => near(gap, r))) fail('rhythm', blocks[i], `${gap}px after ${blocks[i - 1].tagName.toLowerCase()}`, rules.rhythm.join(' / '))
    }
  }

  // 6. Columns (desktop): one width token and one left edge for answers, the timeline card, the composer and the header
  // title; user bubbles' right edges on the same right edge.
  if (size === 'desktop') {
    const token = getComputedStyle(document.body).getPropertyValue('--vesta-column').trim()
    const answer = [...document.querySelectorAll(READING)].find(a => a.querySelector('p') && shown(a))
    const composer = document.querySelector('[data-composer-card]')
    const edges = []
    const add = (name, el, rect = el?.getBoundingClientRect()) => { if (el && rect && rect.width > 0 && shown(el)) edges.push({ name, el, l: rect.left, r: rect.right, w: rect.width }) }
    if (answer) add('answer column', answer)
    add('composer card', composer)
    const timeline = document.querySelector('[class*="vt-grow-"]')
    if (timeline) add('timeline card', timeline.firstElementChild ?? timeline)
    const bubble = [...document.querySelectorAll('[data-message-bubble]')].find(b => shown(b))
    const title = document.querySelector("[data-slot='conversation.session.header'] nav span:last-of-type span, [data-slot='conversation.session.header'] nav")
    const hero = document.querySelector('[data-vesta-hero] [class*="vt-starters-"], [data-vesta-hero] nav')
    if (hero) add('home content', hero)
    const ref = edges.find(e => e.name === 'answer column') ?? edges.find(e => e.name === 'composer card')
    if (ref) {
      if (!token) fail('columns', document.body, 'no --vesta-column token on the page', '--vesta-column: 720px shared by the column, composer and home')
      else if (!near(ref.w, px(token))) fail('columns', ref.el, `${ref.name} ${Math.round(ref.w * 10) / 10}px wide`, `--vesta-column ${token}`)
      for (const e of edges) {
        if (e === ref) continue
        if (!near(e.l, ref.l) || !near(e.r, ref.r)) fail('columns', e.el, `${e.name} ${Math.round(e.l * 10) / 10}–${Math.round(e.r * 10) / 10}`, `${ref.name} ${Math.round(ref.l * 10) / 10}–${Math.round(ref.r * 10) / 10}`)
      }
      if (bubble && shown(bubble) && !near(bubble.getBoundingClientRect().right, ref.r)) fail('columns', bubble, `user bubble right ${Math.round(bubble.getBoundingClientRect().right * 10) / 10}`, `${ref.name} right ${Math.round(ref.r * 10) / 10}`)
      if (title && shown(title) && answer) {
        const tn = [...title.querySelectorAll('*'), title].flatMap(n => [...n.childNodes]).find(n => n.nodeType === 3 && n.textContent.trim())
        if (tn) { const range = document.createRange(); range.selectNodeContents(tn); const left = range.getClientRects()[0]?.left ?? 0; if (!near(left, ref.l)) fail('columns', tn.parentElement, `header title starts at ${Math.round(left * 10) / 10}`, `${ref.name} left ${Math.round(ref.l * 10) / 10}`) }
      }
    }
  }

  // 7. Sidebar lines: icon centres at 24px and text starts at 48px from the sidebar's left edge (left half only: times
  // and the bar's icon buttons sit on the right).
  const sidebar = document.querySelector('[data-vesta-chats]')
  if (sidebar && shown(sidebar)) {
    const s = sidebar.getBoundingClientRect()
    for (const el of sidebar.querySelectorAll('*')) {
      if (!shown(el)) continue
      const r = el.getBoundingClientRect()
      if (r.left > s.left + s.width / 2) continue
      if (el instanceof SVGSVGElement || el.tagName === 'IMG') {
        if (r.width > 32) continue
        const centre = r.left + r.width / 2 - s.left
        if (!near(centre, rules.sidebarIconCentre)) fail('sidebar', el.closest('button, a, [role], label, div') ?? el, `icon centre at ${Math.round(centre * 10) / 10}px`, `${rules.sidebarIconCentre}px`)
        continue
      }
      let left = null
      if (el.tagName === 'INPUT') left = r.left + px(getComputedStyle(el).paddingLeft)
      else if (ownText(el)) { const tn = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); const range = document.createRange(); range.selectNodeContents(tn); left = range.getClientRects()[0]?.left ?? null }
      if (left === null || left > s.left + s.width / 2) continue
      const off = left - s.left
      if (!near(off, rules.sidebarTextStart)) fail('sidebar', el, `text starts at ${Math.round(off * 10) / 10}px`, `${rules.sidebarTextStart}px`)
    }
  }
  return { failures, exempt, counts }
}

/**
 * Write the failure list, grouped by check and selector, with where each was seen.
 * @param {object[]} items - failures from every engine, size and screen, each with `ctx`.
 * @param {object[]} excused - exempt items with reasons.
 * @param {string[]} contexts - the engine/size runs measured.
 * @returns {string} Markdown.
 */
export function report(items, excused, contexts) {
  const checks = { heights: 'Control heights (28 / 32 / 36 / 44)', type: 'Type per role (§2 table; reading = size/1.6 to 4px)', numbers: 'Numbers in tabular figures', radius: 'Radii (4 / 8 / 12 / 16 / 22 / full)', gaps: 'Paddings, margins and gaps on the 4px grid', rhythm: 'Block rhythm in answers (0 / 8 / 12 / 16 / 24 / 32)', columns: 'Column edges (desktop, within 0.5px)', sidebar: 'Sidebar lines (icon centre 24, text start 48, within 0.5px)' }
  const lines = ['# Precision list', '', `Measured: ${contexts.join(', ')}.`, '',
    'Each item: selector · source file · value seen → wanted · where (engine/size: screens). To excuse an item, give the element `--vesta-qa-exempt: "<reason>"` in its own rule; it then moves to the excused list.', '']
  const summary = []
  for (const [check, title] of Object.entries(checks)) {
    const list = items.filter(i => i.check === check)
    const bySel = new Map()
    for (const i of list) {
      const key = `${i.selector}\u0000${i.value}\u0000${i.want}`
      if (!bySel.has(key)) bySel.set(key, { ...i, where: new Map() })
      const w = bySel.get(key).where
      if (!w.has(i.ctx)) w.set(i.ctx, new Set())
      w.get(i.ctx).add(i.screen)
    }
    const selectors = new Set([...bySel.values()].map(v => v.selector))
    summary.push(`| ${title} | ${selectors.size} | ${bySel.size} |`)
    lines.push(`## ${title}: ${selectors.size} selectors`, '')
    const byFile = new Map()
    for (const v of bySel.values()) { if (!byFile.has(v.file)) byFile.set(v.file, []); byFile.get(v.file).push(v) }
    for (const [file, vs] of [...byFile].sort()) {
      lines.push(`**${file}**`, '')
      for (const v of vs.sort((a, b) => a.selector.localeCompare(b.selector))) {
        const where = [...v.where].map(([ctx, screens]) => `${ctx}: ${[...screens].join(' ')}`).join('; ')
        lines.push(`- \`${v.selector}\` · ${v.value} → ${v.want} · ${where}`)
      }
      lines.push('')
    }
  }
  lines.splice(6, 0, '| Check | Selectors failing | Distinct failures |', '|---|---:|---:|', ...summary, '')
  if (excused.length) {
    lines.push('## Excused', '')
    const seen = new Set()
    for (const e of excused) { const k = `${e.check}${e.selector}${e.reason}`; if (seen.has(k)) continue; seen.add(k); lines.push(`- ${e.check}: \`${e.selector}\` · ${e.value} · reason: ${e.reason}`) }
  }
  return lines.join('\n') + '\n'
}
