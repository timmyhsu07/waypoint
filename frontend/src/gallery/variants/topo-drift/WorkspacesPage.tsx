// Topo drift, Workspaces: one workspace's land up close, every window its own summit as tall as the memory it
// holds. Sleep a window at its summit and the ground comes down. The cards of all workspaces lie on the same
// board; the right side has what the selected one can do.

import { useMemo, useRef, useState } from 'react'
import type { TabView } from '../../demo'
import type { Demo } from '../../useDemo'
import { Board } from './Board'
import { HOME, track, useMove, appZoom, type View } from '../../kit/drag'
import { sourcesKey } from './field'
import type { Hub, Ws } from '../../kit/hub'
import { CLOSE_UP, closeLinks, closeSources, elevation, gb, liveGb, winHeight } from './model'
import type { Palette } from './palette'
import { AddTodo, Confirm, IconBtn, Sec } from './parts'
import { useKeys } from '../../kit/keys'
import { CARD, STATUS_WORD, cardHeight, count, stack, winLabel } from './rules'
import { readPlaces, type Box, type Custom, type Opts } from './settings'
import Terrain, { type Lit } from './Terrain'

const SNAP = 5
const snap = (n: number) => Math.round(n / SNAP) * SNAP

function Card({ d, hub, ws, box, zoom, selected, onPlace, addRef }: {
  d: Demo
  hub: Hub
  ws: Ws
  box: Required<Box>
  zoom: number
  selected: boolean
  onPlace: (id: string, b: Box) => void
  addRef: React.RefObject<HTMLInputElement | null>
}) {
  const move = useMove(zoom, (dx, dy) => onPlace(ws.id, { ...box, x: snap(box.x + dx), y: snap(box.y + dy) }))
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const todos = ws.todos.filter((t) => !t.done)
  const w = size?.w ?? box.w
  const h = size?.h ?? box.h
  const full = h > 110
  return (
    <section
      className={`td-plate td-card${selected ? ' is-selected' : ''}`}
      data-solid
      data-word={ws.word}
      style={{ left: box.x + (move.delta?.x ?? 0), top: box.y + (move.delta?.y ?? 0), width: w, height: h }}
      onClick={() => !selected && !move.wasDrag() && hub.select(ws.id)}
    >
      <header onPointerDown={move.onPointerDown}>
        <button type="button" className="td-rise-name" aria-pressed={selected} onClick={(e) => (e.stopPropagation(), !move.wasDrag() && hub.select(ws.id))}>
          {ws.name}
        </button>
        <span className="td-small">
          <i className="td-sq" aria-hidden="true" /> {ws.word}
        </span>
      </header>
      <p className="td-card-counts">
        {count(ws.windows.length, 'window')}, {count(todos.length, 'to do')}, {count(ws.tabs.length, 'tab')}
      </p>
      {full && (
        <div className="td-card-body">
          <ul className="td-list">
            {ws.windows.map((x) => (
              <li key={x.key}>
                <button type="button" className="td-win" title={`${x.title}, ${x.app}`} data-status={x.status} onClick={() => hub.openWindow(x)}>
                  <span className="td-dot" aria-hidden="true" />
                  <span className="td-win-title">
                    {winLabel(x)}
                  </span>
                  <span className="td-mono">{STATUS_WORD[x.status]}</span>
                </button>
              </li>
            ))}
          </ul>
          <ul className="td-list">
            {ws.todos.map((t) => (
              <li key={t.id} className={t.done ? 'is-done' : undefined}>
                <button type="button" role="checkbox" aria-checked={t.done} className="td-check" onClick={() => d.toggleTodo(t.id)}>
                  <span className="td-box" aria-hidden="true" />
                  <span className="td-check-text">{t.text}</span>
                </button>
              </li>
            ))}
          </ul>
          {ws.index >= 0 && <AddTodo hub={hub} box={ws.name} inputRef={selected ? addRef : undefined} />}
        </div>
      )}
      <span
        className="td-corner"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.stopPropagation()
          const x0 = e.clientX
          const y0 = e.clientY
          const k = zoom * appZoom(e.currentTarget)
          const at = (m: PointerEvent) => ({ w: snap(Math.max(200, box.w + (m.clientX - x0) / k)), h: snap(Math.max(CARD.h, box.h + (m.clientY - y0) / k)) })
          track(
            (m) => setSize(at(m)),
            (m) => {
              setSize(null)
              onPlace(ws.id, { ...box, ...at(m) })
            },
          )
        }}
      />
    </section>
  )
}

