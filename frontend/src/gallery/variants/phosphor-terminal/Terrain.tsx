// The Map's hero: the city drawn as SVG lines. It turns in quarter turns (a short sweep, or at once with reduced
// motion) and redraws only when the city, the selection or the pointed-at building changes.

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { DemoView } from '../../demo'
import { HALF, buildCity, todayTower, type Building } from './city'
import { depth, drawPrism, path, project, type Camera, type P2 } from './iso'

const VIEW = { w: 980, h: 520 }
const BASE = (37 * Math.PI) / 180
const camera = (turn: number): Camera => ({ theta: BASE + (turn * Math.PI) / 2, scale: 25.5, tilt: 0.5, cx: VIEW.w / 2, cy: 318 })

function useTurn(target: number) {
  const [turn, setTurn] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (from.current === target) return
    const start = from.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = still ? 1 : Math.min(1, (t - t0) / 420)
      const now = start + (target - start) * (1 - (1 - k) ** 3)
      from.current = k === 1 ? target : now
      setTurn(from.current)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return { turn, turning: turn !== target }
}

type Props = {
  workspaces: DemoView['workspaces']
  /** Changes when anything drawn from the workspaces changes; the only data the memo compares. */
  sig: string
  done: number
  total: number
  selected: number
  turn: number
  hot: string | null
  showTodos: boolean
  onHot: (key: string | null) => void
  onSelect: (index: number) => void
  onFlip: (ws: number, index: number) => void
  onToday: () => void
}

type Label = { index: number; right: boolean; y: number; anchor: P2 }

/** One label per district in the side margins, pushed apart so none touch. */
function labels(cam: Camera, city: ReturnType<typeof buildCity>): Label[] {
  const list = city.map((d) => {
    const anchor = project(cam, d.edge[0], d.edge[1])
    const up = anchor[1] < cam.cy
    return { index: d.index, right: anchor[0] > cam.cx, y: anchor[1] + (up ? -66 : 34), anchor }
  })
  for (const right of [false, true]) {
    const side = list.filter((l) => l.right === right).sort((a, b) => a.y - b.y)
    side.forEach((l, i) => {
      l.y = Math.max(l.y, i ? side[i - 1].y + 62 : 96)
    })
    for (let i = side.length - 1; i >= 0; i--) side[i].y = Math.min(side[i].y, i === side.length - 1 ? VIEW.h - 66 : side[i + 1].y - 62)
  }
  return list
}

const enter = (run: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  run()
}

