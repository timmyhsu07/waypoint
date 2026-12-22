// Abstract, white on black: the guided command line. Closed, a prompt at the bottom; open, the switcher rises
// from it. Pick a tab (Tab, arrows) to search inside it, or type first to search everything. Cmd-K opens the
// selected row's actions, each with its letter; Esc steps back one level at a time.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKey } from 'react'
import { SCREENS, eventKey, problemTitle, workspaceList, type Screen } from '../../demo'
import { hourLabel12 } from '../../sample'
import { THEMES } from '../../../themes'
import type { Demo } from '../../useDemo'
import { windowRows, type WinRow } from './data'
import { dayHead } from './helpers'
import { useLocal } from './store'

const TABS = [
  ['workspaces', 'Workspaces'],
  ['windows', 'Windows'],
  ['tabs', 'Chrome tabs'],
  ['todos', 'To dos'],
  ['inbox', 'Inbox'],
  ['calendar', 'Calendar'],
  ['notes', 'Notes'],
  ['prep', 'Prep'],
  ['commands', 'Commands'],
] as const
type TabId = (typeof TABS)[number][0]
const TAB_LABEL = Object.fromEntries(TABS.map(([id, l]) => [id, l])) as Record<TabId, string>

type Row = {
  id: string
  group: TabId
  kind: 'ws' | 'win' | 'tab' | 'todo' | 'add' | 'mail' | 'event' | 'note' | 'prep' | 'cmd' | 'dest' | 'newbox'
  label: string
  meta: string
  ref: string
}
type Act = { key: string; label: string; run: () => void; off?: string; keep?: boolean }
type Mode = null | { kind: 'rename' | 'new'; id: string } | { kind: 'move'; win: string }

