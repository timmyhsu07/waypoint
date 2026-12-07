import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  closeWorkspace,
  createNode,
  createTask,
  fileFrontWindow,
  getTasks,
  getWindows,
  getWorkspaceItems,
  getWorkspaces,
  openWorkspace,
  removeWorkspaceItem,
  saveWorkspaceTabs,
  setParkMode,
  updateTask,
  type Task,
  type WindowRow,
  type Workspace,
  type WorkspaceItem,
} from '../api'
import { isoDate } from '../calendar/week'
import { inField, isComposing } from '../keys'
import { openUrl, post } from '../shell'
import { DueLine } from '../tasks/DueLine'
import { taskMeta } from '../tasks/labels'
import { parseTask } from '../tasks/parse'
import { modeLabel } from '../map/boxes'
import { mailTime } from '../time'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { afterClose, afterOpen, groups, host, nextPark, parkLabel } from '../workspaces/labels'
import { Pipeline } from './Pipeline'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './workspaces.css'

type Props = {
  /** Workspaces is the page shown and the palette is closed, so its keys are live. */
  active: boolean
  /** Changes on each show of Waypoint, so the lists reload. */
  shown: number
}

type Detail = { box: number; items: WorkspaceItem[]; tasks: Task[]; windows: WindowRow[] }

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function say(text: string): void {
  emit({ type: 'status', text })
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** Enter runs onEnter, Esc runs onEsc; nothing while an input method is composing. */
function keys(onEnter: () => void, onEsc: () => void) {
  return (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e.nativeEvent)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      onEnter()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      onEsc()
    }
  }
}

/**
 * L1-L4, L10: each box on the Map as a workspace. Save its Chrome window's tabs, open them with its Closed
 * windows in one click, close it with a "where I left off" note and a park mode per tab (Close, Sleep, Keep
 * live), and file the window used last into it. Plain code, zero tokens.
 */
