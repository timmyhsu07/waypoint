// N1: the static map (design.md "Grid City", Terminal look). Boxes around the Today hub, each with its
// windows and open to dos, joined to the hub by roads. Read-only: no drag, resize, rename or build mode.
// A window row jumps to that window, or reopens it when it is closed (N5); the hub opens Today; a box's header
// opens the palette inside the box.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  getNodes,
  getTasks,
  getToday,
  getWindows,
  patchWindow,
  type NodeRow,
  type Task,
  type Today,
  type WindowRow,
} from '../api'
import { boxViews, dropTarget, modeLabel } from '../map/boxes'
import { mapLayout, type BoxId, type Road } from '../map/layout'
import { anyPanel, type PanelId, type Panels } from '../control'
import type { View } from '../nav'
import { RightColumn } from '../panels/RightColumn'
import { post } from '../shell'
import { emit, onUi } from '../ui'
import { useNow } from '../useNow'
import { VRULE } from './rules'
import { SectionHead } from './SectionHead'
import './map.css'

/** N4: what a dragged window row carries (its row id). */
const DRAG_TYPE = 'text/x-waypoint-window'

const ROWS = 5
const FALLBACK_WIDTH = 1100

type Props = {
  /** The Map is the page shown and the palette is closed. */
  active: boolean
  /** Changes on each show of Waypoint, so the map reloads. */
  shown: number
  /** Open the palette inside a box (the same view Enter on a box pushes). */
  onOpenBox: (view: View) => void
  /** O12: the right panels Control [+] has on, and a panel's ✕. */
  panels: Panels
  onHidePanel: (id: PanelId) => void
}

type Data = { nodes: NodeRow[]; windows: WindowRow[]; tasks: Task[]; today: Today | null }

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function RoadPiece({ s, route }: { s: Road; route: boolean }) {
  // Each piece runs half its thickness past both ends, so the corners join; boxes sit on top of the ends.
  const t = route ? 3 : 2
  const half = Math.floor(t / 2)
  const style =
    s.y1 === s.y2
      ? { left: Math.min(s.x1, s.x2) - half, top: s.y1 - half, width: Math.abs(s.x2 - s.x1) + t, height: t }
      : { left: s.x1 - half, top: Math.min(s.y1, s.y2) - half, width: t, height: Math.abs(s.y2 - s.y1) + t }
  return <div className={route ? 'road route' : 'road'} style={style} aria-hidden="true" />
}