export function Palette({ d }: { d: Demo }) {
  const { s, up } = useLocal()
  const open = d.state.switcherOpen
  const q = d.state.query
  const [tab, setTab] = useState<TabId | null>(null)
  const [box, setBox] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>(null)
  const [draft, setDraft] = useState('')
  const [shelf, setShelf] = useState(false)
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open) {
      setTab(null)
      setBox(s.paletteBox)
      if (s.paletteBox) up({ paletteBox: null })
      setMode(null)
      setShelf(false)
      setSel(0)
      inputRef.current?.focus()
    } else if (wasOpen.current) triggerRef.current?.focus()
    wasOpen.current = open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const wins = useMemo(() => windowRows(d.view.workspaces, s.closed, d.live).filter((w) => !s.forgotten[w.key]), [d.view.workspaces, s.closed, s.forgotten, d.live])
  const boxOf = (w: WinRow) => s.boxOf[w.key] ?? w.ws
  const wsNames = useMemo(() => workspaceList(d.state), [d.state])
  const nameOf = (id: string) => wsNames.find((w) => w.id === id)?.name ?? id

  const built = useMemo(() => {
    const t0 = performance.now()
    const text = mode ? '' : q.trim().toLowerCase()
    const hit = (r: Row) => !text || `${r.label} ${r.meta}`.toLowerCase().includes(text)
    const all: Row[] = []
    const winRow = (w: WinRow): Row => ({ id: `win:${w.key}`, group: 'windows', kind: 'win', label: w.title, meta: `${w.app}, ${nameOf(boxOf(w))}, ${w.state}${s.locked[w.key] ? ', locked' : ''}`, ref: w.key })
    if (mode?.kind === 'move') {
      wsNames.forEach((w) => all.push({ id: `dest:${w.id}`, group: 'windows', kind: 'dest', label: w.name, meta: 'Move here', ref: w.id }))
    } else if (box) {
      wins.filter((w) => boxOf(w) === box).forEach((w) => all.push(winRow(w)))
    } else {
      wsNames.forEach((w) => all.push({ id: `ws:${w.id}`, group: 'workspaces', kind: 'ws', label: w.name, meta: `${w.word}${w.fixed ? ', fixed' : ''}`, ref: w.id }))
      wins.forEach((w) => all.push(winRow(w)))
      d.state.data.workspaces.forEach((ws) =>
        (d.state.wsTabs[ws.id] ?? d.state.data.savedTabs[ws.id] ?? []).forEach((t, i) => all.push({ id: `tab:${ws.id}:${i}`, group: 'tabs', kind: 'tab', label: t.title, meta: `${t.site}, ${ws.name}`, ref: `${ws.id}:${i}` })),
      )
      d.view.todos.forEach((t) => all.push({ id: `todo:${t.id}`, group: 'todos', kind: 'todo', label: t.text, meta: `${t.done ? 'Done' : t.when}${t.length ? `, ${t.length}` : ''}`, ref: t.id }))
      d.state.data.mail.forEach((m) => all.push({ id: `mail:${m.id}`, group: 'inbox', kind: 'mail', label: m.subject, meta: m.from, ref: m.id }))
      d.view.week.events.forEach((e) => all.push({ id: `ev:${eventKey(e)}`, group: 'calendar', kind: 'event', label: e.title, meta: `${dayHead(d.state.data.now, e.day)}, ${hourLabel12(e.start)}`, ref: eventKey(e) }))
      d.state.data.notes.forEach((n) => all.push({ id: `note:${n.id}`, group: 'notes', kind: 'note', label: n.title, meta: n.folder, ref: n.id }))
      d.view.reviews.forEach((r) => all.push({ id: `prep:${r.problem}`, group: 'prep', kind: 'prep', label: r.problem, meta: `${r.pattern}, due ${r.due}`, ref: r.problem }))
      SCREENS.forEach((p) => all.push({ id: `cmd:page:${p.id}`, group: 'commands', kind: 'cmd', label: `Open ${p.label}`, meta: 'Page', ref: `page:${p.id}` }))
      if (!d.live) THEMES.forEach((t) => all.push({ id: `cmd:theme:${t.id}`, group: 'commands', kind: 'cmd', label: `Theme ${t.label}`, meta: 'Look', ref: `theme:${t.id}` }))
      ;[
        ['sync', 'Sync mail and calendar', 'Google'],
        ['connect', 'Connect Google', 'Opens the sign-in'],
        ['gcal', 'Google Calendar', 'Opens Chrome'],
        ['sweep', 'Sweep all Spaces', 'Refreshes the window list'],
        ['popup', 'Open Waypoint (popup)', 'Ctrl-Option-Space'],
      ].filter(([id]) => !d.live || id === 'sync').forEach(([id, label, meta]) => all.push({ id: `cmd:${id}`, group: 'commands', kind: 'cmd', label, meta, ref: id }))
    }
    let rows = all.filter((r) => (tab ? r.group === tab : true) && hit(r))
    if (!mode && !box) {
      const slug = problemTitle(q)
      if (tab === 'prep' && slug) rows = [{ id: 'prep:new', group: 'prep', kind: 'prep', label: `Log an attempt: ${slug}`, meta: 'lc', ref: slug }, ...rows]
      if (text && (tab === 'todos' || tab === null) && !all.some((r) => r.kind === 'todo' && r.label.toLowerCase() === text)) {
        rows = [...rows, { id: 'add', group: 'todos', kind: 'add', label: `Add to do: ${q.trim()}`, meta: 'Enter', ref: q.trim() }]
      } else if (!text && (tab === 'todos' || tab === null)) {
        rows = [...rows, { id: 'add', group: 'todos', kind: 'add', label: 'Add to do', meta: 'Type a line, then Enter', ref: '' }]
      }
      if (!tab && !text) {
        const seen: Record<string, number> = {}
        rows = rows.filter((r) => (seen[r.group] = (seen[r.group] ?? 0) + 1) <= 3)
      }
    }
    return { rows: rows.slice(0, 40), ms: performance.now() - t0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.state, d.view, s, tab, box, mode, q, wins, wsNames])
  const rows = built.rows
  const cur = rows[Math.min(sel, rows.length - 1)] ?? null

  const done = () => d.closeSwitcher()
  const winOf = (key: string) => wins.find((w) => w.key === key)

  function actionsFor(r: Row): Act[] {
    switch (r.kind) {
      case 'ws': {
        const w = wsNames.find((x) => x.id === r.ref)
        const fixed = !!w?.fixed
        return [
          { key: 'Enter', label: 'Open', keep: true, run: () => { setBox(r.ref); setTab(null); d.setQuery(''); setSel(0) } },
          { key: 'R', label: 'Rename', keep: true, off: fixed ? 'Fixed workspaces cannot be renamed' : undefined, run: () => { setMode({ kind: 'rename', id: r.ref }); setDraft(w?.name ?? '') } },
          { key: 'D', label: 'Delete', off: fixed ? 'Fixed workspaces cannot be deleted' : undefined, run: () => { d.deleteWorkspace(r.ref); done() } },
          { key: 'N', label: 'New box', keep: true, run: () => { setMode({ kind: 'new', id: '' }); setDraft('') } },
        ]
      }
      case 'win': {
        const w = winOf(r.ref)
        if (!w) return []
        if (d.live) return [{
          key: 'Enter', label: w.state === 'OPEN' ? 'Hide' : 'Show',
          run: () => { if (w.index !== null) d.flipWindow(w.ws, w.index); done() },
        }]
        const closed = w.state === 'CLOSED'
        const locked = !!s.locked[w.key]
        const off = closed ? 'Window is closed' : undefined
        const goWin = () => { d.doAct('Focused', w.title); done() }
        if (closed)
          return [
            { key: 'Enter', label: 'Reopen', run: () => { up({ closed: { ...s.closed, [w.key]: false } }); d.doAct('Reopened', w.title); done() } },
            { key: 'F', label: 'Forget', run: () => { up({ forgotten: { ...s.forgotten, [w.key]: true } }); d.doAct('Forgot', w.title); done() } },
            { key: 'H', label: 'Hide', off, run: goWin },
            { key: 'C', label: 'Close', off, run: goWin },
            { key: 'L', label: 'Lock', off, run: goWin },
            { key: 'M', label: 'Move to box', off, run: goWin },
          ]
        return [
          { key: 'Enter', label: 'Focus', run: goWin },
          { key: 'H', label: 'Hide', off: w.state === 'HIDDEN' ? 'Already hidden' : w.index === null ? 'Not in the window list' : undefined, run: () => { if (w.index !== null) d.flipWindow(w.ws, w.index); done() } },
          { key: 'C', label: 'Close', off: locked ? 'Locked: unlock it first' : undefined, run: () => { up({ closed: { ...s.closed, [w.key]: true } }); d.doAct('Closed', w.title); done() } },
          { key: 'L', label: locked ? 'Unlock' : 'Lock', run: () => { up({ locked: { ...s.locked, [w.key]: !locked } }); d.doAct(locked ? 'Unlocked' : 'Locked', w.title); done() } },
          { key: 'M', label: 'Move to box', keep: true, run: () => { setMode({ kind: 'move', win: w.key }); setSel(0) } },
          { key: 'F', label: 'Forget', off: 'Only closed windows can be forgotten', run: goWin },
        ]
      }
      case 'dest':
        return [{ key: 'Enter', label: 'Move here', run: () => {
          if (mode?.kind === 'move') {
            up({ boxOf: { ...s.boxOf, [mode.win]: r.ref } })
            d.doAct('Moved', `${winOf(mode.win)?.title ?? 'window'} to ${nameOf(r.ref)}`)
          }
          done()
        } }]
      case 'tab': {
        const [ws, i] = r.ref.split(':')
        if (d.live) return [{ key: 'Enter', label: 'Show workspace', run: () => {
          up({ sel: ws })
          d.openWorkspace(d.state.data.workspaces.findIndex((w) => w.id === ws))
          done()
        } }]
        return [
          { key: 'Enter', label: 'Focus', run: () => { d.doAct('Focused', `tab ${r.label}`); done() } },
          { key: 'C', label: 'Close', run: () => { d.forgetTab(ws, Number(i)); done() } },
          { key: 'U', label: 'Copy link', run: () => { d.doAct('Copied', `link to ${r.label}`); done() } },
        ]
      }
      case 'todo': {
        const t = d.view.todos.find((x) => x.id === r.ref)
        return [
          { key: 'Enter', label: t?.done ? 'Reopen' : 'Done', run: () => { d.toggleTodo(r.ref); done() } },
          ...(d.live ? [] : [{ key: 'T', label: 'Today', run: () => { d.doAct('Set', `${r.label} due Today`); done() } }]),
          { key: 'S', label: 'Start timer', off: t?.done ? 'Already done' : undefined, run: () => { d.startTodo(r.ref); done() } },
        ]
      }
      case 'add':
        return [{ key: 'Enter', label: 'Add to do', off: r.ref ? undefined : 'Type the line first', run: () => { d.addTodo(r.ref) } }]
      case 'mail':
        return [
          { key: 'Enter', label: 'Read', run: () => { d.setMailFilter('all'); d.selectMail(r.ref); d.go('inbox') } },
          { key: 'O', label: 'Original', run: () => { d.setMailFilter('all'); d.selectMail(r.ref); if (!d.state.original) d.toggleOriginal(); d.go('inbox') } },
        ]
      case 'event':
        return [{ key: 'Enter', label: 'Show in Calendar', run: () => { d.setCalView('week'); d.pickEvent(r.ref); d.go('calendar') } }]
      case 'note':
        return [{ key: 'Enter', label: 'Open in Notes', run: () => { up({ openExtra: null }); d.selectNote(r.ref); d.go('notes') } }]
      case 'prep':
        return [
          { key: 'Enter', label: 'Open', run: () => d.go('prep') },
          { key: 'L', label: 'Log an attempt', run: () => { d.setPrepUrl(r.ref.toLowerCase().replace(/\s+/g, '-')); d.go('prep') } },
        ]
      case 'cmd':
        return [{ key: 'Enter', label: 'Run', run: () => runCommand(r.ref) }]
      case 'newbox':
        return []
    }
  }

  function runCommand(id: string) {
    const [kind, arg] = id.split(':')
    if (kind === 'page') d.go(arg as Screen)
    else if (kind === 'theme') {
      d.setLook({ theme: arg as (typeof THEMES)[number]['id'] })
      d.doAct('Set', `theme to ${arg}`)
      done()
    } else if (id === 'sync') { d.syncMail(); done() }
    else if (id === 'connect') { d.doAct('Opened', 'Google sign-in in the browser'); done() }
    else if (id === 'gcal') { d.doAct('Opened', 'Google Calendar in Chrome'); done() }
    else if (id === 'sweep') { d.doAct('Swept', 'all Spaces'); done() }
    else { d.doAct('Opened', 'the Waypoint popup'); done() }
  }

  const acts = cur ? actionsFor(cur) : []
  const run = (a: Act | undefined) => {
    if (!a || a.off) return
    a.run()
    setShelf(false)
  }

  const cycle = (by: number) => {
    const order: (TabId | null)[] = [null, ...TABS.map(([id]) => id)]
    const next = order[(order.indexOf(tab) + by + order.length) % order.length]
    setTab(next)
    setSel(0)
  }
  const back = () => {
    if (shelf) setShelf(false)
    else if (mode) setMode(null)
    else if (box) setBox(null)
    else if (tab) setTab(null)
    else return false
    setSel(0)
    return true
  }

  const onKeyDown = (e: RKey<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    const stop = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      stop()
      if (cur && !mode) setShelf((v) => !v)
      return
    }
    if (shelf && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      stop()
      run(acts.find((a) => a.key.toLowerCase() === e.key.toLowerCase()))
      return
    }
    switch (e.key) {
      case 'Escape':
        stop()
        if (!back()) done()
        break
      case 'ArrowDown':
        stop()
        setSel((i) => (rows.length ? (i + 1) % rows.length : 0))
        break
      case 'ArrowUp':
        stop()
        setSel((i) => (rows.length ? (i - 1 + rows.length) % rows.length : 0))
        break
      case 'Tab':
        stop()
        if (!mode && !box) cycle(e.shiftKey ? -1 : 1)
        break
      case 'Backspace':
        if (!mode && !q && (tab || box)) {
          stop()
          back()
        }
        break
      case 'Enter':
        stop()
        if (mode && (mode.kind === 'rename' || mode.kind === 'new')) {
          if (mode.kind === 'rename') d.renameWorkspace(mode.id, draft)
          else d.addWorkspace(draft)
          done()
        } else run(acts[0])
        break
    }
  }

  const crumbs = ['Search', tab ? TAB_LABEL[tab] : null, box ? nameOf(box) : null, mode ? { rename: 'Rename', new: 'New box', move: 'Move' }[mode.kind] : null].filter(Boolean)
  const down = d.state.data.status.find((x) => x.name === 'Backend')?.ok === false

  return (
    <>
      <button ref={triggerRef} type="button" className="ad-cmd" aria-haspopup="dialog" aria-expanded={open} onClick={d.openSwitcher}>
        <span className="ad-cmd-prompt" aria-hidden="true">
          &gt;
        </span>
        <span className="ad-cmd-text">Search</span>
        <kbd>Cmd K</kbd>
      </button>

      {open ? (
        <>
          <div className="ad-catch" aria-hidden="true" onPointerDown={d.closeSwitcher} />
          <div className="ad-switcher ad-guided" role="dialog" aria-modal="true" aria-label="Search">
            <div className="ad-sw-tabs" role="tablist" aria-label="Search in">
              {TABS.map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} tabIndex={-1} onClick={() => { setTab(tab === id ? null : id); setBox(null); setMode(null); setSel(0); inputRef.current?.focus() }}>
                  {label}
                </button>
              ))}
            </div>

            <div className="ad-sw-body">
              <ul className="ad-sw-list" id="ad-sw-list" role="listbox" aria-label="Results">
                {rows.length === 0 ? <li className="ad-t3 ad-sw-none">No match</li> : null}
                {rows.map((r, i) => (
                  <li key={r.id} role="presentation">
                    {!tab && !box && !mode && (i === 0 || rows[i - 1].group !== r.group) ? (
                      <div className="ad-sw-head" role="presentation">
                        {TAB_LABEL[r.group]}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      id={`ad-sw-${i}`}
                      role="option"
                      aria-selected={cur?.id === r.id}
                      className="ad-sw-row"
                      tabIndex={-1}
                      onClick={() => { setSel(i); run(actionsFor(r)[0]); inputRef.current?.focus() }}
                    >
                      <span className="ad-sw-label">{r.label}</span>
                      <span className="ad-sw-meta">{r.meta}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {shelf && cur ? (
                <ul className="ad-sw-acts" aria-label={`Actions for ${cur.label}`}>
                  {acts.map((a) => (
                    <li key={a.label}>
                      <button type="button" disabled={!!a.off} onClick={() => { run(a); inputRef.current?.focus() }}>
                        <kbd>{a.key}</kbd>
                        <span>{a.label}</span>
                        {a.off ? <span className="ad-sw-why">{a.off}</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <label className="ad-sw-input">
              <span aria-hidden="true">&gt;</span>
              <span className="ad-sr">Search</span>
              <input
                ref={inputRef}
                value={mode && mode.kind !== 'move' ? draft : q}
                onChange={(e) => { if (mode && mode.kind !== 'move') setDraft(e.target.value); else { d.setQuery(e.target.value); setSel(0) } }}
                onKeyDown={onKeyDown}
                placeholder={mode?.kind === 'rename' ? 'New name, Enter' : mode?.kind === 'new' ? 'Name the box, Enter' : tab ? `Search ${TAB_LABEL[tab]}` : 'Search everything'}
                role="combobox"
                aria-expanded="true"
                aria-controls="ad-sw-list"
                aria-activedescendant={cur ? `ad-sw-${rows.indexOf(cur)}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              <kbd>Esc</kbd>
            </label>

            <div className="ad-sw-foot ad-meta">
              <span>{crumbs.join(' › ')}</span>
              <span className="ad-sw-keys">Up Down move · Tab tab · Enter run · Cmd K actions · Esc back</span>
              {down ? <span className="ad-warn">BACKEND DOWN</span> : <span>{rows.length} results, {built.ms < 1 ? '<1' : Math.round(built.ms)} ms</span>}
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}
