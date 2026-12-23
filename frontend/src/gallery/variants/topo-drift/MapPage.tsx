// Topo drift, Map: the five workspaces as mountains as tall as the memory they hold, joined by saddles around the
// lake where Today lies; each open to do is a knoll. Move a card and its mountain goes with it; sleep a window and
// the summit comes down. The right margin holds the app's panels.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { Demo } from '../../useDemo'
import { Board } from './Board'
import { HOME, track, useMove, type View } from '../../kit/drag'
import { sourcesKey } from './field'
import type { Hub, Win, Ws } from '../../kit/hub'
import { MapPanels } from './MapPanels'
import { HUB, elevation, gb, hour12, liveGb, mapLinks, mapSources, placesOf, todayEvents, type Place } from './model'
import type { Palette } from './palette'
import { STATUS_WORD, count, winLabel } from './rules'
import { PANELS, readPlaces, type Custom, type Opts } from './settings'
import Terrain, { type Lit } from './Terrain'

const gbUnit = (z: number) => `${z.toFixed(1)} GB`

function Row({ hub, w, onDrag }: { hub: Hub; w: Win; onDrag: (d: { key: string; title: string; x: number; y: number } | null) => void }) {
  const dragged = useRef(false)
  return (
    <li>
      <button
        type="button"
        className="td-win"
        title={`${w.title}, ${w.app}`}
        data-status={w.status}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          const x0 = e.clientX
          const y0 = e.clientY
          dragged.current = false
          track(
            (m) => {
              if (!dragged.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return
              dragged.current = true
              onDrag({ key: w.key, title: w.title, x: m.clientX, y: m.clientY })
            },
            (m) => {
              if (!dragged.current) return
              onDrag(null)
              const to = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('[data-ws]')?.dataset.ws
              if (to) hub.fileWindow(w.key, to)
            },
          )
        }}
        onClick={() => !dragged.current && hub.openWindow(w)}
      >
        <span className="td-dot" aria-hidden="true" />
        <span className="td-win-title">
          {winLabel(w)}
        </span>
        <span className="td-mono">{STATUS_WORD[w.status]}</span>
      </button>
    </li>
  )
}