export function MapPage({ active, shown, onOpenBox, panels, onHidePanel }: Props) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [width, setWidth] = useState(FALLBACK_WIDTH)
  const area = useRef<HTMLDivElement>(null)
  // N4: the window row being dragged, and the box it is over.
  const dragging = useRef<WindowRow | null>(null)
  const [over, setOver] = useState<BoxId | null>(null)

  useEffect(() => {
    if (!active) return
    let live = true
    Promise.all([getNodes(), getWindows(), getTasks(), getToday().catch(() => null)])
      .then(([nodes, windows, tasks, today]) => {
        if (!live) return
        setData({ nodes, windows, tasks, today })
        setError(null)
      })
      .catch((e: unknown) => live && setError(errorText(e)))
    return () => {
      live = false
    }
  }, [active, shown, version])

  useEffect(() => onUi((ev) => ev.type === 'tasks' && setVersion((v) => v + 1)), [])

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth || FALLBACK_WIDTH)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const boxes = useMemo(() => (data ? boxViews(data) : []), [data])
  const plan = useMemo(() => mapLayout(boxes, width), [boxes, width])
  const byId = new Map(boxes.map((b) => [b.id, b]))

  const today = data?.today
  const now = useNow().getTime()
  const eventsLeft = today ? today.day.events.filter((e) => !e.all_day && Date.parse(e.end) > now).length : null
  const windowCount = boxes.reduce((n, b) => n + b.windows.length - b.closed, 0)
  const hubSub = [
    `${data?.tasks.filter((t) => t.status === 'open').length ?? '–'} to do`,
    eventsLeft === null ? null : `${eventsLeft} events left`,
    today ? `${today.unread} unread` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <>
      <div className="pane map-pane" style={{ flex: 1 }}>
        <SectionHead ix="05" title="Map" meta={data ? `${boxes.length} boxes · ${windowCount} windows` : undefined} />
        {error ? <div className="v map-error">{error}</div> : null}
        <div className="map-area" ref={area}>
          <div className="map-ground" style={{ width: plan.width, height: plan.height }}>
            {plan.roads.map((s, i) => (
              <RoadPiece key={i} s={s} route={(byId.get(s.to)?.todos ?? 0) > 0} />
            ))}
            <button
              className="map-hub"
              style={{ left: plan.hub.x, top: plan.hub.y, width: plan.hub.w, height: plan.hub.h }}
              onClick={() => emit({ type: 'page', page: 'today' })}
            >
              <span className="map-head">Today</span>
              <span className="map-hub-title">Today</span>
              <span className="k map-hub-sub">{hubSub}</span>
              <span className="map-hub-go">Open today ›</span>
            </button>
            {plan.boxes.map((r) => {
              const b = byId.get(r.id)
              if (!b) return null
              const more = b.windows.length - ROWS
              return (
                <div
                  key={String(r.id)}
                  className={['map-box', b.todos > 0 ? 'route' : '', over === r.id ? 'drop' : ''].join(' ').trim()}
                  style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (over !== r.id) setOver(r.id)
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    setOver(null)
                    const w = dragging.current
                    dragging.current = null
                    if (w === null || String(w.id) !== e.dataTransfer.getData(DRAG_TYPE)) return
                    const target = dropTarget(r.id, w.node_id)
                    if (target === undefined) return
                    patchWindow(w.id, { node_id: target })
                      .then(() => {
                        emit({ type: 'status', text: `Moved ${w.app} to ${b.name}` })
                        setVersion((v) => v + 1)
                      })
                      .catch((err: unknown) => emit({ type: 'status', text: errorText(err) }))
                  }}
                >
                  <button
                    className="map-head"
                    onClick={() => onOpenBox({ kind: 'node', node: b.id, title: b.name })}
                    title="Open this box in the switcher"
                  >
                    <span className="nm">{b.name}</span>
                    <span>{b.windows.length - b.closed} win</span>
                    {b.closed > 0 ? <span>{b.closed} closed</span> : null}
                    {b.todos > 0 ? <span>{b.todos} to do</span> : null}
                  </button>
                  <div className="map-rows">
                    {b.windows.slice(0, ROWS).map((w) => (
                      <button
                        key={w.id}
                        className={w.mode === 'bar' ? 'map-win' : `map-win ${w.mode}`}
                        title={w.mode === 'closed' ? 'Closed · click to reopen' : undefined}
                        draggable
                        onDragStart={(e) => {
                          dragging.current = w
                          e.dataTransfer.setData(DRAG_TYPE, String(w.id))
                          e.dataTransfer.effectAllowed = 'move'
                        }}
                        onDragEnd={() => {
                          dragging.current = null
                          setOver(null)
                        }}
                        onClick={() =>
                          post(
                            w.wid !== null
                              ? { type: 'focus', wid: w.wid, space: w.space }
                              : { type: 'reopen', bundle_id: w.bundle_id, pointer: w.pointer },
                          )
                        }
                      >
                        <span className="l">
                          {w.app}
                          {w.title.trim() ? ` · ${w.title}` : ''}
                        </span>
                        <span className="k">
                          {w.mode !== 'bar' ? modeLabel(w.mode) : w.space_index != null ? `S${w.space_index}` : ''}
                        </span>
                      </button>
                    ))}
                    {b.windows.length === 0 ? <div className="k map-empty">No windows</div> : null}
                    {more > 0 ? <div className="k map-more">+{more} more</div> : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      {anyPanel(panels) ? (
        <>
          <div className="asc vr" aria-hidden="true">
            {VRULE}
            <span className="end">╩</span>
          </div>
          <RightColumn
            panels={panels}
            onHide={onHidePanel}
            active={active}
            shown={shown}
            data={data}
            onOpenBox={onOpenBox}
          />
        </>
      ) : null}
    </>
  )
}
