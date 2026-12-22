// Cyber HUD: the map view. Today is a dial at the center of a plan grid and the five workspaces stand around it
// as stacks of windows: an open window is a lit slab as tall as its memory, an asleep one a thin outline plate.
// Static SVG for the drawing (it only changes with the data), HTML for the labels so text never scales.

import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import type { Demo } from '../../useDemo'
import { fit, HALF_D, HALF_W, neighbor, PLACES, points, route, slabs, zoomAt, type Pt, type View } from './geo'
import { liveMem } from './helpers'
import { Frame, WorkspaceBody } from './parts'

type Ws = Demo['view']['workspaces'][number]
const PANEL = 324
const REACH = 1600
const ROUTES: Record<string, [number, 'a' | 'b']> = {
  research: [1, 'b'],
  academic: [1, 'b'],
  internships: [1, 'a'],
  realtorch: [1, 'b'],
  prep: [3, 'a'],
}

/** The plan grid, every fourth line brighter. */
const Grid = memo(function Grid() {
  const lines = []
  for (let i = -REACH; i <= REACH; i += 40) {
    const major = i % 160 === 0
    lines.push(
      <path key={i} className={major ? 'ch-grid-major' : 'ch-grid'} d={`M${i - REACH} ${-REACH / 2}L${i + REACH} ${REACH / 2}M${i + REACH} ${-REACH / 2}L${i - REACH} ${REACH / 2}`} />,
    )
  }
  return <g>{lines}</g>
})

function Route({ id, mem, on }: { id: string; mem: number; on: boolean }) {
  const pts = route(PLACES[id], ...ROUTES[id])
  return (
    <g className="ch-route" data-live={mem > 0 || undefined} data-on={on || undefined}>
      <polyline className="ch-route-out" points={points(pts)} />
      <polyline className="ch-route-in" points={points(pts)} />
      {/* One pulse runs the route when this place's open memory changes. */}
      <polyline key={mem} className="ch-route-pulse" points={points(pts)} pathLength={100} />
      {pts.slice(1, -1).map((p, i) => (
        <ellipse key={i} className="ch-route-joint" cx={p.x} cy={p.y} rx={9} ry={4.5} />
      ))}
    </g>
  )
}

function Stack({ ws, on, hover }: { ws: Ws; on: boolean; hover: boolean }) {
  const p = PLACES[ws.id]
  const W = HALF_W
  const D = HALF_D
  const at = (x: number, y: number, z: number): Pt => ({ x: p.x + x, y: p.y + y - z })
  const pad = 1.24
  return (
    <g className="ch-stack" data-on={on || undefined} data-hover={hover || undefined}>
      <polygon className="ch-pad" points={points([at(-W * pad, 0, 0), at(0, D * pad, 0), at(W * pad, 0, 0), at(0, -D * pad, 0)])} />
      {slabs(ws.windows).map((s) => (
        <g key={s.index} className={s.live ? 'ch-slab ch-slab-live' : 'ch-slab'}>
          <polygon className="ch-face-l" points={points([at(-W, 0, s.z0), at(0, D, s.z0), at(0, D, s.z1), at(-W, 0, s.z1)])} />
          <polygon className="ch-face-r" points={points([at(W, 0, s.z0), at(0, D, s.z0), at(0, D, s.z1), at(W, 0, s.z1)])} />
          <polygon className="ch-face-t" points={points([at(-W, 0, s.z1), at(0, D, s.z1), at(W, 0, s.z1), at(0, -D, s.z1)])} />
        </g>
      ))}
    </g>
  )
}

/** Today: a dial cut into one wedge per to do, the done ones lit pink. */
function Dial({ done, total }: { done: number; total: number }) {
  const R = 84
  const rim = (t: number): Pt => ({ x: Math.cos(t) * R, y: (Math.sin(t) * R) / 2 })
  const T = 14
  return (
    <g className="ch-dial">
      <path className="ch-dial-side" d={`M${-R} ${-T}V0A${R} ${R / 2} 0 0 0 ${R} 0V${-T}`} />
      {Array.from({ length: total }, (_, i) => {
        const a = (i / total) * Math.PI * 2 - Math.PI / 2
        const b = ((i + 1) / total) * Math.PI * 2 - Math.PI / 2
        const p = rim(a)
        const q = rim(b)
        return (
          <path
            key={i}
            className={i < done ? 'ch-wedge ch-wedge-done' : 'ch-wedge'}
            d={`M0 ${-T}L${p.x} ${p.y - T}A${R} ${R / 2} 0 ${total < 2 ? 1 : 0} 1 ${q.x} ${q.y - T}Z`}
          />
        )
      })}
    </g>
  )
}

