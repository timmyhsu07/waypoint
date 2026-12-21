// Topo drift, Map: the five workspaces as rises as tall as their live memory, each open to do a small peak
// beside its workspace, Today at the calm center. A rise's plate opens in place: wake or sleep its windows
// (the rise grows or settles), check off its to dos (their peaks settle).

import { useMemo, useState } from 'react'
import type { WorkspaceView } from '../../demo'
import type { Demo } from '../../useDemo'
import { sourcesKey } from './field'
import type { Opts } from './index'
import { RISES, elevation, gb, hour12, liveGb, mapSources, todayEvents } from './model'
import type { Palette } from './palette'
import Terrain, { type Lit } from './Terrain'

const gbUnit = (z: number) => `${z.toFixed(1)} GB`

function Plate({ d, ws, index, open, onOpen, onLit }: {
  d: Demo
  ws: WorkspaceView
  index: number
  open: boolean
  onOpen: (id: string | null) => void
  onLit: (lit: Lit) => void
}) {
  const at = RISES[ws.id]
  const live = liveGb(ws)
  const openTodos = ws.todos.filter((t) => !t.done)
  const style = { left: `${at.x * 100}%`, top: `calc(${at.y * 100}% + ${ws.id === 'prep' ? 40 : 64}px)` }
  const side = at.x > 0.6 ? ' is-right' : at.x < 0.4 ? ' is-left' : ''
  return (
    <section
      className={`td-plate td-rise${open ? ' is-open' : ''}${side}`}
      style={style}
      onPointerEnter={() => onLit({ id: `ws:${ws.id}` })}
      onPointerLeave={() => onLit(null)}
    >
      <button
        type="button"
        className="td-rise-head"
        aria-expanded={open}
        onClick={() => {
          d.selectWorkspace(index)
          onOpen(open ? null : ws.id)
        }}
        onFocus={() => onLit({ id: `ws:${ws.id}` })}
        onBlur={() => onLit(null)}
      >
        <span className="td-rise-name">{ws.name}</span>
        <span className="td-mono">
          {gb(live)} live, {ws.live} of {ws.windows.length} awake
        </span>
        {!open && <span className="td-rise-next">{openTodos.length === 0 ? 'No open to dos' : `${openTodos.length} open to do${openTodos.length > 1 ? 's' : ''}${openTodos.some((t) => t.urgent) ? `, ${openTodos.filter((t) => t.urgent).length} urgent` : ''}`}</span>}
      </button>
      {open && (
        <div className="td-rise-body">
          <div className="td-label">Windows</div>
          <ul className="td-list">
            {ws.windows.map((w) => (
              <li key={w.index}>
                <button
                  type="button"
                  className="td-win"
                  aria-pressed={w.mode === 'live'}
                  onClick={() => d.flipWindow(ws.id, w.index)}
                >
                  <span className={`td-dot${w.mode === 'live' ? ' is-live' : ''}`} aria-hidden="true" />
                  <span className="td-win-title">
                    {w.app}, {w.title}
                  </span>
                  <span className="td-mono">{w.mode === 'live' ? `Awake ${w.memGb.toFixed(2)} GB` : 'Asleep'}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="td-row-btns">
            <button type="button" className="td-btn" onClick={d.openAll} disabled={ws.live === ws.windows.length}>
              Wake all
            </button>
            <button type="button" className="td-btn" onClick={d.park} disabled={ws.live === 0}>
              Sleep all
            </button>
          </div>
          {ws.todos.length > 0 && (
            <>
              <div className="td-label">To dos</div>
              <ul className="td-list">
                {ws.todos.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={t.done}
                      className={`td-check${t.done ? ' is-done' : ''}`}
                      onClick={() => d.toggleTodo(t.id)}
                      onFocus={() => onLit({ id: `todo:${t.id}` })}
                      onBlur={() => onLit(null)}
                      onPointerEnter={() => onLit({ id: `todo:${t.id}` })}
                    >
                      <span className="td-box" aria-hidden="true" />
                      <span className="td-check-text">{t.text}</span>
                      <span className={`td-mono${t.urgent && !t.done ? ' td-urgent' : ''}`}>{t.when}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  )
}

export function MapPage({ d, p, opts }: { d: Demo; p: Palette; opts: Opts }) {
  const v = d.view
  const CLOCK = { hour: v.now.hour, time: v.now.time, date: v.now.dateLong, week: v.now.weekLabel }
  const sources = mapSources(v)
  const sig = sourcesKey(sources)
  // Sources change only with the data; `sig` keeps the terrain from redrawing on unrelated renders.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => sources, [sig])
  const [lit, setLit] = useState<Lit>(null)
  const [open, setOpen] = useState<string | null>(null)
  const sel = v.workspace
  const rest = { name: `${sel.name} peak`, detail: `${gb(liveGb(sel))} live, ${sel.live} of ${sel.windows.length} awake`, z: elevation(sel) }

  const events = todayEvents(v)
  const next = events.find((e) => e.start > CLOCK.hour)
  const open7 = v.todos.filter((t) => !t.done)
  const urgent = open7.filter((t) => t.urgent).length
  const totalLive = v.workspaces.reduce((n, w) => n + liveGb(w), 0)

  return (
    <div className="td-page td-map">
      <Terrain sources={stable} sig={sig} palette={p} step={opts.fine ? 0.08 : 0.12} rough={0.14} drift={opts.drift} unit={gbUnit} lit={lit} rest={rest} />
      <div className="td-over">
        <section className="td-plate td-today" style={{ left: '50%', top: '57%' }}>
          <div className="td-mono">{CLOCK.week}, {CLOCK.time}</div>
          <h1 className="td-h1">{CLOCK.date}</h1>
          <p className="td-today-line">{v.freeTime.text}</p>
          <p className="td-today-line td-quiet">
            {next ? `Next: ${next.title}, ${hour12(next.start)}` : 'No more events today'}
          </p>
          <p className="td-today-line td-quiet">
            {open7.length} open to dos, {urgent} urgent. {gb(totalLive)} live across {v.workspaces.length} workspaces.
          </p>
          <button type="button" className="td-btn" onClick={() => d.go('today')}>
            Open Today
          </button>
        </section>
        {v.workspaces.map((ws, i) =>
          RISES[ws.id] ? <Plate key={ws.id} d={d} ws={ws} index={i} open={open === ws.id} onOpen={setOpen} onLit={setLit} /> : null,
        )}
      </div>
    </div>
  )
}