const MODES: { id: TabView['mode']; label: string }[] = [
  { id: 'close', label: 'Close' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'live', label: 'Live' },
]

function Detail({ d, hub, ws }: { d: Demo; hub: Hub; ws: Ws }) {
  const { v } = hub
  const [closing, setClosing] = useState<string | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const pages = hub.pages.filter((n) => n.folder === ws.name)
  const chrome = ws.windows.some((w) => w.app === 'Chrome' && w.status !== 'closed')
  const allOpen = ws.windows.length > 0 && ws.windows.every((w) => w.status === 'open')

  return (
    <aside className="td-detail" aria-label={`${ws.name} details`}>
      <header className="td-detail-head">
        {naming === null ? (
          <h1 className="td-h1">{ws.name}</h1>
        ) : (
          <form
            className="td-add-row"
            onSubmit={(e) => {
              e.preventDefault()
              d.renameWorkspace(ws.id, naming)
              setNaming(null)
            }}
          >
            <input className="td-input" aria-label="New name" autoFocus value={naming} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setNaming(null)} />
            <button type="submit" className="td-btn" disabled={!naming.trim()}>
              Save
            </button>
          </form>
        )}
        {ws.sub && <p className="td-quiet">{ws.sub}</p>}
        <p className="td-pair td-mem">
          <span>Memory live</span>
          <span className="td-num">
            {gb(liveGb(ws))} of {gb(v.memBudgetGb)}
          </span>
        </p>
        <div className="td-meter" role="meter" aria-label="Memory live" aria-valuemin={0} aria-valuemax={v.memBudgetGb} aria-valuenow={liveGb(ws)}>
          <span style={{ width: `${Math.min(100, (liveGb(ws) / v.memBudgetGb) * 100)}%` }} />
        </div>
        <div className="td-row-btns">
          <button type="button" className="td-btn" onClick={() => hub.openAll(ws)} disabled={allOpen || !ws.windows.length}>
            Open all
          </button>
          <button type="button" className="td-btn" aria-expanded={closing !== null} onClick={() => setClosing(closing === null ? '' : null)}>
            Close…
          </button>
          <button type="button" className="td-btn td-btn-quiet" onClick={() => (ws.index >= 0 ? d.saveTabs() : d.doAct('Saved', `0 tabs to ${ws.name}`))}>
            Save tabs
          </button>
          <button type="button" className="td-btn td-btn-quiet" onClick={() => (ws.index >= 0 ? d.addLastWindow() : d.doAct('Added', `last window to ${ws.name}`))}>
            Add last window
          </button>
          {!ws.fixed && (
            <>
              <button type="button" className="td-btn td-btn-quiet" onClick={() => setNaming(ws.name)}>
                Rename
              </button>
              <Confirm label="Delete…" sure={`Delete ${ws.name}?`} onYes={() => d.deleteWorkspace(ws.id)} />
            </>
          )}
        </div>
        {closing !== null && (
          <form
            className="td-add"
            onSubmit={(e) => {
              e.preventDefault()
              hub.closeAll(ws, closing)
              setClosing(null)
            }}
          >
            <label htmlFor="td-left">Where you left off</label>
            <div className="td-add-row">
              <input id="td-left" className="td-input" autoFocus value={closing} onChange={(e) => setClosing(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setClosing(null)} />
              <button type="submit" className="td-btn">
                Close it
              </button>
            </div>
          </form>
        )}
      </header>

      <Sec title="Left off" aside={hub.closed[ws.id] ? `written ${hub.closed[ws.id]}` : 'from an earlier close'}>
        <p>{ws.leftOff || 'No note yet.'}</p>
        <p className="td-small td-gap">
          {hub.opened[ws.id] ? `Opened ${hub.opened[ws.id]}` : 'Not opened here today'}, {hub.closed[ws.id] ? `closed ${hub.closed[ws.id]}` : 'not closed today'}. Chrome window {chrome ? 'open' : 'not open'}.
        </p>
      </Sec>

      {ws.id === 'internships' && <Story d={d} hub={hub} />}

      <Sec title="Saved tabs" aside={ws.tabs.length ? 'What Close does with each' : undefined}>
        {ws.tabs.length === 0 && <p className="td-quiet">No saved tabs.</p>}
        <ul className="td-list">
          {ws.tabs.map((t, i) => (
            <li key={t.title} className="td-tabrow">
              <button type="button" className="td-side-btn" onClick={() => d.doAct('Opened', `tab ${t.title}`)}>
                {t.title}
                <small>{t.site}</small>
              </button>
              <span className="td-segs" role="group" aria-label={`${t.title} on close`}>
                {MODES.map((m) => (
                  <button key={m.id} type="button" aria-pressed={t.mode === m.id} onClick={() => d.setTabMode(ws.id, i, m.id)}>
                    {m.label}
                  </button>
                ))}
              </span>
              <IconBtn icon="cross" label={`Forget ${t.title}`} onClick={() => d.forgetTab(ws.id, i)} />
            </li>
          ))}
        </ul>
      </Sec>

      <Sec title="Notes and links">
        <ul className="td-pairs">
          {pages.map((n) => (
            <li key={n.id} className="td-pair">
              <button
                type="button"
                className="td-side-btn"
                onClick={() => {
                  hub.openPage(n.id)
                  d.go('notes')
                }}
              >
                {n.title}
              </button>
              <span className="td-small">edited {n.edited}</span>
            </li>
          ))}
          {hub.linksOf(ws.id).map((l) => (
            <li key={l.url} className="td-pair">
              <button type="button" className="td-side-btn" onClick={() => d.doAct('Opened', l.label)}>
                {l.label} ↗
              </button>
              <span className="td-small">{l.url.split('/')[0]}</span>
            </li>
          ))}
        </ul>
        <form
          className="td-add"
          onSubmit={(e) => {
            e.preventDefault()
            if (!title.trim()) return
            hub.addPage(title.trim(), ws.name, `workspaces/${ws.id}/${title.trim().toLowerCase().replace(/\s+/g, '-')}.md`)
            setTitle('')
          }}
        >
          <label htmlFor="td-newnote">New note</label>
          <div className="td-add-row">
            <input id="td-newnote" className="td-input" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
            <button type="submit" className="td-btn" disabled={!title.trim()}>
              Add
            </button>
          </div>
        </form>
      </Sec>
    </aside>
  )
}

