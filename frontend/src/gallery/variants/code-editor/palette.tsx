// Code editor direction: the Search palette (Cmd or Ctrl K). A quick-open box for every kind of thing: pick a
// tab with Tab and the arrows (workspaces, windows, chrome tabs, to dos, inbox, calendar, notes, prep, commands)
// or type to search all of them; Enter runs a row's first action; Cmd-K shows the row's actions with their
// letters (a disabled one says why); Esc steps back one level; ">" still takes a terminal command.

import { eventKey } from '../../demo'
import { matching } from '../../kit/rank'
import { usePopupIn } from '../../kit/motion'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { parseTask } from '../../../tasks/parse'
import type { Screen } from '../../demo'
import type { WorkspaceId } from '../../sample'
import type { Demo } from '../../useDemo'
import { boxesOf } from './commands'
import { lc, nowOf, winRows, winWord, type Ctx, type Extra } from './lib'
import { COMMANDS, parseCommand } from './terminal'
import { THEME_IDS } from './themes'
import { openSync } from '../../kit/sync'

export type Act = { key: string; label: string; run: () => void; off?: string }
export type Row = { id: string; tab: string; glyph: string; label: string; meta: string; acts: Act[]; sub?: () => void }

export const PAL_TABS = [
  { id: 'workspaces', label: 'Workspaces' }, { id: 'windows', label: 'Windows' }, { id: 'tabs', label: 'Chrome tabs' },
  { id: 'todos', label: 'To dos' }, { id: 'inbox', label: 'Inbox' }, { id: 'calendar', label: 'Calendar' },
  { id: 'notes', label: 'Notes' }, { id: 'prep', label: 'Prep' }, { id: 'commands', label: 'Commands' },
] as const

const GLYPH: Record<string, string> = { workspaces: '◧', windows: '▭', tabs: '⊡', todos: '☐', inbox: '✉', calendar: '◇', notes: '¶', prep: 'λ', commands: '›' }

export type PalEnv = {
  d: Demo
  ctx: Ctx
  px: (p: Partial<Extra>) => void
  go: (s: Screen) => void
  openWs: (i: number) => void
  openExtra: (id: string) => void
  openNote: (id: string) => void
  setTheme: (id: string) => void
  runText: (t: string, prefillOnly?: boolean) => void
  box: WorkspaceId | null
}

type Level = { kind: 'list' } | { kind: 'box'; id: string } | { kind: 'move'; row: Row; win: { ws: WorkspaceId; i: number } } | { kind: 'rename'; id: string } | { kind: 'new' }

