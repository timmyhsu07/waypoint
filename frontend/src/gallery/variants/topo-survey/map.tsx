// Topo survey, Map: a plan of the workspaces as surveyed hills. A hill's height is the memory of its live
// windows; its dashed outline is where the hill would reach with every window live. Window marks ring each
// summit (filled live, hollow asleep) and flip on click; the station panel shows the selected workspace.

import { memo, useMemo, type KeyboardEvent } from 'react'
import type { Demo } from '../../useDemo'
import type { WorkspaceView } from '../../demo'
import { PLAN_H, PLAN_W, contours, hillOf, labelPoint, parseCoords, radiusAt, type Contour, type Hill } from './field'
import type { Settings } from './settings'

const M = { l: 124, t: 24, r: 24, b: 34 }
const fmt = (n: number) => n.toFixed(2)
/** Window marks ring the summit, starting south-east; lobes and marks share these bearings. */
const windowAngle = (k: number, n: number) => (k / n) * Math.PI * 2 + Math.PI / 4
const liveGb = (w: WorkspaceView) => w.windows.filter((x) => x.mode === 'live').reduce((n, x) => n + x.memGb, 0)
const WIN_R = 44

function onKeys(fn: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fn()
    }
  }
}

/** The contour lines; redrawn only when a hill's height or the interval changes. */
const ContourLines = memo(function ContourLines({ list, sig }: { list: Contour[]; sig: string }) {
  return (
    <g key={sig} className="ts-contours">
      {list.map((c) => (
        <path key={c.level} d={c.d} className={c.index ? 'ts-cl ts-cl-index' : 'ts-cl'} />
      ))}
    </g>
  )
})

/** Index elevations, set into a gap cut in their line; drawn above the summits so nothing crosses them. */
const IndexLabels = memo(function IndexLabels({ list, hills, bearings }: { list: Contour[]; hills: Hill[]; bearings: number[] }) {
  const labels: { x: number; y: number; text: string; key: string }[] = []
  for (const c of list) {
    if (!c.index) continue
    for (const [i, h] of hills.entries()) {
      if (h.height < c.level + 0.06) continue
      const p = labelPoint(hills, h, c.level, bearings[i])
      if (p) labels.push({ x: p[0], y: p[1], text: c.level.toFixed(1), key: `${h.id}-${c.level}` })
    }
  }
  return (
    <g aria-hidden="true">
      {labels.map((l) => (
        <g key={l.key} transform={`translate(${l.x} ${l.y})`}>
          <rect x={-17} y={-9} width={34} height={18} className="ts-gap" />
          <text className="ts-elev" textAnchor="middle" dy={5}>
            {l.text}
          </text>
        </g>
      ))}
    </g>
  )
})

function Graticule({ show, coords }: { show: boolean; coords: string }) {
  const c = parseCoords(coords)
  if (!c) return null
  // The plan spans 0.012° of longitude and 0.006° of latitude around the sample place.
  const lon0 = c.lon - 0.006
  const lat0 = c.lat + 0.003
  const xs = [0.001, 0.003, 0.005, 0.007, 0.009, 0.011].map((k) => ({ x: (k / 0.012) * PLAN_W, v: lon0 + k }))
  const ys = [0.0005, 0.0015, 0.0025, 0.0035, 0.0045, 0.0055].map((k) => ({ y: (k / 0.006) * PLAN_H, v: lat0 - k }))
  return (
    <g className="ts-grat" aria-hidden="true">
      {xs.map((t) => (
        <g key={t.x}>
          <line x1={t.x} x2={t.x} y1={-6} y2={0} />
          <line x1={t.x} x2={t.x} y1={PLAN_H} y2={PLAN_H + 6} />
          <text x={t.x} y={PLAN_H + 20} textAnchor="middle" className="ts-tick">
            {Math.abs(t.v).toFixed(4)}° W
          </text>
        </g>
      ))}
      {ys.map((t) => (
        <g key={t.y}>
          <line x1={-6} x2={0} y1={t.y} y2={t.y} />
          <line x1={PLAN_W} x2={PLAN_W + 6} y1={t.y} y2={t.y} />
          <text x={-10} y={t.y + 4} textAnchor="end" className="ts-tick">
            {t.v.toFixed(4)}° N
          </text>
        </g>
      ))}
      {show &&
        xs.flatMap((a) =>
          ys.map((b) => <path key={`${a.x}-${b.y}`} className="ts-cross" d={`M${a.x - 6} ${b.y}h12M${a.x} ${b.y - 6}v12`} />),
        )}
    </g>
  )
}