export default function Workspaces({ active, shown }: Props) {
  const now = useNow()
  const today = isoDate(now)
  const [spaces, setSpaces] = useState<Workspace[] | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [loaded, setLoaded] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [filter, setFilter] = useState('')
  const [newName, setNewName] = useState('')
  const [closing, setClosing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const todoRef = useRef<HTMLInputElement>(null)

  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let live = true
    getWorkspaces()
      .then((ws) => {
        if (!live) return
        setSpaces(ws)
        setError(null)
        setSel((cur) => (cur !== null && ws.some((w) => w.id === cur) ? cur : (ws[0]?.id ?? null)))
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [shown, version])

  useEffect(() => {
    if (sel === null) return
    let live = true
    Promise.all([getWorkspaceItems(sel), getTasks('open'), getWindows()])
      .then(([items, tasks, windows]) => {
        if (!live) return
        setLoaded({
          box: sel,
          items,
          tasks: tasks.filter((t) => t.node_id === sel),
          windows: windows.filter((w) => w.node_id === sel),
        })
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [sel, shown, version])

  // A page event with a box (the switcher, the Map) selects that box.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type === 'page' && ev.page === 'workspaces' && ev.box !== undefined) setSel(ev.box)
      }),
    [],
  )

  // A focuses the to-do field (not while typing in a field).
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e) || inField(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        todoRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const cur = spaces?.find((w) => w.id === sel) ?? null
  const detail = loaded !== null && loaded.box === sel ? loaded : null
  const shownSpaces = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return (spaces ?? []).filter((w) => w.name.toLowerCase().includes(q))
  }, [spaces, filter])

  const act = useCallback(
    <T,>(p: Promise<T>, done: (r: T) => string) => {
      p.then((r) => {
        say(done(r))
        refresh()
      }).catch((e: unknown) => say(errorText(e)))
    },
    [refresh],
  )

  const openAll = useCallback(() => {
    if (cur === null) return
    act(openWorkspace(cur.id), (r) => {
      for (const m of afterOpen(r)) post(m)
      const parts = [r.window_id !== null && r.opened + r.reused === 0 ? 'Chrome window focused' : '']
      if (r.opened + r.reused > 0) parts.push(`Opened ${plural(r.opened + r.reused, 'tab')}`)
      if (r.reopen.length > 0) parts.push(`reopened ${plural(r.reopen.length, 'window')}`)
      const did = parts.filter((s) => s !== '').join(', ') || 'Nothing to open'
      return r.note ? `${did} · Left off: ${r.note}` : did
    })
  }, [cur, act])

  const closeAll = useCallback(() => {
    if (cur === null || closing === null) return
    act(closeWorkspace(cur.id, closing), (r) => {
      for (const m of afterClose(r)) post(m)
      setClosing(null)
      const tabs = [
        r.closed ? `${r.closed} closed` : '',
        r.slept ? `${r.slept} asleep` : '',
        r.live ? `${r.live} kept live` : '',
      ].filter((s) => s !== '')
      const parts = [
        tabs.length ? `Tabs: ${tabs.join(', ')}` : '',
        r.close_wids.length ? plural(r.close_wids.length, 'window') + ' closed' : '',
      ]
      return `Closed ${cur.name}` + (parts.some((s) => s) ? ` · ${parts.filter((s) => s).join(' · ')}` : '')
    })
  }, [cur, closing, act])

  const addBox = useCallback(() => {
    const name = newName.trim()
    if (!name) return
    createNode(name)
      .then((n) => {
        setNewName('')
        setSel(n.id)
        say(`Made ${n.name}`)
        refresh()
      })
      .catch((e: unknown) => say(errorText(e)))
  }, [newName, refresh])

  const addTodo = useCallback(() => {
    if (cur === null || !spaces) return
    const r = parseTask(draft, spaces, today)
    if (!r.ok) return say(r.error)
    act(createTask({ ...r.task, node_id: r.task.node_id ?? cur.id }), () => {
      setDraft('')
      emit({ type: 'tasks' })
      return 'Added to do'
    })
  }, [cur, spaces, draft, today, act])

  const items = detail?.items ?? []
  // G1: the box named Internships shows the application pipeline first; the sections after it move down one.
  const pipeline = cur !== null && cur.name.trim().toLowerCase() === 'internships'
  const ix = (n: number) => String(n + (pipeline ? 1 : 0)).padStart(2, '0')
  const lastOpened = cur?.last_opened_ms ?? null
  const lastClosed = cur?.last_closed_ms ?? null

  return (
    <>
      <div className="pane" style={{ flex: '0 0 360px' }}>
        <SectionHead ix="01" title="Workspaces" meta={spaces ? String(spaces.length) : undefined} />
        <label className="todo-add ws-filter">
          <span className="v">&gt;</span>
          <input
            value={filter}
            placeholder="Filter"
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={keys(
              () => {},
              () => setFilter(''),
            )}
            aria-label="Filter workspaces"
          />
        </label>
        <div className="sb ws-scroll">
          <div className="tr ws-list ws-head k">
            <span>Name</span>
            <span>Win</span>
            <span>To do</span>
            <span>Tabs</span>
            <span>State</span>
          </div>
          {shownSpaces.map((w) => (
            <button key={w.id} className={w.id === sel ? 'tr ws-list on' : 'tr ws-list'} onClick={() => setSel(w.id)}>
              <span className="ws-name">{w.name}</span>
              <span className="k">{w.open + w.closed}</span>
              <span className="k">{w.todos}</span>
              <span className="k">{w.tabs}</span>
              <span className={w.state === 'LIVE' ? 'v' : 'k'}>{w.state}</span>
            </button>
          ))}
          {error ? <div className="v">{error}</div> : null}
        </div>
        <label className="todo-add">
          <span className="v">+</span>
          <input
            value={newName}
            placeholder="New workspace"
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={keys(addBox, () => setNewName(''))}
            aria-label="New workspace name"
          />
        </label>
        <div className="note" style={{ padding: '8px 12px 10px', marginTop: 'auto' }}>
          Same workspaces as the boxes on the Map ·{' '}
          <button className="ws-link" onClick={() => emit({ type: 'page', page: 'map' })}>
            Open map ›
          </button>
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane ws-mid" style={{ flex: 1 }}>
        <SectionHead ix="02" title={cur?.name ?? 'No workspace'} meta={cur?.state} />
        {cur ? (
          <div className="sb">
            <div className="ws-actions">
              <button className="chip on" onClick={openAll}>
                Open all
              </button>
              <button
                className={closing === null ? 'chip' : 'chip on'}
                onClick={() => setClosing(closing === null ? '' : null)}
              >
                Close…
              </button>
              <button
                className="chip"
                onClick={() => act(saveWorkspaceTabs(cur.id), (r) => `Saved ${plural(r.saved, 'tab')}`)}
              >
                Save tabs
              </button>
              <button
                className="chip"
                title="Adds the window you used just before Waypoint to this workspace"
                onClick={() => act(fileFrontWindow(cur.id), (w) => `Added a ${w.app} window to ${cur.name}`)}
              >
                Add last window
              </button>
            </div>
            {closing !== null ? (
              <label className="todo-add ws-note-field">
                <span className="v">✎</span>
                <input
                  autoFocus
                  value={closing}
                  maxLength={200}
                  placeholder="Where you left off · Enter closes, Esc cancels"
                  onChange={(e) => setClosing(e.target.value)}
                  onKeyDown={keys(closeAll, () => setClosing(null))}
                  aria-label="Where you left off"
                />
              </label>
            ) : null}
            {cur.note ? (
              <div className="ws-note">
                <span className="k">LEFT OFF</span> {cur.note}
                {lastClosed !== null ? <span className="k"> · {mailTime(lastClosed, now)}</span> : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {pipeline ? <Pipeline ix="03" shown={shown + version} /> : null}
        <SectionHead ix={ix(3)} title="Tabs" meta={cur ? `${items.length} saved` : undefined} />
        <div className="sb ws-scroll">
          {items.map((i) => (
            <div key={i.id} className="tr ws-tab">
              <button className="ws-name ws-link" onClick={() => openUrl(i.url)} title={i.url}>
                {i.title || i.url}
              </button>
              <span className="k ws-host">{host(i.url)}</span>
              <span className="k ws-host">{i.tab_group ?? ''}</span>
              <span className="k">{i.pinned ? 'PIN' : ''}</span>
              <button
                className={i.park_mode === 'close' ? 'chip' : 'chip on'}
                title="On close: Close, Sleep or Keep live"
                onClick={() =>
                  cur &&
                  act(setParkMode(cur.id, i.id, nextPark(i.park_mode)), (r) => `On close: ${parkLabel(r.park_mode)}`)
                }
              >
                {parkLabel(i.park_mode)}
              </button>
              <button
                className="k ws-x"
                aria-label={`Forget ${i.title || 'this tab'}`}
                onClick={() => cur && act(removeWorkspaceItem(cur.id, i.id), () => 'Tab forgotten')}
              >
                ✕
              </button>
            </div>
          ))}
          {cur && detail && items.length === 0 ? (
            <div className="k">No tabs saved. Save tabs takes the Chrome window you used last.</div>
          ) : null}
        </div>
        <SectionHead ix={ix(4)} title="To do" meta={detail ? `${detail.tasks.length} open` : undefined} />
        <div className="sb">
          {(detail?.tasks ?? []).map((t) => (
            <div key={t.id} className="tr ws-todo">
              <button
                className="k ws-x"
                aria-label={`Done: ${t.title}`}
                onClick={() =>
                  act(updateTask(t.id, { status: 'done' }), () => {
                    emit({ type: 'tasks' })
                    return 'To do done'
                  })
                }
              >
                ○
              </button>
              <span className="ws-name">
                <DueLine title={t.title} due={t.due} />
              </span>
              <span className="k">{taskMeta({ box: null, minutes: t.minutes })}</span>
            </div>
          ))}
        </div>
        {cur ? (
          <label className="todo-add">
            <span className="v">+</span>
            <input
              ref={todoRef}
              value={draft}
              placeholder={`Add a to do to ${cur.name}   fri  60m  !`}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={keys(addTodo, () => setDraft(''))}
              aria-label="Add a to do"
            />
          </label>
        ) : null}
        <SectionHead ix={ix(5)} title="Windows" meta={detail ? `${detail.windows.length} filed` : undefined} />
        <div className="sb ws-scroll">
          {(detail?.windows ?? []).map((w) => (
            <button
              key={w.id}
              className="tr ws-win"
              onClick={() =>
                w.wid !== null
                  ? post({ type: 'focus', wid: w.wid, space: w.space })
                  : post({ type: 'reopen', bundle_id: w.bundle_id, pointer: w.pointer })
              }
            >
              <span className="k">{w.app}</span>
              <span className="ws-name">{w.title}</span>
              <span className={w.mode === 'bar' ? 'v' : 'k'}>{modeLabel(w.mode)}</span>
              <span className="k">{w.locked ? 'LOCK' : ''}</span>
            </button>
          ))}
          {cur && detail && detail.windows.length === 0 ? (
            <div className="k">No windows here yet · Add last window adds the one you used just before Waypoint</div>
          ) : null}
        </div>
      </div>
      <div className="asc vr" aria-hidden="true">
        {VRULE}
        <span className="end">╩</span>
      </div>
      <div className="pane" style={{ flex: '0 0 280px' }}>
        <SectionHead ix={ix(6)} title="Groups" meta={String(groups(items).length)} />
        <div className="sb">
          {groups(items).map((g) => (
            <div key={g.name} className="tr ws-group">
              <span className="ws-name">{g.name}</span>
              <span className="k">{g.n}</span>
            </div>
          ))}
        </div>
        <SectionHead ix={ix(7)} title="Last" />
        <div className="sb">
          <div className="tr ws-group">
            <span className="k">OPENED</span>
            <span>{lastOpened === null ? 'never' : mailTime(lastOpened, now)}</span>
          </div>
          <div className="tr ws-group">
            <span className="k">CLOSED</span>
            <span>{lastClosed === null ? 'never' : mailTime(lastClosed, now)}</span>
          </div>
          <div className="tr ws-group">
            <span className="k">CHROME</span>
            <span>{cur?.window_open ? 'window open' : 'no window'}</span>
          </div>
        </div>
        <div className="note" style={{ padding: '8px 12px 10px', marginTop: 'auto' }}>
          Saves pointers, not app state · 0 tokens
        </div>
      </div>
    </>
  )
}