const slugOf = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function buildRows(env: PalEnv, close: () => void, setLevel: (l: Level) => void): Row[] {
  const { d, ctx, px } = env
  const x = ctx.ui.x
  const v = d.view
  const data = d.state.data
  const run = (f: () => void) => () => {
    f()
    close()
  }
  const out: Row[] = []
  // workspaces
  for (const w of v.workspaceList) {
    const fixed = w.fixed
    const idx = data.workspaces.findIndex((y) => y.id === w.id)
    const n = idx >= 0 ? winRows(ctx, w.id as WorkspaceId).length : 0
    out.push({
      id: `ws:${w.id}`, tab: 'workspaces', glyph: GLYPH.workspaces, label: w.name, meta: `${w.word.toLowerCase()} · ${n} windows`,
      acts: [
        { key: '↵', label: 'Open', run: () => setLevel({ kind: 'box', id: w.id }) },
        { key: 'g', label: 'Go to its file', run: run(() => (idx >= 0 ? env.openWs(idx) : env.openExtra(w.id))) },
        { key: 'r', label: 'Rename', run: () => setLevel({ kind: 'rename', id: w.id }), off: fixed ? 'fixed workspace' : undefined },
        { key: 'd', label: 'Delete', run: run(() => d.deleteWorkspace(w.id)), off: fixed ? 'fixed workspace' : undefined },
        { key: 'n', label: 'New box', run: () => setLevel({ kind: 'new' }) },
      ],
    })
  }
  out.push({ id: 'ws:new', tab: 'workspaces', glyph: '+', label: 'New box', meta: 'name it, then Enter', acts: [{ key: '↵', label: 'New box', run: () => setLevel({ kind: 'new' }) }] })
  // windows
  for (const w of data.workspaces) {
    for (const r of winRows(ctx, w.id)) {
      const k = `${r.ws}:${r.i}`
      const closed = r.status === 'CLOSED'
      const here = ctx.view.workspaces.find((y) => y.id === r.ws)?.windows[r.i]
      const row: Row = {
        id: `win:${k}`, tab: 'windows', glyph: GLYPH.windows, label: `${r.app} ${r.title}`, meta: `${lc(r.status)} · space ${r.space ?? '—'} · ${w.name}${r.locked ? ' · locked' : ''}`,
        acts: closed
          ? [
              { key: '↵', label: 'Reopen', run: run(() => { px({ closedWin: { ...x.closedWin, [k]: false } }); d.doAct('Reopened', `${r.app} window`) }) },
              { key: 'f', label: 'Forget', run: run(() => { px({ closedWin: { ...x.closedWin, [k]: false }, movedWin: { ...x.movedWin } }); d.doAct('Forgot', `${r.app} window`) }) },
            ]
          : [
              { key: '↵', label: 'Focus', run: run(() => d.doAct('Focused', `${r.app} window`)) },
              { key: 'h', label: 'Hide', run: run(() => { if (here?.mode === 'live') d.flipWindow(r.ws, r.i); else d.doAct('Hid', `${r.app} window`) }), off: r.locked ? 'locked' : undefined },
              { key: 'c', label: 'Close', run: run(() => { px({ closedWin: { ...x.closedWin, [k]: true } }); d.doAct('Closed', `${r.app} window`) }), off: r.locked ? 'locked' : undefined },
              { key: 'l', label: r.locked ? 'Unlock' : 'Lock', run: run(() => { px({ lockedWin: { ...x.lockedWin, [k]: !r.locked } }); d.doAct(r.locked ? 'Unlocked' : 'Locked', `${r.app} window`) }) },
              { key: 'm', label: 'Move to box', run: () => undefined },
            ],
      }
      const hub = ctx.hub
      const hw = hub?.workspaces.find((y) => y.id === r.ws)?.windows.find((y) => y.key === String(r.i))
      if (hub && hw) {
        const off = r.locked ? 'locked' : undefined
        const lock: Act = { key: 'l', label: r.locked ? 'Unlock' : 'Lock', run: run(() => hub.lockWindow(hw)) }
        const move: Act = { key: 'm', label: 'Move to box', run: () => undefined }
        row.meta = `${winWord(ctx, r)} · ${w.name}${r.locked ? ' · locked' : ''}`
        row.acts = closed
          ? [{ key: '↵', label: 'Reopen', run: run(() => hub.openWindow(hw)) }, { key: 'f', label: 'Forget', run: run(() => hub.forgetWindow(hw)), off }, lock, move]
          : [
              { key: '↵', label: r.status === 'OPEN' ? 'Go to' : 'Show', run: run(() => hub.openWindow(hw)) },
              { key: 'h', label: r.status === 'OPEN' ? 'Hide' : 'Show', run: run(() => hub.flip(hw)), off: r.status === 'OPEN' ? off : undefined },
              { key: 'c', label: 'Close', run: run(() => hub.closeWindow(hw)), off },
              lock, move,
            ]
      } else if (d.live) {
        row.meta = `${lc(r.status)} · ${w.name}`
        row.acts = [{ key: '↵', label: here?.mode === 'live' ? 'Hide' : 'Show', run: run(() => d.flipWindow(r.ws, r.i)) }]
      }
      const mv = row.acts.find((a) => a.key === 'm')
      if (mv) mv.run = () => setLevel({ kind: 'move', row, win: { ws: r.ws, i: r.i } })
      out.push(row)
    }
  }
  // chrome tabs
  if (!d.live || ctx.hub) for (const [id, tabs] of Object.entries(d.state.wsTabs)) {
    const name = v.workspaceList.find((y) => y.id === id)?.name ?? id
    tabs.forEach((t, i) => {
      out.push({
        id: `tab:${id}:${i}`, tab: 'tabs', glyph: GLYPH.tabs, label: t.title, meta: `${t.site} · ${name}`,
        acts: ctx.hub
          ? [
              { key: '↵', label: 'Open', run: run(() => d.hub?.more?.openLink(t.url)), off: t.url ? undefined : 'no link saved' },
              { key: 'f', label: 'Forget', run: run(() => d.forgetTab(id, i)) },
            ]
          : [
              { key: '↵', label: 'Focus', run: run(() => d.doAct('Focused', 'a Chrome tab')) },
              { key: 'c', label: 'Close', run: run(() => d.doAct('Closed', 'a Chrome tab')) },
              { key: 'u', label: 'Copy link', run: run(() => d.doAct('Copied', 'a tab link')) },
            ],
      })
    })
  }
  // to dos
  for (const t of v.todos) {
    out.push({
      id: `todo:${t.id}`, tab: 'todos', glyph: GLYPH.todos, label: t.text, meta: `${lc(t.when)} · ${t.length || 'no length'} · #${t.ws}${t.done ? ' · done' : ''}`,
      acts: [
        { key: '↵', label: t.done ? 'Reopen' : 'Done', run: run(() => d.toggleTodo(t.id)) },
        ...d.live && !ctx.hub ? [] : [{ key: 't', label: 'Today', run: run(() => (ctx.hub ? ctx.hub.todoToday(t) : d.doAct('Moved', 'a to do to today'))), off: t.done ? 'already done' : t.when === 'Today' ? 'already today' : undefined }],
        { key: 's', label: 'Start timer', run: run(() => d.startTodo(t.id)), off: t.done ? 'already done' : undefined },
      ],
    })
  }
  // inbox
  for (const m of data.mail) {
    out.push({
      id: `mail:${m.id}`, tab: 'inbox', glyph: GLYPH.inbox, label: m.subject, meta: `${m.from} · ${m.age}`,
      acts: [
        { key: '↵', label: 'Read', run: run(() => { d.setMailFilter('all'); d.selectMail(m.id); env.go('inbox') }) },
        ...d.live ? [] : [{ key: 'o', label: 'Original', run: run(() => { d.setMailFilter('all'); d.selectMail(m.id); if (!v.mail.original) d.toggleOriginal(); env.go('inbox') }) }],
      ],
    })
  }
  // calendar
  for (const e of data.week) {
    out.push({
      id: `ev:${eventKey(e)}`, tab: 'calendar', glyph: GLYPH.calendar, label: e.title, meta: `${lc(data.weekDays[e.day] ?? '')} · ${e.kind}`,
      acts: [{ key: '↵', label: 'Show in Calendar', run: run(() => { d.pickEvent(eventKey(e)); env.go('calendar') }) }],
    })
  }
  // notes
  for (const n of ctx.hub ? ctx.hub.pages : [...data.notes, ...x.pages.map((p) => ({ id: p.id, title: p.title, folder: 'New', edited: 'now' }))]) {
    if (x.goneNotes[n.id]) continue
    out.push({ id: `note:${n.id}`, tab: 'notes', glyph: GLYPH.notes, label: n.title, meta: `${n.folder} · ${n.edited}`, acts: [{ key: '↵', label: 'Open in Notes', run: run(() => env.openNote(n.id)) }, { key: 'o', label: 'Open in Notes', run: run(() => env.openNote(n.id)) }] })
  }
  // prep
  for (const r of v.reviews) {
    out.push({
      id: `prep:${r.problem}`, tab: 'prep', glyph: GLYPH.prep, label: r.problem, meta: `${lc(r.due)} · ${lc(r.pattern)} · lc`,
      acts: [
        ...d.live ? [] : [{ key: '↵', label: 'Open', run: run(() => d.doAct('Opened', 'a problem on LeetCode')) }],
        { key: 'l', label: 'Log an attempt', run: run(() => { d.setPrepUrl(slugOf(r.problem)); env.go('prep') }) },
      ],
    })
  }
  // commands
  const cmd = (label: string, meta: string, f: () => void) => out.push({ id: `cmd:${label}`, tab: 'commands', glyph: GLYPH.commands, label, meta, acts: [{ key: '↵', label, run: run(f) }] })
  for (const p of ['map', 'today', 'workspaces', 'notes', 'inbox', 'calendar', 'prep', 'models'] as Screen[]) cmd(`Open ${p[0].toUpperCase()}${p.slice(1)}`, 'page', () => env.go(p))
  for (const t of THEME_IDS) cmd(`Theme ${t[0].toUpperCase()}${t.slice(1).replace('-', ' ')}`, 'theme', () => env.setTheme(t))
  cmd('Sync mail and calendar', 'now', () => (openSync(), d.syncMail()))
  const more = ctx.hub ? d.hub?.more : undefined
  if (more) {
    cmd('Connect Google', 'sign in, read only', () => void more.connectGoogle())
    cmd('Google Calendar', 'opens Chrome', () => more.openLink('https://calendar.google.com/'))
    cmd('Sweep all Spaces', 'refresh the window list', () => more.sweep())
  }
  if (d.live) return out
  cmd('Connect Google', 'sign in, read only', () => d.doAct('Opened', 'Google sign-in in the browser'))
  cmd('Google Calendar', 'opens Chrome', () => d.doAct('Opened', 'Google Calendar in Chrome'))
  cmd('Sweep all Spaces', 'refresh the window list', () => d.doAct('Swept', 'every Space'))
  cmd('Open Waypoint (popup)', 'the hotkey popup', () => d.doAct('Opened', 'Waypoint'))
  return out
}

