// Cyber mono: Search. One field; pick a tab to look inside it, or just type to search everything. The selected
// row's actions sit beside the list, each with its letter (Ctrl or Cmd K, then the letter). Esc steps back one
// level at a time: field, actions, box, tab, closed.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { SCREENS, eventKey } from '../../demo'
import type { Demo } from '../../useDemo'
import type { Hub, Win } from '../../kit/hub'
import { DAY, STATUS_WORD } from '../../kit/rules'
import { dueText } from '../../kit/todo'
import { post } from '../../../shell'
import { loadOf } from '../../kit/hubLive'
import { hour12, visit } from './helpers'
import type { Custom } from './settings'
import { THEMES } from './themes'

const TABS = ['Workspaces', 'Windows', 'Chrome tabs', 'To dos', 'Inbox', 'Calendar', 'Notes', 'Prep', 'Commands'] as const
export type Tab = (typeof TABS)[number]
type Action = { key: string; label: string; run: () => void; off?: string; stay?: boolean }
type Row = { id: string; tab: Tab; label: string; meta: string; actions: Action[] }
/** Where the search is: a box's windows, moving a window, or naming something. */
type Level = { kind: 'box'; id: string } | { kind: 'move'; key: string; title: string } | { kind: 'name'; id: string | null; from: string }