export function Field({ d }: { d: Demo }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 980, h: 800 })
  const [moved, setMoved] = useState<View | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const drag = useRef<{ x: number; y: number; from: View; on: boolean } | null>(null)
  const dragged = useRef(false)

  const list = d.view.workspaces
  const sel = list[d.state.wsIndex] ?? list[0]
  const home = fit(size.w, size.h, PANEL)
  const v = moved ?? home

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const zoom = (f: number, cx = (size.w - PANEL) / 2, cy = size.h / 2) => setMoved((m) => zoomAt(m ?? home, f, cx, cy))
  const select = (id: string) => {
    d.selectWorkspace(list.findIndex((w) => w.id === id))
    const p = PLACES[id]
    const x = p.x * v.k + v.x
    const y = p.y * v.k + v.y
    // A place picked off screen comes into view.
    if (x < 60 || x > size.w - PANEL - 60 || y < 60 || y > size.h - 90) setMoved({ k: v.k, x: (size.w - PANEL) / 2 - p.x * v.k, y: size.h / 2 - p.y * v.k })
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  const wheel = useRef<(e: WheelEvent) => void>(() => {})
  useEffect(() => {
    keys.current = (e) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || d.state.switcherOpen || t.closest('input, textarea, .ch-control, [role=radiogroup]')) return
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (dir) select(neighbor(list.map((w) => w.id), sel.id, dir[0], dir[1]))
      else if (e.key === '+' || e.key === '=') zoom(1.2)
      else if (e.key === '-') zoom(1 / 1.2)
      else if (e.key === '0') setMoved(null)
      else return
      e.preventDefault()
    }
    wheel.current = (e) => {
      if ((e.target as HTMLElement).closest('.ch-spot-panel')) return
      e.preventDefault()
      const r = box.current!.getBoundingClientRect()
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
  })
  useEffect(() => {
    const el = box.current
    const onKey = (e: KeyboardEvent) => keys.current(e)
    const onWheel = (e: WheelEvent) => wheel.current(e)
    window.addEventListener('keydown', onKey)
    el?.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKey)
      el?.removeEventListener('wheel', onWheel)
    }
  }, [])

  const down = (e: RPointerEvent) => {
    dragged.current = false
    if (e.button !== 0 || (e.target as HTMLElement).closest('.ch-spot-panel, .ch-zoom')) return
    drag.current = { x: e.clientX, y: e.clientY, from: v, on: false }
  }
  const move = (e: RPointerEvent) => {
    const g = drag.current
    if (!g) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.on) {
      if (Math.hypot(dx, dy) < 5) return
      g.on = true
      dragged.current = true
      box.current?.setPointerCapture(e.pointerId)
    }
    const hold = (n: number, mid: number) => Math.max(mid - 420 * g.from.k, Math.min(mid + 420 * g.from.k, n))
    setMoved({ k: g.from.k, x: hold(g.from.x + dx, (size.w - PANEL) / 2), y: hold(g.from.y + dy, size.h / 2) })
  }
  const up = () => {
    drag.current = null
  }

  const dc = d.view.doneCount
  // Far places first, so nearer stacks stand in front.
  const order = [...list].filter((w) => PLACES[w.id]).sort((a, b) => PLACES[a.id].y - PLACES[b.id].y)
  const pos = (p: Pt, drop: number) => ({ transform: `translate(${Math.round(p.x * v.k + v.x)}px, ${Math.round((p.y + drop) * v.k + v.y)}px) translateX(-50%)` })

  return (
    <div
      ref={box}
      className="ch-field"
      role="group"
      aria-label="Map of workspaces around Today"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={(e) => {
        if (dragged.current) e.stopPropagation()
        dragged.current = false
      }}
    >
      <svg className="ch-field-svg" width={size.w} height={size.h} aria-hidden>
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
          <Grid />
          {order.map((w) => (
            <Route key={w.id} id={w.id} mem={liveMem(w.windows)} on={w.id === sel.id} />
          ))}
          <Dial done={dc.done} total={dc.total} />
          {order.map((w) => (
            <g key={w.id} className="ch-hit" onClick={() => select(w.id)} onPointerEnter={() => setHover(w.id)} onPointerLeave={() => setHover(null)}>
              <Stack ws={w} on={w.id === sel.id} hover={w.id === hover} />
            </g>
          ))}
        </g>
      </svg>

      <button type="button" className="ch-spot ch-spot-hub" style={pos({ x: 0, y: 0 }, HALF_D + 14)} onClick={() => d.go('today')}>
        <span className="ch-h2">Today</span>
        <span className="ch-spot-line">
          {dc.done} of {dc.total} to dos done
        </span>
      </button>
      {order.map((w) => {
        const open = w.todos.filter((t) => !t.done)
        const urgent = open.filter((t) => t.urgent).length
        return (
          <button
            key={w.id}
            type="button"
            className="ch-spot"
            aria-pressed={w.id === sel.id}
            data-hover={w.id === hover || undefined}
            style={pos(PLACES[w.id], HALF_D * 1.24 + 6)}
            onClick={() => select(w.id)}
            onPointerEnter={() => setHover(w.id)}
            onPointerLeave={() => setHover(null)}
          >
            <span className="ch-spot-head">
              <span className="ch-h2">{w.name}</span>
              <span className="ch-word-state">{w.state}</span>
            </span>
            <span className="ch-spot-line">
              {w.live} of {w.windows.length} open, <span className="ch-num">{liveMem(w.windows).toFixed(2)} GB</span>
            </span>
            <span className="ch-spot-line">
              {open.length === 1 ? '1 to do' : `${open.length} to dos`}
              {urgent > 0 && <span className="ch-due">{urgent} urgent</span>}
            </span>
          </button>
        )
      })}

      <div className="ch-spot-panel">
        <Frame tag={sel.short} focal label={`${sel.name}, selected`}>
          <WorkspaceBody d={d} ws={sel} full />
        </Frame>
      </div>

      <div className="ch-corner">
      <div className="ch-zoom" role="group" aria-label="Zoom">
        <button type="button" className="ch-mini" aria-label="Zoom out" onClick={() => zoom(1 / 1.2)}>
          −
        </button>
        <span className="ch-num">{Math.round((v.k / home.k) * 100)}%</span>
        <button type="button" className="ch-mini" aria-label="Zoom in" onClick={() => zoom(1.2)}>
          +
        </button>
        <button type="button" className="ch-mini" disabled={moved === null} onClick={() => setMoved(null)}>
          Fit
        </button>
      </div>
      <dl className="ch-legend">
        <div>
          <dt className="ch-key-open" />
          <dd>Open window, as tall as its memory</dd>
        </div>
        <div>
          <dt className="ch-key-asleep" />
          <dd>Asleep window</dd>
        </div>
      </dl>
      </div>
    </div>
  )
}