export function Palette({ env, init }: { env: PalEnv; init?: WorkspaceId | null }) {
  const { d } = env
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  usePopupIn(box)
  const list = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<number | null>(null)
  const [sel, setSel] = useState(0)
  const [acts, setActs] = useState(false)
  const [ai, setAi] = useState(0)
  const [level, setLevel] = useState<Level>(init ? { kind: 'box', id: init } : { kind: 'list' })
  const [text, setText] = useState('')
  const [ci, setCi] = useState(0)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => prev?.focus?.()
  }, [])
  const close = () => d.closeSwitcher()
  const all = useMemo(() => buildRows(env, close, setLevel), [env.ctx.state, env.ctx.ui.x, env.ctx.hub?.pages]) // eslint-disable-line react-hooks/exhaustive-deps
  const cmdMode = q.startsWith('>')
  const cq = q.slice(1).trim().toLowerCase()
  const cmds = cmdMode ? COMMANDS.filter((c) => !cq || `${c.cmd} ${c.about}`.toLowerCase().includes(cq) || cq.startsWith(c.cmd.split(' ')[0])) : []
  const cAt = Math.min(ci, Math.max(0, cmds.length - 1))
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0
  const needle = q.trim().toLowerCase()
  const lcRow = /^lc\s+(.+)$/i.exec(q.trim())
  const typedAdd = (() => {
    if (!needle || cmdMode || (tab !== null && PAL_TABS[tab].id !== 'todos' && tab !== null)) return null
    const p = parseTask(q.trim(), boxesOf(d.state.data), nowOf(d.state.data).iso)
    return p.ok ? q.trim() : null
  })()
  const rows = useMemo<Row[]>(() => {
    const tabId = tab === null ? null : PAL_TABS[tab].id
    if (level.kind === 'box') {
      const w = env.ctx.view.workspaceList.find((y) => y.id === level.id)
      const wins = all.filter((r) => r.tab === 'windows' && r.id.startsWith(`win:`) && winRows(env.ctx, level.id as WorkspaceId).some((y) => `win:${y.ws}:${y.i}` === r.id))
      return wins.filter((r) => !needle || `${r.label} ${r.meta}`.toLowerCase().includes(needle)).concat(w ? [] : [])
    }
    if (level.kind === 'move') {
      return env.ctx.view.workspaceList.filter((w) => !needle || w.name.toLowerCase().includes(needle)).map((w) => ({
        id: `mv:${w.id}`, tab: 'workspaces', glyph: '◧', label: w.name, meta: 'move the window here', acts: [{
          key: '↵', label: 'Move to box', run: () => {
            const k = `${level.win.ws}:${level.win.i}`
            if (env.ctx.hub) env.ctx.hub.fileWindow(String(level.win.i), w.id)
            else {
              env.px({ movedWin: { ...env.ctx.ui.x.movedWin, [k]: w.id as WorkspaceId } })
              d.doAct('Moved', `a window to ${w.name}`)
            }
            close()
          },
        }],
      }))
    }
    let pool = all.filter((r) => tabId === null || r.tab === tabId)
    if (needle && !cmdMode) pool = matching(pool, needle)
    else if (tabId === null) {
      const seen: Record<string, number> = {}
      pool = pool.filter((r) => (seen[r.tab] = (seen[r.tab] ?? 0) + 1) <= 3)
    }
    if (lcRow) {
      const slug = slugOf(lcRow[1])
      pool = [{ id: 'lc:log', tab: 'prep', glyph: GLYPH.prep, label: `Log an attempt: ${slug}`, meta: 'lc', acts: [{ key: '↵', label: 'Log an attempt', run: () => { d.setPrepUrl(slug); env.go('prep'); close() } }] }, ...pool]
    }
    pool = pool.slice(0, 40)
    // After every match, so Enter on a window's name goes to the window.
    if (typedAdd) pool = [...pool, { id: 'add', tab: 'todos', glyph: '+', label: `Add to do: ${typedAdd}`, meta: 'from the typed line', acts: [{ key: '↵', label: 'Add to do', run: () => { d.addTodo(typedAdd); close() } }] }]
    return pool
  }, [all, tab, needle, level, cmdMode, lcRow?.[1], typedAdd]) // eslint-disable-line react-hooks/exhaustive-deps
  const ms = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - t0))
  const at = Math.min(sel, Math.max(0, rows.length - 1))
  const row = rows[at]
  useEffect(() => {
    list.current?.querySelector('.pal-row.on')?.scrollIntoView({ block: 'nearest' })
  }, [at, cAt])

  const runCmd = (i: number) => {
    const typed = q.slice(1).trim()
    const parsed = parseCommand(typed, d.state.data)
    close()
    if (typed && parsed.kind !== 'error' && parsed.kind !== 'empty') return env.runText(typed)
    const c = cmds[i]
    if (!c) return env.runText(typed, true)
    const t = c.run ?? c.cmd
    env.runText(t, t.endsWith(' ') || t.includes('<'))
  }
  const back = () => {
    if (acts) return setActs(false)
    if (level.kind !== 'list') return setLevel({ kind: 'list' })
    if (tab !== null) {
      setTab(null)
      return setSel(0)
    }
    close()
  }
  const submitText = () => {
    const t = text.trim()
    if (level.kind === 'new' && t) {
      d.addWorkspace(t)
      return close()
    }
    if (level.kind === 'rename' && t) {
      d.renameWorkspace(level.id, t)
      return close()
    }
  }
  const onKey = (e: React.KeyboardEvent) => {
    const stop = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      stop()
      if (row && level.kind !== 'new' && level.kind !== 'rename') {
        setActs((o) => !o)
        setAi(0)
      }
      return
    }
    if (e.key === 'Escape') {
      stop()
      return back()
    }
    if (level.kind === 'new' || level.kind === 'rename') {
      if (e.key === 'Enter') {
        stop()
        submitText()
      }
      return
    }
    if (cmdMode) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        stop()
        const k = cmds.length || 1
        setCi((cAt + (e.key === 'ArrowDown' ? 1 : -1) + k) % k)
      } else if (e.key === 'Enter') {
        stop()
        runCmd(cAt)
      }
      return
    }
    if (acts && row) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        stop()
        setAi((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + row.acts.length) % row.acts.length)
      } else if (e.key === 'Enter') {
        stop()
        const a = row.acts[ai]
        if (a && !a.off) a.run()
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
        stop()
        const a = row.acts.find((y) => y.key === e.key.toLowerCase())
        if (a && !a.off) a.run()
      }
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      stop()
      if (rows.length) setSel((at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length)
    } else if (e.key === 'Tab' && level.kind === 'list') {
      stop()
      const n = PAL_TABS.length
      setTab((t) => (e.shiftKey ? (t === null || t === 0 ? null : t - 1) : t === null ? 0 : t === n - 1 ? null : t + 1))
      setSel(0)
    } else if (e.key === 'Backspace' && !q && tab !== null) {
      stop()
      setTab(null)
      setSel(0)
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      stop()
      const a = row?.acts[0]
      if (a && !a.off) a.run()
    }
  }
  const crumbs = [
    'search',
    ...(tab !== null && level.kind === 'list' ? [PAL_TABS[tab].label.toLowerCase()] : []),
    ...(level.kind === 'box' ? [lc(env.ctx.view.workspaceList.find((w) => w.id === level.id)?.name ?? level.id)] : []),
    ...(level.kind === 'move' ? ['move', 'pick a box'] : []),
    ...(level.kind === 'rename' ? ['rename'] : []),
    ...(level.kind === 'new' ? ['new box'] : []),
    ...(acts ? ['actions'] : []),
  ]
  const down = env.ctx.ui.x.down
  const prompt = level.kind === 'new' ? 'name the box, then Enter' : level.kind === 'rename' ? 'new name, then Enter' : 'search everything, or Tab to pick one kind'
  return (
    <>
      <div className="pal-dim" aria-hidden="true" onClick={close} />
      <div ref={box} className="pal chrome" role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKey}>
        <div className="pal-crumb" aria-label="Where you are">
          {crumbs.map((c, i) => <Fragment key={i}>{i > 0 && <span className="sep"> › </span>}<span className={i === crumbs.length - 1 ? 'cur' : ''}>{c}</span></Fragment>)}
        </div>
        <label className="pal-in">
          <span className="c-br">{cmdMode ? '❯' : '>'}</span>
          <input ref={input} value={level.kind === 'new' || level.kind === 'rename' ? text : q} spellCheck={false}
            aria-label="Search pages, workspaces, windows, tabs, to dos, mail; type > for commands" placeholder={prompt}
            onChange={(e) => {
              if (level.kind === 'new' || level.kind === 'rename') return setText(e.target.value)
              setQ(e.target.value)
              setSel(0)
              setCi(0)
              setActs(false)
            }} />
          <span className="c-dim">esc</span>
        </label>
        {level.kind === 'list' && !cmdMode && (
          <div className="pal-tabs" role="tablist" aria-label="Kinds">
            <button type="button" role="tab" aria-selected={tab === null} className={tab === null ? 'on' : ''} onClick={() => { setTab(null); setSel(0) }}>all</button>
            {PAL_TABS.map((t, i) => (
              <button type="button" key={t.id} role="tab" aria-selected={tab === i} className={tab === i ? 'on' : ''} onClick={() => { setTab(i); setSel(0); input.current?.focus() }}>{t.label.toLowerCase()}</button>
            ))}
          </div>
        )}
        <div className="pal-list" ref={list}>
          {cmdMode ? (
            <>
              <div className="pal-g">commands, the same as in the terminal</div>
              {cmds.map((c, i) => (
                <button type="button" key={c.cmd} className={`pal-row${i === cAt ? ' on' : ''}`} aria-current={i === cAt || undefined} onClick={() => runCmd(i)}>
                  <span><span className="pk">›</span>{c.cmd}</span>
                  <span className="pm">{c.about}</span>
                </button>
              ))}
              {!cmds.length && <div className="pal-g">no command matches. enter runs it in the terminal</div>}
            </>
          ) : level.kind === 'new' || level.kind === 'rename' ? (
            <div className="pal-g">{level.kind === 'new' ? 'a new box starts empty: save tabs into it from its file' : 'rename it, then Enter. Esc goes back'}</div>
          ) : (
            <>
              {rows.map((r, i) => (
                <Fragment key={r.id}>
                  {(i === 0 || rows[i - 1].tab !== r.tab) && tab === null && level.kind === 'list' && <div className="pal-g">{PAL_TABS.find((t) => t.id === r.tab)?.label.toLowerCase()}</div>}
                  <button type="button" className={`pal-row${i === at ? ' on' : ''}`} aria-current={i === at || undefined} onClick={() => { setSel(i); if (r.acts[0] && !r.acts[0].off) r.acts[0].run() }}>
                    <span><span className="pk" aria-hidden="true">{r.glyph}</span>{r.label}</span>
                    <span className="pm">{r.meta}</span>
                  </button>
                </Fragment>
              ))}
              {!rows.length && <div className="pal-g">{down ? 'nothing loaded' : 'no match'}</div>}
            </>
          )}
        </div>
        {acts && row && (
          <div className="pal-acts" role="menu" aria-label={`Actions for ${row.label}`}>
            {row.acts.map((a, i) => (
              <button type="button" role="menuitem" key={`${a.key}${a.label}`} disabled={!!a.off} className={`pal-act${i === ai ? ' on' : ''}`} onClick={() => !a.off && a.run()}>
                <span className="pk">[{a.key}]</span> {a.label}{a.off ? <span className="c-dim"> · {a.off}</span> : null}
              </button>
            ))}
          </div>
        )}
        <div className="pal-ft">
          <span>↑↓ move</span>
          <span>tab pick kind</span>
          <span>↵ {acts ? 'run' : 'first action'}</span>
          <span>⌘k actions</span>
          <span>esc back</span>
          <span className="sp" />
          {down ? <span className="c-hot">BACKEND DOWN</span> : <span>{cmdMode ? `${cmds.length} commands` : `${rows.length} results · ${ms} ms`}</span>}
        </div>
      </div>
    </>
  )
}
