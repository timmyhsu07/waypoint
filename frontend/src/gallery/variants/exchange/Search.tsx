// Terminal: Search. One field; pick a tab to look inside it, or type to search everything. The selected row's
// actions sit beside the list with their letters (Ctrl or Cmd K, then the letter), each the command it runs. Esc steps
// back one level at a time: actions, text, box, tab, closed.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { SCREENS } from '../../demo'
import { matching } from '../../kit/rank'
import { usePopupIn } from '../../kit/motion'
import type { Win } from '../../kit/hub'
import { STATUS_WORD } from '../../kit/rules'
import { dueText } from '../../kit/todo'
import { DAY } from '../../kit/rules'
import type { Ctx } from './ctx'
import { clock12, noteCmd, slug } from './helpers'
import { wait } from './ctx'
import { THEMES, THEME_IDS } from './themes'

const TABS = ['Workspaces', 'Windows', 'Chrome tabs', 'To dos', 'Inbox', 'Calendar', 'Notes', 'Prep', 'Commands'] as const
type Tab = (typeof TABS)[number]
/** `cmd` runs a command; `to` moves inside Search instead. */
type Action = { key: string; label: string; cmd?: string; to?: () => void; off?: string; stay?: boolean }
type Row = { id: string; tab: Tab; label: string; meta: string; actions: Action[] }
/** Where the search is: a box's windows, moving a window, or naming something. */
type Level = { kind: 'box'; id: string } | { kind: 'move'; cmd: string; title: string } | { kind: 'name'; id: string | null; from: string }

