// N1: the static map (design.md "Grid City", Terminal look). Boxes around the Today hub, each with its
// windows and open to dos, joined to the hub by roads. Boxes and the hub move by their header (25 px snap, kept); no resize, rename or build mode.
// A window row jumps to that window, or reopens it when it is closed (N5); the hub opens Today; a box's header
// opens the palette inside the box.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  getNodes,
  getSettings,
  getTasks,
  getToday,
  getWindows,
  patchWindow,
  placeOnMap,
  putSetting,
  type NodeRow,
  type Task,
  type Today,
  type WindowRow,
} from '../api'
import { boxViews, dropTarget, modeLabel } from '../map/boxes'
import { mapLayout, placeMap, placesToSave, type BoxId, type Pt, type Road } from '../map/layout'
import { CanvasControls } from '../canvas/CanvasControls'
import { dragInCanvas, useCanvas } from '../canvas/useCanvas'
import { snap } from '../workspaces/board'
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
/** Less movement than this (canvas px) is a click, not a drag. */
const CLICK_SLOP = 4

type Who = BoxId | 'hub'

function asPt(v: unknown): Pt | null {
  const p = v as { x?: unknown; y?: unknown } | null
  return p && typeof p.x === 'number' && typeof p.y === 'number' ? { x: p.x, y: p.y } : null
}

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

type Data = { nodes: NodeRow[]; windows: WindowRow[]; tasks: Task[]; today: Today | null; hub: Pt | null; unsorted: Pt | null }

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
  // Kept places, and the one being dragged right now.
  const [places, setPlaces] = useState<{ hub: Pt | null; boxes: Map<BoxId, Pt> }>({ hub: null, boxes: new Map() })
  const [live, setLive] = useState<{ who: Who; at: Pt } | null>(null)
  const moved = useRef(false)

  useEffect(() => {
    if (!active) return
    let live = true
    Promise.all([getNodes(), getWindows(), getTasks(), getToday().catch(() => null), getSettings().catch((): Record<string, unknown> => ({}))])
      .then(([nodes, windows, tasks, today, settings]) => {
        if (!live) return
        setData({ nodes, windows, tasks, today, hub: asPt(settings.map_hub), unsorted: asPt(settings.map_unsorted) })
        setPlaces({
          hub: asPt(settings.map_hub),
          boxes: new Map<BoxId, Pt>([
            ...nodes.flatMap((n): [BoxId, Pt][] => (typeof n.map_x === 'number' && typeof n.map_y === 'number' ? [[n.id, { x: n.map_x, y: n.map_y }]] : [])),
            ...(asPt(settings.map_unsorted) ? ([['unsorted', asPt(settings.map_unsorted)!]] as [BoxId, Pt][]) : []),
          ]),
        })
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
  const base = useMemo(() => mapLayout(boxes, width), [boxes, width])
  const plan = useMemo(() => {
    const hub = live?.who === 'hub' ? live.at : places.hub
    const at = new Map(places.boxes)
    if (live && live.who !== 'hub') at.set(live.who, live.at)
    return placeMap(base, { hub, boxes: at })
  }, [base, places, live])
  const content = useMemo(() => {
    const all = [plan.hub, ...plan.boxes]
    const x = Math.min(...all.map((r) => r.x))
    const y = Math.min(...all.map((r) => r.y))
    return { x, y, w: Math.max(...all.map((r) => r.x + r.w)) - x, h: Math.max(...all.map((r) => r.y + r.h)) - y }
  }, [plan])
  const canvas = useCanvas({ content: data ? content : null })

  /** Drag a header: live place snapped to 25 px; under CLICK_SLOP it stays a click; one save on release. */
  const startDrag = (e: React.PointerEvent<HTMLElement>, who: Who, from: Pt) => {
    if (e.button !== 0) return
    e.stopPropagation()
    moved.current = false
    const at = (dx: number, dy: number): Pt => ({ x: Math.max(0, snap(from.x + dx)), y: Math.max(0, snap(from.y + dy)) })
    dragInCanvas(
      e,
      canvas.view.zoom,
      (dx, dy) => {
        if (Math.hypot(dx, dy) < CLICK_SLOP && !moved.current) return
        moved.current = true
        setLive({ who, at: at(dx, dy) })
      },
      (dx, dy) => {
        setLive(null)
        if (!moved.current && Math.hypot(dx, dy) < CLICK_SLOP) return
        moved.current = true
        const to = at(dx, dy)
        if (to.x === from.x && to.y === from.y) return
        const saved = { hub: places.hub, boxes: places.boxes }
        const writes = placesToSave(plan, saved, who, to)
        const prior = (k: Who): Pt | null => (k === 'hub' ? places.hub : (places.boxes.get(k) ?? null))
        const put = (k: Who, v: Pt | null) =>
          setPlaces((cur) => {
            if (k === 'hub') return { ...cur, hub: v }
            const boxes = new Map(cur.boxes)
            if (v) boxes.set(k, v)
            else boxes.delete(k)
            return { ...cur, boxes }
          })
        for (const [k, v] of writes) {
          put(k, v)
          const save = k === 'hub' ? putSetting('map_hub', v) : k === 'unsorted' ? putSetting('map_unsorted', v) : placeOnMap(k, v.x, v.y)
          save.catch((err: unknown) => {
            put(k, prior(k))
            emit({ type: 'status', text: errorText(err) })
          })
        }
      },
    )
  }
  /** A header click that ends a drag must not also open the box. */
  const clickUnlessDragged = (go: () => void) => () => {
    if (moved.current) {
      moved.current = false
      return
    }
    go()
  }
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
        <div
          className="map-area"
          ref={(el) => {
            area.current = el
            canvas.viewportRef(el)
          }}
          onPointerDown={canvas.onPointerDown}
        >
          <CanvasControls percent={canvas.percent} onZoomIn={canvas.zoomIn} onZoomOut={canvas.zoomOut} onFit={canvas.fit} />
          <div className="map-ground" style={{ width: plan.width, height: plan.height, ...canvas.layerStyle }}>
            {plan.roads.map((s, i) => (
              <RoadPiece key={i} s={s} route={(byId.get(s.to)?.todos ?? 0) > 0} />
            ))}
            <button
              className="map-hub"
              style={{ left: plan.hub.x, top: plan.hub.y, width: plan.hub.w, height: plan.hub.h }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={clickUnlessDragged(() => emit({ type: 'page', page: 'today' }))}
            >
              <span className="map-head" onPointerDown={(e) => startDrag(e, 'hub', plan.hub)}>
                Today
              </span>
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
                  onPointerDown={(e) => e.stopPropagation()}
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
                    onPointerDown={(e) => startDrag(e, r.id, r)}
                    onClick={clickUnlessDragged(() => onOpenBox({ kind: 'node', node: b.id, title: b.name }))}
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
          />
        </>
      ) : null}
    </>
  )
}