export function Finder({ d, hub, c, box, onClose }: { d: Demo; hub: Hub; c: Custom; box: string | null; onClose: () => void }) {
  const { v, workspaces } = hub
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab | null>(null)
  const [level, setLevel] = useState<Level | null>(box ? { kind: 'box', id: box } : null)
  const [at, setAt] = useState(0)
  const [acting, setActing] = useState(false)
  useEffect(() => input.current?.focus(), [])

  const enter = (l: Level | null, text = '') => {
    setLevel(l)
    setQ(text)
    setAt(0)
    setActing(false)
  }

  const rows = useMemo((): Row[] => {
    const go = (screen: (typeof SCREENS)[number]['id']) => () => d.go(screen)
    const winRow = (w: Win): Row => {
      const where = workspaces.find((x) => x.windows.includes(w))?.name ?? ''
      const shut = w.status === 'closed'
      return {
        id: `win:${w.key}`,
        tab: 'Windows',
        label: `${w.title}, ${w.app}`,
        meta: `${where}, ${STATUS_WORD[w.status].toLowerCase()}${w.locked ? ', locked' : ''}`,
        actions: shut
          ? [
              { key: 'Enter', label: 'Reopen', run: () => hub.openWindow(w) },
              { key: 'F', label: 'Forget', run: () => hub.forgetWindow(w), stay: true },
            ]
          : [
              { key: 'Enter', label: 'Focus', run: () => hub.openWindow(w) },
              { key: 'H', label: w.status === 'open' ? 'Hide' : 'Show', run: () => hub.flip(w), off: w.locked && w.status === 'open' ? 'It is locked' : undefined, stay: true },
              { key: 'C', label: 'Close', run: () => hub.closeWindow(w), off: w.locked ? 'It is locked' : undefined, stay: true },
              { key: 'L', label: w.locked ? 'Unlock' : 'Lock', run: () => hub.lockWindow(w), stay: true },
              { key: 'M', label: 'Move to box', run: () => enter({ kind: 'move', key: w.key, title: w.title }), stay: true },
            ],
      }
    }
    if (level?.kind === 'box') return workspaces.find((w) => w.id === level.id)?.windows.map(winRow) ?? []
    if (level?.kind === 'move')
      return workspaces.map((w) => ({ id: `to:${w.id}`, tab: 'Workspaces', label: w.name, meta: `${w.windows.length} windows`, actions: [{ key: 'Enter', label: 'Move here', run: () => hub.fileWindow(level.key, w.id) }] }))
    if (level?.kind === 'name') return []
    const out: Row[] = []
    for (const w of workspaces) {
      const fixed = w.fixed ? `${w.name} is fixed` : undefined
      out.push({
        id: `ws:${w.id}`,
        tab: 'Workspaces',
        label: w.name,
        meta: `${w.word}, ${w.windows.length} windows`,
        actions: [
          { key: 'Enter', label: 'Open', run: () => enter({ kind: 'box', id: w.id }), stay: true },
          { key: 'G', label: 'Go to its page', run: () => (hub.select(w.id), d.go('workspaces')) },
          { key: 'R', label: 'Rename', run: () => enter({ kind: 'name', id: w.id, from: w.name }, w.name), off: fixed, stay: true },
          { key: 'D', label: 'Delete', run: () => d.deleteWorkspace(w.id), off: fixed, stay: true },
        ],
      })
    }
    out.push({ id: 'ws:new', tab: 'Workspaces', label: 'New box', meta: 'Name it', actions: [{ key: 'Enter', label: 'New box', run: () => enter({ kind: 'name', id: null, from: '' }), stay: true }] })
    workspaces.forEach((w) => out.push(...w.windows.map(winRow)))
    for (const w of workspaces)
      w.tabs.forEach((t, i) => {
        const url = d.hub?.more ? t.url : undefined
        out.push({
          id: `tab:${w.id}:${t.title}`,
          tab: 'Chrome tabs',
          label: t.title,
          meta: `${t.site}, ${w.name}`,
          // Live, a saved tab has no window to focus.
          actions: d.live
            ? [
                { key: 'Enter', label: 'Go to its box', run: () => (hub.select(w.id), d.go('workspaces')) },
                { key: 'F', label: 'Forget', run: () => d.forgetTab(w.id, i), stay: true },
                ...(url
                  ? [
                      { key: 'O', label: 'Open', run: () => d.hub?.more?.openLink(url) },
                      { key: 'U', label: 'Copy link', run: () => (void navigator.clipboard?.writeText(url).catch(() => {}), d.doAct('Copied', '1 link')), stay: true },
                    ]
                  : []),
              ]
            : [
                { key: 'Enter', label: 'Focus', run: () => d.doAct('Went to', `tab ${t.title}`) },
                { key: 'C', label: 'Close', run: () => d.forgetTab(w.id, i), stay: true },
                { key: 'U', label: 'Copy link', run: () => (void navigator.clipboard?.writeText(`https://${t.site}`).catch(() => {}), d.doAct('Copied', `link to ${t.title}`)), stay: true },
              ],
        })
      })
    for (const t of hub.todos)
      out.push({
        id: `todo:${t.id}`,
        tab: 'To dos',
        label: t.text,
        meta: `${t.wsName}, ${t.done ? 'done' : dueText(t.when)}`,
        actions: [
          { key: 'Enter', label: t.done ? 'Reopen' : 'Done', run: () => d.toggleTodo(t.id), stay: true },
          { key: 'T', label: 'Today', run: () => hub.todoToday(t), off: t.when === 'Today' ? 'It is due today' : undefined, stay: true },
          { key: 'S', label: 'Start timer', run: () => hub.focusOn(t), off: t.done ? 'It is done' : undefined },
        ],
      })
    for (const m of hub.mail)
      out.push({
        id: `mail:${m.id}`,
        tab: 'Inbox',
        label: m.subject,
        meta: `${m.from}, ${m.age}`,
        actions: [
          { key: 'Enter', label: 'Read', run: () => (d.setMailFilter('all'), d.selectMail(m.id), v.mail.original && d.toggleOriginal(), d.go('inbox')) },
          { key: 'O', label: 'Original', run: () => (d.setMailFilter('all'), d.selectMail(m.id), !v.mail.original && d.toggleOriginal(), d.go('inbox')) },
        ],
      })
    for (const e of hub.events)
      out.push({
        id: `ev:${eventKey(e)}`,
        tab: 'Calendar',
        label: e.title,
        meta: `${DAY[e.day]} ${hour12(e.start)}`,
        actions: [{ key: 'Enter', label: 'Show in Calendar', run: () => (d.setCalView('week'), d.thisWeek(d.state.weekOffset), d.pickEvent(eventKey(e)), d.go('calendar')) }],
      })
    for (const n of hub.pages) out.push({ id: `note:${n.id}`, tab: 'Notes', label: n.title, meta: n.folder, actions: [{ key: 'Enter', label: 'Open in Notes', run: () => (hub.openPage(n.id), d.go('notes')) }] })
    for (const r of v.reviews.filter((x) => !x.reviewed))
      out.push({
        id: `prep:${r.problem}`,
        tab: 'Prep',
        label: r.problem,
        meta: `${r.pattern}, due ${r.due}`,
        actions: [
          ...(d.live && !(d.hub?.more && r.slug) ? [] : [{ key: 'Enter', label: 'Open', run: () => (d.live ? d.hub?.more?.openProblem(r.slug!) : d.doAct('Opened', `${r.problem} on LeetCode`)) }]),
          { key: d.live && !(d.hub?.more && r.slug) ? 'Enter' : 'L', label: 'Log an attempt', run: () => (d.setPrepUrl(''), hub.logAttempt(r.problem), d.go('prep')) },
        ],
      })
    const cmd = (label: string, meta: string, run: () => void) => out.push({ id: `cmd:${label}`, tab: 'Commands', label, meta, actions: [{ key: 'Enter', label: 'Run', run }] })
    for (const s of SCREENS) cmd(`Go to ${s.label}`, 'Page', go(s.id))
    for (const t of THEMES) cmd(`Theme ${t.label}`, 'Theme', () => c.set('theme', t.id))
    cmd('Sync mail and calendar', 'Google', d.syncMail)
    if (d.live) {
      cmd('Google Calendar', 'Opens the browser', () => visit('https://calendar.google.com'))
      const more = d.hub?.more
      if (more) cmd('Connect Google', 'Opens the sign-in', () => void more.connectGoogle())
      cmd('Sweep all Spaces', 'Refreshes the window list', () => (more ? more.sweep() : (post({ type: 'sweep' }), d.doAct('Sweeping', 'every Space for windows'))))
    } else {
      cmd('Connect Google', 'Opens the sign-in', () => d.doAct('Opened', 'the Google sign-in in Chrome'))
      cmd('Google Calendar', 'Opens Chrome', () => d.doAct('Opened', 'Google Calendar in Chrome'))
      cmd('Sweep all Spaces', 'Refreshes the window list', () => d.doAct('Swept', 'every Space for windows'))
      cmd('Open Waypoint', 'The full window', () => d.doAct('Opened', 'Waypoint'))
    }
    return out
    // `d`'s actions are stable; its view and state are what the rows read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, workspaces, hub.todos, hub.mail, hub.events, hub.pages, v.reviews, v.mail.original, d.state.weekOffset])

  const picking = !level && !tab && !q.trim()
  const shown = useMemo(() => {
    let text = q.trim().toLowerCase()
    let within = tab
    if (!level && !tab && /^lc(\s|$)/.test(text)) {
      within = 'Prep'
      text = text.slice(2).trim()
    }
    return rows.filter((r) => (level || !within || r.tab === within) && (!text || `${r.label} ${r.meta}`.toLowerCase().includes(text)))
  }, [rows, q, tab, level])
  const extra: Row[] = []
  const typed = q.trim()
  const lc = /^lc\s+(\S+)$/i.exec(typed)?.[1] ?? (tab === 'Prep' ? typed : '')
  if (!level && lc) extra.push({ id: 'add:lc', tab: 'Prep', label: `Log an attempt: ${lc}`, meta: 'Prep', actions: [{ key: 'Enter', label: 'Log an attempt', run: () => (d.setPrepUrl(lc), d.go('prep')) }] })
  if (!level && typed && (tab === 'To dos' || (!tab && shown.length === 0 && !lc))) extra.push({ id: 'add:todo', tab: 'To dos', label: `Add to do: ${typed}`, meta: 'New', actions: [{ key: 'Enter', label: 'Add to do', run: () => hub.addTodo(typed) }] })
  if (level?.kind === 'name' && typed)
    extra.push({
      id: 'name',
      tab: 'Workspaces',
      label: level.id ? `Rename to ${typed}` : `Make ${typed}`,
      meta: 'Box',
      actions: [{ key: 'Enter', label: level.id ? 'Rename' : 'New box', run: () => (level.id ? d.renameWorkspace(level.id, typed) : hub.addWorkspace(typed)) }],
    })
  const all = [...shown, ...extra]
  const loading = (['workspaces', 'todos', 'mail', 'week', 'notes', 'prep'] as const).some((g) => loadOf(d, g) === 'loading')
  const count = picking ? TABS.length : all.length
  const i = Math.min(at, Math.max(0, count - 1))
  const row = picking ? undefined : all[i]

  // The time from a key press to its results on screen.
  const typedAt = useRef(0)
  const [ms, setMs] = useState<number | null>(null)
  useEffect(() => {
    if (!typedAt.current) return
    const took = performance.now() - typedAt.current
    typedAt.current = 0
    const f = window.requestAnimationFrame(() => setMs(took))
    return () => window.cancelAnimationFrame(f)
  }, [q])
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [i, picking])

  const run = (a: Action | undefined) => {
    if (!a || a.off) return
    if (!a.stay) onClose()
    else setActing(false)
    a.run()
  }
  const pickTab = (t: Tab) => {
    setTab(t)
    setQ('')
    setAt(0)
  }
  const back = () => {
    if (acting) setActing(false)
    else if (q) setQ('')
    else if (level) enter(null)
    else if (tab) {
      setTab(null)
      setAt(0)
    } else onClose()
  }

  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    const k = e.key
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') {
      e.preventDefault()
      if (row) setActing(!acting)
      else onClose()
    } else if (k === 'Escape') back()
    else if (acting && row && k !== 'Enter' && k.length === 1) {
      e.preventDefault()
      run(row.actions.find((a) => a.key.toLowerCase() === k.toLowerCase()))
    } else if (k === 'ArrowDown' || k === 'ArrowUp' || (k === 'Tab' && picking && !e.shiftKey)) {
      e.preventDefault()
      if (k === 'Tab') pickTab(TABS[i])
      else if (count) setAt((i + (k === 'ArrowDown' ? 1 : -1) + count) % count)
    } else if (k === 'Enter') {
      if ((e.target as HTMLElement).tagName === 'BUTTON') return
      e.preventDefault()
      if (picking) pickTab(TABS[i])
      else run(row?.actions[0])
    } else if (k === 'Backspace' && !q && (level || tab)) {
      e.preventDefault()
      back()
    }
  }

  const crumbs = ['Search', tab, level?.kind === 'box' ? hub.workspaces.find((w) => w.id === level.id)?.name : level?.kind === 'move' ? `Move ${level.title}` : level?.kind === 'name' ? (level.id ? `Rename ${level.from}` : 'New box') : null].filter(Boolean)
  const up = v.status.find((s) => s.name === 'Backend')?.ok ?? true
  return (
    <div className="cm-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={onKey}>
      <div className="cm-switcher" role="dialog" aria-modal="true" aria-label="Search">
        <label className="cm-crumbs" htmlFor="cm-q">
          {crumbs.join(' / ')}
        </label>
        <input id="cm-q" ref={input} className="cm-input" value={q} onChange={(e) => {
            typedAt.current = performance.now()
            setQ(e.target.value)
            setAt(0)
            setActing(false)
          }} autoComplete="off" spellCheck={false} />
        <div className="cm-find">
          <ul className="cm-sw-list" role="listbox" aria-label={picking ? 'Tabs' : 'Results'} ref={list}>
            {picking
              ? TABS.map((t, k) => (
                  <li key={t} role="presentation">
                    <button type="button" role="option" aria-selected={k === i} className="cm-sw-row" onClick={() => pickTab(t)} onPointerMove={() => k !== i && setAt(k)}>
                      <span>{t}</span>
                      <span className="cm-soft">{rows.filter((r) => r.tab === t && r.id !== 'ws:new').length}</span>
                    </button>
                  </li>
                ))
              : all.map((r, k) => (
                  <li key={`${r.id}:${k}`} role="presentation">
                    {!tab && !level && r.tab !== all[k - 1]?.tab && <div className="cm-sw-head">{r.tab}</div>}
                    <button type="button" role="option" aria-selected={k === i} className="cm-sw-row" onClick={() => run(r.actions[0])} onPointerMove={() => k !== i && (setAt(k), setActing(false))}>
                      <span>{r.label}</span>
                      <span className="cm-soft">{r.meta}</span>
                    </button>
                  </li>
                ))}
            {!picking && !all.length && <li className="cm-empty">{level?.kind === 'name' ? 'Type a name' : loading ? 'Still loading' : 'Nothing found'}</li>}
          </ul>
          {row && (
            <div className={`cm-acts${acting ? ' cm-acting' : ''}`} role="group" aria-label={`Actions for ${row.label}`}>
              {row.actions.map((a) => (
                <button key={a.key} type="button" className="cm-act" disabled={!!a.off} onClick={() => run(a)}>
                  <span>
                    {a.label}
                    {a.off && <small>{a.off}</small>}
                  </span>
                  <kbd>{a.key}</kbd>
                </button>
              ))}
            </div>
          )}
        </div>
        <footer className="cm-find-foot">
          <span>{up ? `${count} ${picking ? 'tabs' : count === 1 ? 'result' : 'results'}${ms === null ? '' : `, ${ms.toFixed(0)} ms`}` : <b className="cm-bad">Backend down</b>}</span>
          <span>
            <kbd>Enter</kbd> {picking ? 'pick' : 'run'} <kbd>⌘K</kbd> actions <kbd>Esc</kbd> back
          </span>
        </footer>
      </div>
    </div>
  )
}
