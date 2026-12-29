// Contour: the command line and the guided palette that rises from it. Nine tabs (Tab picks, Esc or Backspace
// leaves), one search field, rows with a selection, an actions shelf (Cmd-K, then a letter) with the reason
// when an action is off, a breadcrumb (box, Move, Rename) and a foot with the keys, the count and the time.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react'
import { THEMES } from '../../../themes'
import { eventKey } from '../../demo'
import type { Demo } from '../../useDemo'
import { allWindows, boxName, windowsByBox, winKey, jumpTo, useX, type TabId, type WinRow, type XApi } from './xstate'
import { emit } from '../../../ui'

const TABS: { id: TabId; label: string }[] = [
  { id: 'workspaces', label: 'Workspaces' },
  { id: 'windows', label: 'Windows' },
  { id: 'tabs', label: 'Chrome tabs' },
  { id: 'todos', label: 'To dos' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'notes', label: 'Notes' },
  { id: 'prep', label: 'Prep' },
  { id: 'commands', label: 'Commands' },
]

type Row = { id: string; tab: TabId; label: string; meta: string; ref: string }
type Act = { key: string; label: string; off?: string; run: () => void; stay?: boolean }
type Mode = { kind: 'list' } | { kind: 'box'; id: string } | { kind: 'move'; win: string; back: Mode } | { kind: 'rename'; id: string; text: string } | { kind: 'new'; text: string }

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function buildRows(d: Demo, x: XApi['x']): Row[] {
  const rows: Row[] = []
  d.view.workspaceList.forEach((w) => {
    const n = (windowsByBox(d, x)[w.id] ?? []).length
    rows.push({ id: `ws:${w.id}`, tab: 'workspaces', label: w.name, meta: `${w.word}, ${n} windows`, ref: w.id })
  })
  allWindows(d, x).forEach((w) => rows.push({ id: `win:${w.key}`, tab: 'windows', label: w.title, meta: `${w.app}, ${boxName(d, w.ws)}, ${w.status}`, ref: w.key }))
  d.view.workspaceList.forEach((w) => w.tabs.forEach((t, i) => rows.push({ id: `tab:${w.id}:${i}`, tab: 'tabs', label: t.title, meta: `${t.site}, ${w.name}`, ref: `${w.id}:${i}` })))
  d.view.todos.filter((t) => !x.todoGone[t.id]).forEach((t) => rows.push({ id: `todo:${t.id}`, tab: 'todos', label: x.todoEdit[t.id] ?? t.text, meta: `${t.when}, ${t.wsName}${t.done ? ', done' : ''}`, ref: t.id }))
  d.state.data.mail.forEach((m) => rows.push({ id: `mail:${m.id}`, tab: 'inbox', label: m.subject, meta: m.from, ref: m.id }))
  d.view.week.events.forEach((e) => rows.push({ id: `ev:${eventKey(e)}`, tab: 'calendar', label: e.title, meta: `${DAYS[e.day]} ${e.start}`, ref: eventKey(e) }))
  d.state.data.notes.forEach((n) => rows.push({ id: `note:${n.id}`, tab: 'notes', label: n.title, meta: n.folder, ref: n.id }))
  d.view.reviews.forEach((r) => rows.push({ id: `prep:${r.problem}`, tab: 'prep', label: r.problem, meta: `${r.pattern}, due ${r.due}`, ref: r.problem }))
  const pages = ['Map', 'Today', 'Workspaces', 'Notes', 'Inbox', 'Calendar', 'Prep', 'Models']
  pages.forEach((p) => rows.push({ id: `cmd:page:${p}`, tab: 'commands', label: p, meta: 'Go to page', ref: `page:${p.toLowerCase()}` }))
  if (!d.live) THEMES.forEach((t) => rows.push({ id: `cmd:theme:${t.id}`, tab: 'commands', label: `Theme ${t.label}`, meta: 'Colors', ref: `theme:${t.id}` }))
  ;[
    ['sync', 'Sync mail and calendar', 'Google'],
    ['connect', 'Connect Google', 'Google'],
    ['gcal', 'Google Calendar', 'Opens Chrome'],
    ['sweep', 'Sweep all Spaces', 'Refresh the window list'],
    ['popup', 'Open Waypoint (popup)', 'Switcher popup'],
  ].filter(([id]) => !d.live || id === 'sync').forEach(([id, label, meta]) => rows.push({ id: `cmd:${id}`, tab: 'commands', label, meta, ref: id }))
  return rows
}