export function Search({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const { hub, tag } = ctx
  const { v, workspaces } = hub
  const live = ctx.d.live
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  usePopupIn(box)
  const list = useRef<HTMLUListElement>(null)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab | null>(null)
  const [level, setLevel] = useState<Level | null>(ctx.ui.box ? { kind: 'box', id: ctx.ui.box } : null)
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
    const winRow = (w: Win, ws: string, wsName: string, n: number): Row => {
      const ref = `${tag(ws)} ${n}`
      return {
        id: `win:${w.key}`,
        tab: 'Windows',
        label: `${w.title}, ${w.app}`,
        meta: `${wsName}, ${STATUS_WORD[w.status].toLowerCase()}${w.locked ? ', locked' : ''}`,
        actions:
          w.status === 'closed'
            ? [
                { key: 'Enter', label: 'Reopen', cmd: `win ${ref}` },
                { key: 'F', label: 'Forget', cmd: `forget ${ref}`, stay: true },
              ]
            : [
                { key: 'Enter', label: 'Focus', cmd: `win ${ref}` },
                { key: 'H', label: w.status === 'open' ? 'Hide' : 'Show', cmd: `${w.status === 'open' ? 'sleep' : 'wake'} ${ref}`, off: w.locked && w.status === 'open' ? 'It is locked' : undefined, stay: true },
                { key: 'C', label: 'Close', cmd: `close ${ref}`, off: w.locked ? 'It is locked' : undefined, stay: true },
                { key: 'L', label: w.locked ? 'Unlock' : 'Lock', cmd: `lock ${ref}`, stay: true },
                { key: 'M', label: 'Move to box', to: () => enter({ kind: 'move', cmd: `move ${ref}`, title: w.title }), stay: true },
              ],
      }
    }
    if (level?.kind === 'box') {
      const w = workspaces.find((x) => x.id === level.id)
      return w ? w.windows.map((x, i) => winRow(x, w.id, w.name, i + 1)) : []
    }
    if (level?.kind === 'move') return workspaces.map((w) => ({ id: `to:${w.id}`, tab: 'Workspaces', label: w.name, meta: `${w.windows.length} windows`, actions: [{ key: 'Enter', label: 'Move here', cmd: `${level.cmd} ${tag(w.id)}` }] }))
    if (level?.kind === 'name') return []
    const out: Row[] = []
    for (const w of workspaces) {
      const fixed = w.fixed ? `${w.name} is fixed` : undefined
      out.push({
        id: `ws:${w.id}`,
        tab: 'Workspaces',
        label: w.name,
        meta: `${w.word.toLowerCase()}, ${w.windows.length} windows`,
        actions: [
          { key: 'Enter', label: 'Open', to: () => enter({ kind: 'box', id: w.id }), stay: true },
          { key: 'G', label: 'Go to it', cmd: `ws ${tag(w.id)}` },
          { key: 'R', label: 'Rename', to: () => enter({ kind: 'name', id: w.id, from: w.name }, w.name), off: fixed, stay: true },
          { key: 'D', label: 'Delete', cmd: `delete ${tag(w.id)} --yes`, off: fixed, stay: true },
        ],
      })
    }
    out.push({ id: 'ws:new', tab: 'Workspaces', label: 'New box', meta: 'name it', actions: [{ key: 'Enter', label: 'New box', to: () => enter({ kind: 'name', id: null, from: '' }), stay: true }] })
    for (const w of workspaces) out.push(...w.windows.map((x, i) => winRow(x, w.id, w.name, i + 1)))
    for (const w of workspaces)
      w.tabs.forEach((t, i) => {
        const ref = `tab ${tag(w.id)} ${i + 1}`
        out.push({
          id: `tab:${w.id}:${i}`,
          tab: 'Chrome tabs',
          label: t.title,
          meta: `${t.site}, ${w.name}`,
          // Live, a saved tab opens in the browser; its full address is not copied.
          actions: live
            ? [
                t.url ? { key: 'Enter', label: 'Focus', cmd: ref } : { key: 'Enter', label: 'Show its workspace', cmd: `ws ${tag(w.id)}` },
                { key: 'F', label: 'Forget', cmd: `${ref} forget`, stay: true },
              ]
            : [
                { key: 'Enter', label: 'Focus', cmd: ref },
                { key: 'C', label: 'Close', cmd: `${ref} forget`, stay: true },
                { key: 'U', label: 'Copy link', cmd: `${ref} copy`, stay: true },
              ],
        })
      })
    for (const t of ctx.todos)
      out.push({
        id: `todo:${t.id}`,
        tab: 'To dos',
        label: t.text,
        meta: `${t.wsName}, ${t.done ? 'done' : dueText(t.when)}`,
        actions: [
          { key: 'Enter', label: t.done ? 'Reopen' : 'Done', cmd: `done ${t.n}`, stay: true },
          { key: 'T', label: 'Today', cmd: `due ${t.n} today`, off: t.when === 'Today' ? 'It is due today' : undefined, stay: true },
          { key: 'S', label: 'Start timer', cmd: `timer ${t.n}`, off: t.done ? 'It is done' : undefined },
        ],
      })
    hub.mail.forEach((m, i) =>
      out.push({
        id: `mail:${m.id}`,
        tab: 'Inbox',
        label: m.subject,
        meta: `${m.from}, ${m.age}`,
        actions: [
          { key: 'Enter', label: 'Read', cmd: `mail ${i + 1} clean` },
          { key: 'O', label: 'Original', cmd: `mail ${i + 1} original` },
        ],
      }),
    )
    hub.events.forEach((e, i) => out.push({ id: `ev:${i}`, tab: 'Calendar', label: e.title, meta: `${DAY[e.day]} ${clock12(e.start)}`, actions: [{ key: 'Enter', label: 'Show in Calendar', cmd: `event ${i + 1}` }] }))
    for (const n of hub.pages) out.push({ id: `note:${n.id}`, tab: 'Notes', label: n.title, meta: n.folder, actions: [{ key: 'Enter', label: 'Open in Notes', cmd: noteCmd(hub.pages, n.id) }] })
    for (const r of v.reviews.filter((x) => !x.reviewed))
      out.push({
        id: `prep:${r.problem}`,
        tab: 'Prep',
        label: r.problem,
        meta: `${r.pattern}, ${dueText(r.due)}`,
        actions: [
          { key: 'Enter', label: 'Open', cmd: `lc open ${slug(r.problem)}` },
          { key: 'L', label: 'Log an attempt', cmd: `lc review ${slug(r.problem)}` },
        ],
      })
    const cmd = (label: string, meta: string, c: string) => out.push({ id: `cmd:${c}`, tab: 'Commands', label, meta, actions: [{ key: 'Enter', label: 'Run', cmd: c }] })
    for (const s of SCREENS) cmd(`Go to ${s.label}`, 'page', s.id)
    for (const id of THEME_IDS) cmd(`${THEMES[id].label} theme`, 'theme', `theme ${id}`)
    cmd('Sync mail and calendar', 'Google', 'sync')
    cmd('Connect Google', 'opens the sign-in', 'connect')
    cmd('Google Calendar', live ? 'opens in the browser' : 'opens Chrome', 'gcal')
    cmd('Sweep all Spaces', 'refreshes the window list', 'sweep')
    if (!live) cmd('Open Waypoint', 'the full window', 'waypoint')
    return out
  }, [level, workspaces, ctx.todos, hub.mail, hub.events, hub.pages, v.reviews, tag, live])

  const picking = !level && !tab && !q.trim()
  const typed = q.trim()
  const shown = useMemo(() => {
    let text = q.trim().toLowerCase()
    let within = tab
    if (!level && !tab && /^lc(\s|$)/.test(text)) {
      within = 'Prep'
      text = text.slice(2).trim()
    }
    return matching(rows.filter((r) => level || !within || r.tab === within), text)
  }, [rows, q, tab, level])
  const extra: Row[] = []
  const lc = /^lc\s+(\S+)$/i.exec(typed)?.[1] ?? (tab === 'Prep' && shown.length === 0 ? typed : '')
  if (!level && lc) extra.push({ id: 'add:lc', tab: 'Prep', label: `Log an attempt: ${lc}`, meta: 'fills the field on Prep', actions: [{ key: 'Enter', label: 'Log an attempt', to: () => (ctx.d.setPrepUrl(lc), ctx.run('prep')) }] })
  if (!level && typed && (tab === 'To dos' || (!tab && shown.length === 0 && !lc))) extra.push({ id: 'add:todo', tab: 'To dos', label: `Add to do: ${typed}`, meta: 'new', actions: [{ key: 'Enter', label: 'Add to do', cmd: `add ${typed}` }] })
  if (level?.kind === 'name' && typed) extra.push({ id: 'name', tab: 'Workspaces', label: level.id ? `Rename to ${typed}` : `Make ${typed}`, meta: 'box', actions: [{ key: 'Enter', label: level.id ? 'Rename' : 'New box', cmd: level.id ? `rename ${tag(level.id)} ${typed}` : `new ${typed}` }] })
  const all = [...shown, ...extra]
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
    if (a.cmd) ctx.run(a.cmd)
    else a.to?.()
  }
  const pickTab = (t: Tab) => {
    setTab(t)
    setQ('')
    setAt(0)
    input.current?.focus()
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
    // The kit listens on the window for the same keys; Search answers them itself.
    e.nativeEvent.stopImmediatePropagation()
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

  const where = level?.kind === 'box' ? workspaces.find((w) => w.id === level.id)?.name : level?.kind === 'move' ? `move ${level.title}` : level?.kind === 'name' ? (level.id ? `rename ${level.from}` : 'new box') : null
  const up = v.status.find((s) => s.name === 'Backend')?.ok ?? true
  return (
    <div className="ex-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={onKey}>
      <div ref={box} className="ex-switch" role="dialog" aria-modal="true" aria-label="Search">
        <label>
          <span>{['find', tab?.toLowerCase(), where].filter(Boolean).join(' / ')}</span>
          <input
            ref={input}
            aria-label="Search"
            value={q}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              typedAt.current = performance.now()
              setQ(e.target.value)
              setAt(0)
              setActing(false)
            }}
          />
        </label>
        <div className="cols">
          <ul role="listbox" aria-label={picking ? 'Tabs' : 'Results'} ref={list}>
            {picking
              ? TABS.map((t, k) => (
                  <li key={t} role="presentation">
                    <button type="button" role="option" aria-selected={k === i} onClick={() => pickTab(t)} onPointerMove={() => k !== i && setAt(k)}>
                      <span>{t}</span>
                      <span className="m">{rows.filter((r) => r.tab === t && r.id !== 'ws:new').length}</span>
                    </button>
                  </li>
                ))
              : all.map((r, k) => (
                  <li key={`${r.id}:${k}`} role="presentation">
                    {!tab && !level && r.tab !== all[k - 1]?.tab && <div className="com">{r.tab}</div>}
                    <button type="button" role="option" aria-selected={k === i} onClick={() => run(r.actions[0])} onPointerMove={() => k !== i && (setAt(k), setActing(false))}>
                      <span>{r.label}</span>
                      <span className="m">{r.meta}</span>
                    </button>
                  </li>
                ))}
            {!picking && !all.length && <li className="com">{level?.kind === 'name' ? 'Type a name' : (wait(ctx, 'workspaces', 'todos', 'mail', 'week', 'notes', 'prep') ?? 'Nothing found')}</li>}
          </ul>
          {row && (
            <div className="acts" data-on={acting || undefined} role="group" aria-label={`Actions for ${row.label}`}>
              {row.actions.map((a) => (
                <button key={a.key} type="button" disabled={!!a.off} onClick={() => run(a)}>
                  <kbd>{a.key}</kbd>
                  <span>
                    {a.label}
                    <small className="com">{a.off ?? a.cmd ?? ''}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <footer className="com">
          <span>{up ? `${count} ${picking ? 'tabs' : count === 1 ? 'result' : 'results'}${ms === null ? '' : `, ${ms.toFixed(0)} ms`}` : <b className="hot">BACKEND DOWN</b>}</span>
          <span>
            <kbd>Enter</kbd> {picking ? 'pick' : 'run'} <kbd>⌘K</kbd> actions <kbd>Esc</kbd> back
          </span>
        </footer>
      </div>
    </div>
  )
}