function Plate({ hub, ws, at, zoom, lands, rows, target, onMove, onLit, onOpen, onDrag }: {
  hub: Hub
  ws: Ws
  at: Place
  zoom: number
  lands: { W: number; H: number }
  rows: boolean
  target: boolean
  onMove: (id: string, p: Place) => void
  onLit: (lit: Lit) => void
  onOpen: (id: string) => void
  onDrag: (d: { key: string; title: string; x: number; y: number } | null) => void
}) {
  const [own, setOwn] = useState<boolean | null>(null)
  const open = own ?? rows
  const move = useMove(zoom, (dx, dy) => onMove(ws.id, { x: at.x + dx / lands.W, y: at.y + dy / lands.H }))
  const todos = ws.todos.filter((t) => !t.done)
  const urgent = todos.filter((t) => t.urgent).length
  const closed = ws.windows.filter((w) => w.status === 'closed').length
  const lit = { id: `ws:${ws.id}` }
  return (
    <section
      className={`td-plate td-rise${target ? ' is-target' : ''}`}
      data-solid
      data-ws={ws.id}
      style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, transform: `translate(calc(-50% + ${move.delta?.x ?? 0}px), ${46 + (move.delta?.y ?? 0)}px)` }}
      onPointerEnter={() => onLit(lit)}
      onPointerLeave={() => onLit(null)}
    >
      <header className="td-rise-head" onPointerDown={move.onPointerDown}>
        <button type="button" className="td-rise-name" onClick={() => !move.wasDrag() && onOpen(ws.id)} onFocus={() => onLit(lit)} onBlur={() => onLit(null)}>
          {ws.name}
        </button>
        <span className="td-mono">{gb(liveGb(ws))} live</span>
      </header>
      <p className="td-rise-line">
        <button type="button" className="td-fold" aria-expanded={open} onClick={() => setOwn(!open)}>
          {count(ws.windows.length, 'window')}
          {closed > 0 && `, ${closed} closed`}
        </button>
        <span>
          {count(todos.length, 'to do')}
          {urgent > 0 && <b className="td-urgent">, {urgent} urgent</b>}
        </span>
      </p>
      {open && ws.windows.length > 0 && (
        <ul className="td-list td-rise-rows">
          {ws.windows.slice(0, 5).map((w) => (
            <Row key={w.key} hub={hub} w={w} onDrag={onDrag} />
          ))}
          {ws.windows.length > 5 && (
            <li>
              <button type="button" className="td-win td-more" onClick={() => onOpen(ws.id)}>
                +{ws.windows.length - 5} more
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}

export function MapPage({ d, hub, p, opts, c, onBox }: { d: Demo; hub: Hub; p: Palette; opts: Opts; c: Custom; onBox: (id: string) => void }) {
  const { v, workspaces } = hub
  const [view, setView] = useState<View>(HOME)
  const [lit, setLit] = useState<Lit>(null)
  const [drag, setDrag] = useState<{ key: string; title: string; x: number; y: number } | null>(null)
  const [land, setLand] = useState<HTMLDivElement | null>(null)
  const [lands, setLands] = useState({ W: 1100, H: 800 })
  useEffect(() => {
    if (!land) return
    const ro = new ResizeObserver(() => setLands({ W: land.clientWidth || 1100, H: land.clientHeight || 800 }))
    ro.observe(land)
    return () => ro.disconnect()
  }, [land])

  const moved = useMemo(() => readPlaces(c.values.places), [c.values.places])
  const places = placesOf(workspaces, moved)
  const at = moved.today ?? HUB
  const sources = mapSources(workspaces, places, at)
  const sig = sourcesKey(sources)
  // Sources change only with the data; `sig` keeps the terrain from redrawing on unrelated renders.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => ({ sources, links: mapLinks(workspaces, places) }), [sig])
  const onMove = (id: string, to: Place) => {
    const keep = (n: number) => Math.round(Math.max(0.06, Math.min(0.94, n)) * 1000) / 1000
    c.set('places', JSON.stringify({ ...moved, [id]: { x: keep(to.x), y: keep(to.y) } }))
  }
  const hubMove = useMove(view.z, (dx, dy) => onMove('today', { x: at.x + dx / lands.W, y: at.y + dy / lands.H }))

  // Height labels keep off the cards (228 x 62 under each summit, the hub's 296 x 200) and the corner boxes.
  const card = (q: Place, w: number, y0: number, y1: number) => ({ x0: q.x - w / 2 / lands.W, x1: q.x + w / 2 / lands.W, y0: q.y + y0 / lands.H, y1: q.y + y1 / lands.H })
  const avoid = [card(at, 296, -100, 100), ...workspaces.map((w) => card(places[w.id], 228, 46, 110)), { x0: 0, x1: 0.24, y0: 0.94, y1: 1 }, { x0: 0.84, x1: 1, y0: 0.94, y1: 1 }]
  const sel = hub.ws
  const rest = { name: sel.name, detail: `${gb(liveGb(sel))} live`, z: elevation(sel) }
  const events = todayEvents(hub.events)
  const left = events.filter((e) => e.end > v.now.hour)
  const next = events.find((e) => e.start > v.now.hour)
  const todos = hub.todos.filter((t) => !t.done).length
  const unread = hub.mail.filter((m) => hub.unread(m.id)).length
  const rail = PANELS.some((x) => c.values[x.id])
  const over = drag ? document.elementFromPoint(drag.x, drag.y)?.closest<HTMLElement>('[data-ws]')?.dataset.ws : undefined

  return (
    <div className={`td-page td-map${rail ? ' has-rail' : ''}`}>
      <Board view={view} onView={setView} label="Map of workspaces">
        <div className="td-sheet" ref={setLand}>
          <Terrain sources={stable.sources} links={stable.links} sig={sig} palette={p} step={0.04} rough={0.36} water={0.05} streams look={opts} unit={gbUnit} lit={lit} rest={rest} avoid={avoid} />
          <section
            className="td-plate td-today"
            data-solid
            style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, transform: `translate(calc(-50% + ${hubMove.delta?.x ?? 0}px), calc(-50% + ${hubMove.delta?.y ?? 0}px))` }}
          >
            <header onPointerDown={hubMove.onPointerDown}>
              <h1 className="td-h1">{v.now.dateLong}</h1>
            </header>
            <ul className="td-hubnums">
              <li>
                <b>{todos}</b> to dos left
              </li>
              <li>
                <b>{left.length}</b> event{left.length === 1 ? '' : 's'} left
              </li>
              <li>
                <b>{unread}</b> unread
              </li>
            </ul>
            <p className="td-quiet">{next ? `Next: ${next.title}, ${hour12(next.start)}` : 'No more events today'}</p>
            <button type="button" className="td-btn" onClick={() => d.go('today')}>
              Open Today
            </button>
          </section>
          {workspaces.map((ws) => (
            <Plate key={`${ws.id}${c.values.windows}`} hub={hub} ws={ws} at={places[ws.id]} zoom={view.z} lands={lands} rows={c.values.windows} target={over === ws.id} onMove={onMove} onLit={setLit} onOpen={onBox} onDrag={setDrag} />
          ))}
        </div>
      </Board>
      {rail && <MapPanels d={d} hub={hub} c={c} />}
      {drag && (
        <div className="td-drag" style={{ left: drag.x / (c.values.zoom / 100), top: drag.y / (c.values.zoom / 100) }}>
          {drag.title}
        </div>
      )}
    </div>
  )
}