export function CommandLine({ d }: { d: Demo }) {
  const open = d.state.switcherOpen
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const was = useRef(false)
  useEffect(() => {
    if (!open && was.current) triggerRef.current?.focus()
    was.current = open
  }, [open])
  return (
    <>
      <button ref={triggerRef} type="button" className="ct-cmd" aria-haspopup="dialog" aria-expanded={open} onClick={d.openSwitcher}>
        <span className="ct-cmd-prompt" aria-hidden="true">
          &gt;
        </span>
        <span className="ct-cmd-text">Search</span>
        <kbd>Cmd K</kbd>
      </button>
      {open ? <Palette d={d} /> : null}
    </>
  )
}

function Palette({ d }: { d: Demo }) {
  const xa = useX()
  const { x } = xa
  const ask = useRef(x.ask).current
  const [tab, setTab] = useState<TabId | null>(ask?.tab ?? null)
  const [mode, setMode] = useState<Mode>(ask?.box ? { kind: 'box', id: ask.box } : { kind: 'list' })
  const [q, setQ] = useState(ask?.query ?? '')
  const [sel, setSel] = useState(0)
  const [shelf, setShelf] = useState(false)
  const input = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (x.ask) xa.set({ ask: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => input.current?.focus(), [mode.kind, shelf])

  const t0 = performance.now()
  const rows = useMemo(() => buildRows(d, x), [d, x])
  // `lc` jumps to the Prep tab, as in the app.
  const lc = tab === null && /^lc(\s|$)/i.test(q)
  const eTab = lc ? 'prep' : tab
  const eq = (lc ? q.replace(/^lc\s*/i, '') : q).trim().toLowerCase()

  let list: Row[]
  let rowKind: 'box-windows' | 'boxes' | 'rows' = 'rows'
  if (mode.kind === 'box') {
    rowKind = 'box-windows'
    list = (windowsByBox(d, x)[mode.id] ?? []).map((w) => ({ id: `win:${w.key}`, tab: 'windows' as TabId, label: w.title, meta: `${w.app}, ${w.status}`, ref: w.key }))
  } else if (mode.kind === 'move') {
    rowKind = 'boxes'
    list = d.view.workspaceList.map((w) => ({ id: `ws:${w.id}`, tab: 'workspaces' as TabId, label: w.name, meta: 'Move here', ref: w.id }))
  } else {
    list = rows.filter((r) => (!eTab || r.tab === eTab) && eq.split(/\s+/).every((p) => `${r.label} ${r.meta}`.toLowerCase().includes(p)))
    if (!eTab && !eq) list = TABS.flatMap((t) => rows.filter((r) => r.tab === t.id).slice(0, 2))
    else if (!eTab) list = list.slice(0, 24)
  }
  if (mode.kind === 'move' && eq) list = list.filter((r) => r.label.toLowerCase().includes(eq))
  if (mode.kind === 'box' && eq) list = list.filter((r) => r.label.toLowerCase().includes(eq))
  const ms = Math.max(1, Math.round(performance.now() - t0))
  const idx = Math.min(sel, Math.max(0, list.length - 1))
  const row = list[idx]
  const winOf = (key: string): WinRow | undefined => allWindows(d, x).find((w) => w.key === key)

  const finish = () => d.closeSwitcher()
  const actionsOf = (r: Row | undefined): Act[] => {
    if (!r) return []
    const id = r.id
    if (mode.kind === 'move') {
      return [{ key: 'Enter', label: `Move here`, run: () => { xa.set((c) => ({ moved: { ...c.moved, [mode.win]: r.ref } })); d.doAct('Moved', `window to ${r.label}`); finish() } }]
    }
    if (id.startsWith('ws:')) {
      const w = d.view.workspaceList.find((z) => z.id === r.ref)
      const fixed = !!w?.fixed
      return [
        { key: 'Enter', label: 'Open', run: () => { setMode({ kind: 'box', id: r.ref }); setQ(''); setTab(null); setSel(0) }, stay: true },
        { key: 'R', label: 'Rename', off: fixed ? 'A fixed box cannot be renamed' : undefined, run: () => { setMode({ kind: 'rename', id: r.ref, text: r.label }) }, stay: true },
        { key: 'D', label: 'Delete', off: fixed ? 'A fixed box cannot be deleted' : undefined, run: () => { d.deleteWorkspace(r.ref); finish() } },
        { key: 'N', label: 'New box', run: () => setMode({ kind: 'new', text: '' }), stay: true },
      ]
    }
    if (id.startsWith('win:')) {
      const w = winOf(r.ref)
      if (!w) return []
      if (d.live) return [{ key: 'Enter', label: w.mode === 'live' ? 'Hide' : 'Focus', run: () => { d.flipWindow(w.origWs, w.index); finish() } }]
      if (w.status === 'CLOSED')
        return [
          { key: 'Enter', label: 'Reopen', run: () => { jumpTo(d, xa, w); finish() } },
          { key: 'F', label: 'Forget', run: () => { xa.set((c) => ({ moved: { ...c.moved, [w.key]: '_forgotten' } })); d.doAct('Forgot', `${w.app} window`); finish() } },
        ]
      return [
        { key: 'Enter', label: 'Focus', run: () => { jumpTo(d, xa, w); finish() } },
        { key: 'H', label: 'Hide', off: w.locked ? 'Locked: unlock it first' : w.status === 'HIDDEN' ? 'Already hidden' : undefined, run: () => { d.flipWindow(w.origWs, w.index); finish() } },
        { key: 'C', label: 'Close', off: w.locked ? 'Locked: unlock it first' : undefined, run: () => { xa.set((c) => ({ closed: { ...c.closed, [w.key]: true } })); d.doAct('Closed', `${w.app} window`); finish() } },
        { key: 'L', label: w.locked ? 'Unlock' : 'Lock', run: () => { xa.set((c) => ({ locked: { ...c.locked, [w.key]: !w.locked } })); d.doAct(w.locked ? 'Unlocked' : 'Locked', `${w.app} window`); finish() } },
        { key: 'M', label: 'Move to box', run: () => { setMode({ kind: 'move', win: w.key, back: mode }); setQ(''); setSel(0) }, stay: true },
      ]
    }
    if (id.startsWith('tab:')) {
      const [ws, i] = r.ref.split(':')
      return [
        { key: 'Enter', label: d.live ? 'Show workspace' : 'Focus', run: () => { d.openWorkspace(Math.max(0, d.view.workspaces.findIndex((w) => w.id === ws))); finish() } },
        { key: 'C', label: d.live ? 'Forget' : 'Close', run: () => { d.forgetTab(ws, Number(i)); finish() } },
        { key: 'U', label: 'Copy link', run: () => { d.doAct('Copied', 'link'); finish() } },
      ]
    }
    if (id.startsWith('todo:')) {
      const t = d.view.todos.find((z) => z.id === r.ref)
      return [
        { key: 'Enter', label: t?.done ? 'Reopen' : 'Done', run: () => { d.toggleTodo(r.ref); finish() } },
        { key: 'T', label: 'Today', off: t?.done ? 'Already done' : undefined, run: () => { d.doAct('Moved', `${r.label} to Today`); finish() } },
        { key: 'S', label: 'Start timer', off: t?.done ? 'Already done' : undefined, run: () => { d.startTodo(r.ref); finish() } },
      ]
    }
    if (id.startsWith('mail:'))
      return [
        { key: 'Enter', label: 'Read', run: () => { d.selectMail(r.ref); d.go('inbox') } },
        { key: 'O', label: 'Original', run: () => { d.selectMail(r.ref); if (!d.view.mail.original) d.toggleOriginal(); d.go('inbox') } },
      ]
    if (id.startsWith('ev:')) return [{ key: 'Enter', label: 'Show in Calendar', run: () => { d.pickEvent(r.ref); d.go('calendar') } }]
    if (id.startsWith('note:')) return [{ key: 'Enter', label: 'Open in Notes', run: () => { d.selectNote(r.ref); d.go('notes') } }]
    if (id.startsWith('prep:'))
      return [
        { key: 'Enter', label: 'Log an attempt', run: () => { d.go('prep') } },
        { key: 'O', label: 'Open', run: () => { d.doAct('Opened', `${r.label} on LeetCode`); finish() } },
      ]
    const c = r.ref
    return [{
      key: 'Enter',
      label: 'Run',
      run: () => {
        if (c.startsWith('page:')) d.go(c.slice(5) as Parameters<Demo['go']>[0])
        else if (d.live && c === 'sync') { d.syncMail(); finish(); emit({ type: 'page', page: 'sync' }) }
        else if (c.startsWith('theme:')) { d.setLook({ theme: c.slice(6) as never }); finish() }
        else {
          const word: Record<string, [string, string]> = { sync: ['Synced', 'mail and calendar'], connect: ['Opened', 'Google sign-in'], gcal: ['Opened', 'Google Calendar in Chrome'], sweep: ['Swept', 'all Spaces'], popup: ['Opened', 'the popup'] }
          const [v, w] = word[c] ?? ['Ran', c]
          if (c === 'sync') xa.set({ googleSynced: 'just now' })
          d.doAct(v, w)
          finish()
        }
      },
    }]
  }

  const acts = actionsOf(row).filter((action) => {
    if (!d.live) return true
    if (row?.tab === 'tabs') return action.key === 'Enter' || action.key === 'C'
    if (row?.tab === 'todos') return action.key !== 'T'
    return action.key !== 'O'
  })
  const crumb = ['Search', ...(eTab ? [TABS.find((t) => t.id === eTab)?.label ?? ''] : []), ...(mode.kind === 'box' ? [boxName(d, mode.id)] : mode.kind === 'move' ? ['Move to box'] : mode.kind === 'rename' ? ['Rename'] : mode.kind === 'new' ? ['New box'] : [])]

  const back = () => {
    if (shelf) return setShelf(false)
    if (mode.kind === 'move') { setMode(mode.back); setQ(''); return }
    if (mode.kind !== 'list') { setMode({ kind: 'list' }); setQ(''); setTab('workspaces'); return }
    if (tab) { setTab(null); setQ(''); setSel(0); return }
    finish()
  }
  const stop = (e: RKeyboardEvent) => {
    e.preventDefault()
    e.nativeEvent.stopImmediatePropagation()
  }
  const onKeyDown = (e: RKeyboardEvent) => {
    const k = e.key
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') { stop(e); if (mode.kind === 'list' || mode.kind === 'box') setShelf((s) => !s); return }
    if (k === 'Escape') { stop(e); back(); return }
    if (shelf && k.length === 1 && !e.metaKey && !e.ctrlKey) {
      const a = acts.find((z) => z.key.toLowerCase() === k.toLowerCase())
      if (a) { stop(e); if (!a.off) { setShelf(false); a.run() } }
      return
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') { stop(e); setSel((i) => (list.length ? (Math.min(i, list.length - 1) + (k === 'ArrowDown' ? 1 : -1) + list.length) % list.length : 0)); return }
    if (k === 'Tab') {
      stop(e)
      const i = TABS.findIndex((t) => t.id === tab)
      const next = (i + (e.shiftKey ? -1 : 1) + TABS.length + (i < 0 && e.shiftKey ? 1 : 0)) % TABS.length
      setTab(TABS[i < 0 && !e.shiftKey ? 0 : next].id)
      setMode({ kind: 'list' })
      setSel(0)
      return
    }
    if (k === 'Backspace' && !q && (tab || mode.kind !== 'list') && mode.kind !== 'rename' && mode.kind !== 'new') { stop(e); back(); return }
    if (k === 'Enter' && !e.nativeEvent.isComposing) {
      stop(e)
      if (mode.kind === 'rename') { if (mode.text.trim()) { d.renameWorkspace(mode.id, mode.text); finish() } return }
      if (mode.kind === 'new') { if (mode.text.trim()) { d.addWorkspace(mode.text); finish() } return }
      if (!row) { if (q.trim()) { d.addTodo(q); finish() } return }
      const a = acts[0]
      if (a && !a.off) a.run()
    }
  }

  const text = mode.kind === 'rename' || mode.kind === 'new' ? mode.text : q
  const onText = (v: string) => {
    if (mode.kind === 'rename' || mode.kind === 'new') setMode({ ...mode, text: v })
    else { setQ(v); setSel(0) }
  }
  const noMatch = mode.kind === 'list' && !!q.trim() && list.length === 0

  return (
    <>
      <div className="ct-catch" aria-hidden="true" onPointerDown={d.closeSwitcher} />
      <div className="ct-switcher ct-palette" role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKeyDown}>
        <div className="ct-sw-head">
          <nav className="ct-crumb" aria-label="Where you are">
            {crumb.map((c, i) => (
              <span key={`${c}-${i}`} aria-current={i === crumb.length - 1 ? 'location' : undefined}>
                {i ? <i aria-hidden="true">›</i> : null}
                {c}
              </span>
            ))}
          </nav>
        </div>
        <div className="ct-sw-tabs" role="tablist" aria-label="Search in">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} tabIndex={-1} onClick={() => { setTab(tab === t.id ? null : t.id); setMode({ kind: 'list' }); setSel(0); input.current?.focus() }}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="ct-sw-body">
          <ul className="ct-sw-list" id="ct-sw-list" role="listbox" aria-label="Results">
            {mode.kind === 'rename' || mode.kind === 'new' ? (
              <li className="ct-sw-note">{mode.kind === 'rename' ? 'Type the new name, then Enter.' : 'Name the new box, then Enter.'}</li>
            ) : null}
            {mode.kind !== 'rename' && mode.kind !== 'new'
              ? list.map((r, i) => (
                  <li key={r.id} role="presentation">
                    {mode.kind === 'list' && !eTab && (i === 0 || list[i - 1].tab !== r.tab) ? (
                      <div className="ct-sw-group" role="presentation">
                        {TABS.find((t) => t.id === r.tab)?.label}
                      </div>
                    ) : null}
                    <button type="button" role="option" aria-selected={i === idx} className="ct-sw-row" tabIndex={-1} onClick={() => { setSel(i); input.current?.focus(); if (rowKind === 'boxes' || i === idx) { const a = actionsOf(r)[0]; if (a && !a.off) a.run() } }}>
                      <span className="ct-sw-mark" aria-hidden="true" />
                      <span className="ct-sw-label">{r.label}</span>
                      <span className="ct-sw-meta">{r.meta}</span>
                    </button>
                  </li>
                ))
              : null}
            {noMatch ? (
              <li role="presentation">
                <button type="button" role="option" aria-selected="true" className="ct-sw-row" tabIndex={-1} onClick={() => { d.addTodo(q); finish() }}>
                  <span className="ct-sw-mark" aria-hidden="true" />
                  <span className="ct-sw-label">Add to do: {q}</span>
                  <span className="ct-sw-meta">Enter</span>
                </button>
              </li>
            ) : null}
            {mode.kind === 'list' && !q && list.length === 0 ? <li className="ct-sw-note">Nothing here.</li> : null}
          </ul>
          {shelf && acts.length ? (
            <ul className="ct-sw-shelf" aria-label="Actions">
              {acts.map((a) => (
                <li key={a.label}>
                  <button type="button" className="ct-sw-act" disabled={!!a.off} onClick={() => { if (!a.off) { setShelf(false); a.run() } }}>
                    <kbd>{a.key === 'Enter' ? '↵' : a.key}</kbd>
                    <span>{a.label}</span>
                    {a.off ? <span className="ct-sw-why">{a.off}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <label className="ct-sw-input">
          <span aria-hidden="true">&gt;</span>
          <span className="ct-sr">Search</span>
          <input
            ref={input}
            value={text}
            onChange={(e) => onText(e.target.value)}
            placeholder={mode.kind === 'rename' ? 'New name' : mode.kind === 'new' ? 'Box name' : eTab ? `Search ${TABS.find((t) => t.id === eTab)?.label}` : 'Search everything'}
            role="combobox"
            aria-expanded="true"
            aria-controls="ct-sw-list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>Esc</kbd>
        </label>
        <div className="ct-sw-keys ct-meta">
          <span>↑ ↓ move</span>
          <span>Tab picks a tab</span>
          <span>Enter runs</span>
          <span>Cmd K actions</span>
          <span>Esc back</span>
          <span className="ct-sw-count" data-bad={x.backendDown || undefined} role="status">
            {x.backendDown ? 'BACKEND DOWN' : `${list.length} ${list.length === 1 ? 'result' : 'results'}, ${ms} ms`}
          </span>
        </div>
      </div>
    </>
  )
}

export { winKey }