function Terrain(p: Props) {
  const { turn, turning } = useTurn(p.turn)
  const cam = useMemo(() => camera(turn), [turn])
  const city = useMemo(() => buildCity(p.workspaces, p.showTodos), [p.sig, p.showTodos]) // eslint-disable-line react-hooks/exhaustive-deps
  const ground = useMemo(() => {
    let d = ''
    for (let i = -HALF; i <= HALF; i++) {
      d += path([project(cam, i, -HALF), project(cam, i, HALF)], false)
      d += path([project(cam, -HALF, i), project(cam, HALF, i)], false)
    }
    return d
  }, [cam])
  const drawn = useMemo(
    () =>
      city.map((d) => ({
        ...d,
        path: path(d.plot.map(([x, y]) => project(cam, x, y))),
        // Lines every half cell across the plot, shown when it is selected.
        fill: (() => {
          const [a, , c] = d.plot
          let s = ''
          for (let y = a[1] + 0.5; y < c[1]; y += 0.5) s += path([project(cam, a[0], y), project(cam, c[0], y)], false)
          return s
        })(),
      })),
    [city, cam],
  )
  const tower = useMemo(() => {
    const t = todayTower(p.done, p.total)
    return { base: drawPrism(cam, t.base), floors: t.floors.map((f) => ({ ...drawPrism(cam, f.solid, 5), lit: f.lit })) }
  }, [cam, p.done, p.total])
  const blocks = useMemo(() => {
    const all = city.flatMap((d) =>
      d.buildings.map((b) => ({
        b,
        ws: d.index,
        near: depth(cam, b.at[0], b.at[1]),
        solids: [...b.solids].sort((m, n) => m.z0 - n.z0 || depth(cam, ...mid(m.base)) - depth(cam, ...mid(n.base))).map((s) => drawPrism(cam, s)),
      })),
    )
    return all.sort((a, b) => a.near - b.near)
  }, [city, cam])
  const marks = useMemo(() => labels(camera(p.turn), city), [p.turn, city])

  const block = ({ b, ws, solids }: { b: Building; ws: number; solids: ReturnType<typeof drawPrism>[] }) => {
    const shapes = solids.map((s, i) => (
      <g key={i}>
        {s.faces.map((f, j) => (
          <path key={j} d={f} className="pt-face" />
        ))}
        {b.live && <path d={s.hatch} className="pt-hatch" />}
      </g>
    ))
    const on = ws === p.selected || undefined
    if (b.kind === 'todo')
      return (
        <g key={b.key} className="pt-todo" data-ws={p.workspaces[ws].id} data-on={on} data-urgent={b.urgent || undefined}>
          {shapes}
        </g>
      )
    const w = p.workspaces[ws].windows[b.index]
    const flip = () => p.onFlip(ws, b.index)
    return (
      <g
        key={b.key}
        className="pt-bld"
        data-ws={p.workspaces[ws].id}
        data-live={b.live || undefined}
        data-on={on}
        data-hot={p.hot === b.key || undefined}
        data-key={b.key}
        role="button"
        tabIndex={on ? 0 : -1}
        aria-label={`${b.live ? 'Sleep' : 'Wake'} ${w.title}, ${w.app}, ${w.memGb} GB`}
        onClick={flip}
        onKeyDown={enter(flip)}
        onPointerEnter={() => p.onHot(b.key)}
        onPointerLeave={() => p.onHot(null)}
        onFocus={() => p.onHot(b.key)}
        onBlur={() => p.onHot(null)}
      >
        {shapes}
      </g>
    )
  }

  return (
    <svg className="pt-city" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} data-turning={turning || undefined} role="group" aria-label="Workspaces as a city">
      <path d={ground} className="pt-ground" />
      {drawn.map((d) => (
        <g key={d.id} className="pt-plot" data-on={d.index === p.selected || undefined} data-ws={d.id} onClick={() => p.onSelect(d.index)}>
          <path d={d.path} className="pt-plot-area" />
          {d.index === p.selected && <path d={d.fill} className="pt-plot-fill" />}
        </g>
      ))}
      <g className="pt-marks">
        {marks.map((m) => {
          const ws = p.workspaces[m.index]
          const edge = m.right ? VIEW.w - 4 : 4
          const inner = m.right ? edge - 118 : edge + 118
          const select = () => p.onSelect(m.index)
          return (
            <g
              key={ws.id}
              className="pt-mark"
              data-ws={ws.id}
              data-on={m.index === p.selected || undefined}
              role="button"
              tabIndex={0}
              aria-pressed={m.index === p.selected}
              aria-label={`Select ${ws.name}`}
              onClick={select}
              onKeyDown={enter(select)}
            >
              <rect x={m.right ? inner : edge} y={m.y - 22} width={118} height={48} className="pt-mark-hit" />
              <path d={path([[edge, m.y + 5], [inner, m.y + 5], m.anchor], false)} className="pt-mark-line" />
              <text x={edge} y={m.y - 4} textAnchor={m.right ? 'end' : 'start'} className="pt-mark-name">
                {ws.name}
              </text>
              <text x={edge} y={m.y + 22} textAnchor={m.right ? 'end' : 'start'} className="pt-mark-sub">
                {ws.live} of {ws.windows.length} live
              </text>
            </g>
          )
        })}
      </g>
      {blocks.filter((x) => x.near < 0).map(block)}
      <g
        className="pt-tower"
        role="button"
        tabIndex={0}
        aria-label={`Open Today, ${p.done} of ${p.total} to dos done`}
        data-hot={p.hot === 'today' || undefined}
        onClick={p.onToday}
        onKeyDown={enter(p.onToday)}
        onPointerEnter={() => p.onHot('today')}
        onPointerLeave={() => p.onHot(null)}
        onFocus={() => p.onHot('today')}
        onBlur={() => p.onHot(null)}
      >
        {tower.base.faces.map((f, i) => (
          <path key={i} d={f} className="pt-face" />
        ))}
        {tower.floors.map((f, i) => (
          <g key={i} data-lit={f.lit || undefined} className="pt-floor">
            {f.faces.map((x, j) => (
              <path key={j} d={x} className="pt-face" />
            ))}
          </g>
        ))}
      </g>
      {blocks.filter((x) => x.near >= 0).map(block)}
    </svg>
  )
}

function mid(base: P2[]): P2 {
  return [base.reduce((n, q) => n + q[0], 0) / base.length, base.reduce((n, q) => n + q[1], 0) / base.length]
}

const KEYS = ['sig', 'done', 'total', 'selected', 'turn', 'hot', 'showTodos'] as const
export default memo(Terrain, (a, b) => KEYS.every((k) => a[k] === b[k]))