function Summit({ d, w, h, i, selected, interval }: { d: Demo; w: WorkspaceView; h: Hill; i: number; selected: boolean; interval: number }) {
  const outline = radiusAt(h.full, h.sigma, interval)
  const n = w.windows.length
  // The name plate sits above the summit: its fill cuts a gap in the contours under it.
  const plate = Math.round(w.name.length * 9 + 62)
  return (
    <g>
      {outline > 0 && <circle cx={h.x} cy={h.y} r={outline} className="ts-outline" />}
      {selected && (
        <g className="ts-sel" aria-hidden="true">
          <circle cx={h.x} cy={h.y} r={24} />
        </g>
      )}
      {w.windows.map((win, k) => {
        const a = windowAngle(k, n)
        const x = h.x + Math.cos(a) * WIN_R
        const y = h.y + Math.sin(a) * WIN_R
        const flip = () => d.flipWindow(w.id, win.index)
        return (
          <g
            key={k}
            className="ts-win"
            role="button"
            tabIndex={0}
            aria-label={`${win.app} ${win.title}, ${win.mode === 'live' ? 'live' : 'asleep'}, ${fmt(win.memGb)} GB. ${win.mode === 'live' ? 'Sleep' : 'Wake'} it`}
            onClick={flip}
            onKeyDown={onKeys(flip)}
          >
            <title>{`${win.app}: ${win.title}, ${fmt(win.memGb)} GB`}</title>
            <circle cx={x} cy={y} r={10} className="ts-hit" />
            <circle cx={x} cy={y} r={4} className={win.mode === 'live' ? 'ts-dot-live' : 'ts-dot-asleep'} />
          </g>
        )
      })}
      <g
        className="ts-summit"
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`${w.name}, ${fmt(h.height)} GB live. Select`}
        onClick={() => d.selectWorkspace(i)}
        onKeyDown={onKeys(() => d.selectWorkspace(i))}
      >
        <circle cx={h.x} cy={h.y} r={18} className="ts-hit" />
        <path d={`M${h.x} ${h.y - 6}L${h.x + 6} ${h.y + 4.5}L${h.x - 6} ${h.y + 4.5}Z`} className={h.height > 0 ? 'ts-tri' : 'ts-tri ts-tri-open'} />
        <g transform={`translate(${h.x - plate / 2} ${h.y - 82})`}>
          <rect width={plate} height={26} className="ts-plate" />
          <text x={8} y={18} className="ts-hill-name">
            {w.name}
          </text>
          <text x={plate - 8} y={18} textAnchor="end" className="ts-spot">
            {fmt(h.height)}
          </text>
          {w.urgent && <path d={`M${plate + 8} 6l7 12h-14z`} className="ts-bench" transform="translate(6 0)" />}
        </g>
      </g>
    </g>
  )
}

function Legend({ interval }: { interval: number }) {
  return (
    <section className="ts-panel" aria-labelledby="ts-legend-h">
      <h2 id="ts-legend-h" className="ts-label">
        Legend
      </h2>
      <dl className="ts-legend">
        <dt><svg viewBox="0 0 36 12"><path d="M0 6h36" className="ts-cl" /></svg></dt>
        <dd>Contour, every {interval} GB of live memory</dd>
        <dt><svg viewBox="0 0 36 12"><path d="M0 6h36" className="ts-cl ts-cl-index" /></svg></dt>
        <dd>Index contour, every 0.5 GB, labelled</dd>
        <dt><svg viewBox="0 0 36 12"><path d="M0 6h36" className="ts-outline" /></svg></dt>
        <dd>Outline with every window live</dd>
        <dt><svg viewBox="0 0 36 12"><path d="M18 1l6 10h-12z" className="ts-tri" /></svg></dt>
        <dd>Summit, spot height in GB</dd>
        <dt><svg viewBox="0 0 36 12"><circle cx="12" cy="6" r="4" className="ts-dot-live" /><circle cx="26" cy="6" r="4" className="ts-dot-asleep" /></svg></dt>
        <dd>Window, live or asleep</dd>
        <dt><svg viewBox="0 0 36 12"><path d="M18 1l6 10h-12z" className="ts-bench" /></svg></dt>
        <dd>Needs action: an urgent to do</dd>
      </dl>
    </section>
  )
}