function Story({ d, hub }: { d: Demo; hub: Hub }) {
  const { v } = hub
  const [sheet, setSheet] = useState(hub.sheet)
  const waiting = v.suggestions.filter((s) => s.state === null).length
  return (
    <Sec title="Suggested internships" aside={`${waiting} waiting`}>
      <div className="td-pair td-story">
        <span className="td-small">
          {v.storyCheck.last}: {v.storyCheck.found} found in {v.storyCheck.frames} frames
        </span>
        <button type="button" className="td-btn" onClick={d.checkStory}>
          Check zero2sudo
        </button>
      </div>
      <ul className="td-list">
        {v.suggestions.map((s) => (
          <li key={s.company} className="td-sugg">
            <span>
              {s.company}
              <small>
                {s.role}, {s.place}, {s.deadline === 'Rolling' ? 'rolling' : `by ${s.deadline}`}
              </small>
            </span>
            {s.state ? (
              <span className="td-small">{s.state === 'added' ? 'In the Sheet' : 'Skipped'}</span>
            ) : (
              <span className="td-pairbtns">
                <button type="button" className="td-btn" onClick={() => d.addSuggestion(s.index)}>
                  Add
                </button>
                <button type="button" className="td-btn td-btn-quiet" onClick={() => d.skipSuggestion(s.index)}>
                  Skip
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <form
        className="td-add"
        onSubmit={(e) => {
          e.preventDefault()
          hub.setSheet(sheet.trim())
        }}
      >
        <label htmlFor="td-sheet">Google Sheet link {hub.sheet && '(linked)'}</label>
        <div className="td-add-row">
          <input id="td-sheet" className="td-input" value={sheet} onChange={(e) => setSheet(e.target.value)} autoComplete="off" />
          <button type="submit" className="td-btn" disabled={sheet.trim() === hub.sheet}>
            Save
          </button>
        </div>
      </form>
    </Sec>
  )
}

export function WorkspacesPage({ d, hub, p, opts, c }: { d: Demo; hub: Hub; p: Palette; opts: Opts; c: Custom }) {
  const { ws, workspaces } = hub
  const [view, setView] = useState<View>(HOME)
  const [lit, setLit] = useState<Lit>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const addRef = useRef<HTMLInputElement>(null)
  useKeys(d, { a: () => addRef.current?.focus() })
  const own = useMemo(() => readPlaces(c.values.board), [c.values.board])
  const boxes = stack(workspaces.map((w) => w.id), ws.id, own, cardHeight(ws.windows.length, ws.todos.length, ws.index >= 0))
  const place = (id: string, b: Box) => c.set('board', JSON.stringify({ ...own, [id]: b }))
  const sources = closeSources(ws)
  const sig = `${ws.id}|${sourcesKey(sources)}`
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => ({ sources, links: closeLinks(ws) }), [sig])
  const tags = ws.windows.slice(0, CLOSE_UP.length)
  const avoid = [...tags.map((_, i) => ({ x0: CLOSE_UP[i].x - 0.1, x1: CLOSE_UP[i].x + 0.1, y0: CLOSE_UP[i].y + 0.02, y1: CLOSE_UP[i].y + 0.1 })), { x0: 0, x1: 0.27, y0: 0, y1: 1 }, { x0: 0.82, x1: 1, y0: 0.94, y1: 1 }]

  return (
    <div className="td-page td-works">
      <Board view={view} onView={setView} label="Workspaces board">
        <div className="td-sheet">
          <Terrain sources={stable.sources} links={stable.links} sig={sig} palette={p} step={0.02} rough={0.15} water={0.014} streams look={opts} unit={(z) => `${z.toFixed(1)} GB`} lit={lit && sources.some((x) => x.id === lit.id) ? lit : null} avoid={avoid} rest={null} />
          {tags.map((w, i) => (
            <button
              key={w.key}
              type="button"
              className="td-peak"
              data-solid
              data-status={w.status}
              style={{ left: `${CLOSE_UP[i].x * 100}%`, top: `${CLOSE_UP[i].y * 100}%` }}
              onClick={() => hub.flip(w)}
              onFocus={() => setLit({ id: `win:${w.key}` })}
              onBlur={() => setLit(null)}
              onPointerEnter={() => setLit({ id: `win:${w.key}` })}
              onPointerLeave={() => setLit(null)}
              aria-label={`${w.app}, ${w.title}, ${STATUS_WORD[w.status]}. ${w.status === 'open' ? 'Sleep it' : 'Wake it'}`}
            >
              <span className="td-peak-pin" aria-hidden="true" />
              <span className="td-peak-tag">
                <b>{w.title}</b>
                <span>
                  {w.app}, {w.status === 'open' ? `${winHeight(w).toFixed(2)} GB` : w.status}
                </span>
                <em>{w.status === 'open' ? 'Sleep' : w.status === 'asleep' ? 'Wake' : 'Reopen'}</em>
              </span>
            </button>
          ))}
          {workspaces.map((w) => (
            <Card key={w.id} d={d} hub={hub} ws={w} box={boxes[w.id]} zoom={view.z} selected={w.id === ws.id} onPlace={place} addRef={addRef} />
          ))}
        </div>
        <div className="td-newws" data-solid>
          {adding === null ? (
            <button type="button" className="td-btn" onClick={() => setAdding('')}>
              + New workspace
            </button>
          ) : (
            <form
              className="td-add-row"
              onSubmit={(e) => {
                e.preventDefault()
                if (!adding.trim()) return
                hub.addWorkspace(adding.trim())
                setAdding(null)
              }}
            >
              <input className="td-input" aria-label="Workspace name" autoFocus value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setAdding(null)} />
              <button type="submit" className="td-btn" disabled={!adding.trim()}>
                Add
              </button>
            </form>
          )}
        </div>
      </Board>
      <Detail key={ws.id} d={d} hub={hub} ws={ws} />
      <span className="td-sr" role="status">
        {ws.name}, {gb(elevation(ws))}
      </span>
    </div>
  )
}