export function MapPage({ d, settings }: { d: Demo; settings: Settings }) {
  const ws = d.view.workspaces
  const interval = settings.interval === 'coarse' ? 0.25 : 0.1
  const heightsKey = ws.map((w) => liveGb(w).toFixed(3)).join(',')
  // Hills keep their identity until a height changes, so the contour memo holds while nothing moves.
  const hills = useMemo(
    () =>
      ws.map((w, i) => {
        const n = w.windows.length
        const lobes = w.windows
          .filter((x) => x.mode === 'live')
          .map((x) => ({ angle: windowAngle(x.index, n), weight: x.memGb / Math.max(w.memGb, 0.01) }))
        return hillOf(w.id, i, Number(liveGb(w).toFixed(3)), w.memGb, lobes)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [heightsKey],
  )
  // Index labels sit between the first two window marks, so they never land on one.
  const counts = ws.map((w) => w.windows.length).join(',')
  const bearings = useMemo(() => counts.split(',').map((n) => Math.PI / 4 + Math.PI / Math.max(1, Number(n))), [counts])
  const list = useMemo(() => contours(hills, interval), [hills, interval])
  const sig = hills.map((h) => h.height.toFixed(2)).join('-') + interval
  const sel = d.view.workspace
  const now = d.view.now
  const selLive = liveGb(sel)
  const total = ws.reduce((n, w) => n + liveGb(w), 0)
  const full = ws.reduce((n, w) => n + w.memGb, 0)
  return (
    <div className="ts-map">
      <section className="ts-sheet" aria-label="Plan of workspaces">
        <div className="ts-sheet-head">
          <h1 className="ts-h1">Plan of workspaces</h1>
          <span className="ts-label">
            {fmt(total)} of {fmt(full)} GB live
          </span>
        </div>
        <svg className="ts-plan" viewBox={`${-M.l} ${-M.t} ${PLAN_W + M.l + M.r} ${PLAN_H + M.t + M.b}`} role="group" aria-label="Plan">
          <rect x={0} y={0} width={PLAN_W} height={PLAN_H} className="ts-frame" />
          <Graticule show={settings.grid} coords={now.coords} />
          <ContourLines list={list} sig={sig} />
          {ws.map((w, i) => (
            <Summit key={w.id} d={d} w={w} h={hills[i]} i={i} selected={d.state.wsIndex === i} interval={interval} />
          ))}
          <IndexLabels list={list} hills={hills} bearings={bearings} />
        </svg>
        <dl className="ts-titleblock">
          <div>
            <dt className="ts-label">Surveyed</dt>
            <dd>
              {now.dateShort}, {now.time}
            </dd>
          </div>
          <div>
            <dt className="ts-label">Contour interval</dt>
            <dd>{interval} GB</dd>
          </div>
          <div>
            <dt className="ts-label">Height</dt>
            <dd>Memory of live windows</dd>
          </div>
          <div>
            <dt className="ts-label">Selected</dt>
            <dd>{sel.name}</dd>
          </div>
        </dl>
      </section>
      <aside className="ts-side">
        <section className="ts-panel" aria-labelledby="ts-station-h">
          <div className="ts-panel-head">
            <h2 id="ts-station-h" className="ts-h2">
              {sel.name}
            </h2>
            <span className="ts-label">{sel.state}</span>
          </div>
          <p className="ts-p2">{sel.sub}</p>
          <div className="ts-meter" aria-label={`${fmt(selLive)} of ${fmt(sel.memGb)} GB live`}>
            <span className="ts-spot-big">{fmt(selLive)}</span>
            <span className="ts-label"> of {fmt(sel.memGb)} GB live</span>
            <div className="ts-bar">
              <span style={{ width: `${(selLive / Math.max(sel.memGb, 0.01)) * 100}%` }} />
            </div>
          </div>
          <ul className="ts-wins">
            {sel.windows.map((win) => (
              <li key={win.index}>
                <button type="button" className="ts-win-row" onClick={() => d.flipWindow(sel.id, win.index)}>
                  <svg viewBox="0 0 10 10" aria-hidden="true">
                    <circle cx="5" cy="5" r="3.5" className={win.mode === 'live' ? 'ts-dot-live' : 'ts-dot-asleep'} />
                  </svg>
                  <span className="ts-win-t">
                    {win.app} <span className="ts-p2">{win.title}</span>
                  </span>
                  <span className="ts-mono-s">{fmt(win.memGb)}</span>
                  <span className="ts-mono-s ts-act">{win.mode === 'live' ? 'Sleep' : 'Wake'}</span>
                </button>
              </li>
            ))}
          </ul>
          {sel.next && (
            <p className="ts-next">
              <span className="ts-label">Next</span> {sel.next}
            </p>
          )}
          <div className="ts-row">
            <button type="button" className="ts-btn" onClick={d.openAll}>
              Wake all
            </button>
            <button type="button" className="ts-btn" onClick={d.park}>
              Park
            </button>
          </div>
        </section>
        <section className="ts-panel" aria-labelledby="ts-table-h">
          <h2 id="ts-table-h" className="ts-label">
            Spot heights
          </h2>
          <table className="ts-table">
            <thead>
              <tr>
                <th scope="col">Workspace</th>
                <th scope="col">Live GB</th>
                <th scope="col">Windows</th>
              </tr>
            </thead>
            <tbody>
              {ws.map((w, i) => (
                <tr key={w.id} aria-selected={d.state.wsIndex === i}>
                  <td>
                    <button type="button" className="ts-cell-btn" onClick={() => d.selectWorkspace(i)}>
                      {w.urgent && <span className="ts-flag" aria-label="needs action" />}
                      {w.name}
                    </button>
                  </td>
                  <td className="ts-num">{fmt(liveGb(w))}</td>
                  <td className="ts-num">
                    {w.live}/{w.windows.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <Legend interval={interval} />
      </aside>
    </div>
  )
}
