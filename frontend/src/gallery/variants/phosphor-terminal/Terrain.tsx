// The Map's hero: the city drawn as SVG lines, with a box for every workspace and for Today. It turns in quarter turns (a short sweep, or at once with reduced
// motion) and redraws only when the city, the selection or the pointed-at building changes.

import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { track } from '../../kit/drag'
import type { Ws } from '../../kit/hub'
import { count } from '../../kit/rules'
import { memWords } from '../../kit/memory'
import { useSmall } from '../../kit/useSmall'
import { PIECES, cars, lamps, panes, plaza, roof, skyline, stripes, track as rail, train } from './cityDetail'
import { clockSign, farNeon, signFor, trails } from './neon'
import { HALF, TOWER_PX_PER_GB, buildCity, kindOf, todayTower, type Building, type District } from './city'
import { along, heightAt, onPlot, onStreet, street, type Piece, type Street } from './roads'
import { Living, type Veil } from './Cars'
import { Sky, type Stand } from './Sky'
import { NEAR, nearPlates, nearView, type Plate } from './plates'
import { seedOf } from './designs'
import { seen, type Alive } from './Life'
import { Tower, useLater, useLooks, type Lot } from './Tower'
import { aliveOf, built, signOn } from './towers'
import { depth, drawPrism, path, project, type Camera, type P2 } from './iso'

export const VIEW = { w: 980, h: 520 }
const BASE = (37 * Math.PI) / 180
/** Workspaces made here settle outside the first blocks, so the view steps back for them. */
const looking = (turn: number, more: boolean): Camera => ({ theta: BASE + (turn * Math.PI) / 2, scale: more ? 18 : 25.5, tilt: 0.5, cx: VIEW.w / 2, cy: 318 })
const sides = new Map<string, Camera>()
/** The four sides it rests on are kept, and with them the buildings drawn from there (towers.ts, `built`). */
export function camera(turn: number, more: boolean): Camera {
  if (!Number.isInteger(turn)) return looking(turn, more)
  const key = `${((turn % 4) + 4) % 4}${more}`
  let c = sides.get(key)
  if (!c) sides.set(key, (c = looking(((turn % 4) + 4) % 4, more)))
  return c
}

export function useTurn(target: number) {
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

export type HubFacts = { todos: number; events: number; unread: number }
type Props = {
  workspaces: Ws[]
  /** Changes when anything drawn from the workspaces changes; the only data the memo compares. */
  sig: string
  done: number
  total: number
  facts: HubFacts
  /** The next event's workspace and time, pinned over its district. */
  next: { ws: string; label: string } | null
  selected: string
  turn: number
  hot: string | null
  showTodos: boolean
  /** Streets, cars, lamps, roofs, the train and the skyline. */
  detail: boolean
  /** The windows as the new buildings (designs.ts), with the city going on around them (Sprawl.tsx). */
  towers: boolean
  /** Cars and flyers on the roads. */
  traffic: boolean
  moves: boolean
  /** How much of the day has gone, 0 at 8 AM to 1 at 10 PM. */
  day: number
  /** The time, for the sign on Today's roof. */
  clock: string
  /** Boxes the user has moved, in the drawing's own units. */
  places: Record<string, { x: number; y: number }>
  /** The box a window row is held over. */
  over: string | null
  onHot: (key: string | null) => void
  onSelect: (id: string) => void
  onWindow: (ws: string, key: string) => void
  onOpen: (id: string) => void
  onPlace: (id: string, x: number, y: number) => void
  onToday: () => void
}

const PLATE = { w: 138, h: 66 }

/** One box per district in the side margins, and Today's, pushed apart so none touch. */
function plates(cam: Camera, city: District[], towerTop: number, on: (index: number) => Camera): Plate[] {
  const list: Plate[] = city.map((d) => {
    const anchor = project(on(d.index), d.edge[0], d.edge[1])
    const up = anchor[1] < cam.cy
    return { id: d.id, right: anchor[0] > cam.cx, y: anchor[1] + (up ? -72 : 24), anchor }
  })
  list.push({ id: 'today', right: false, y: 74, anchor: project(cam, 0, 0, towerTop) })
  for (const right of [false, true]) {
    const side = list.filter((l) => l.right === right).sort((a, b) => a.y - b.y)
    const gap = PLATE.h + 14
    side.forEach((l, i) => {
      l.y = Math.max(l.y, i ? side[i - 1].y + gap : 74)
    })
    for (let i = side.length - 1; i >= 0; i--) side[i].y = Math.min(side[i].y, i === side.length - 1 ? VIEW.h - 46 : side[i + 1].y - gap)
  }
  return list
}

const enter = (run: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  run()
}

/** A road's piece: the edge under it, its deck, and a line of light along each side. */
const Road = ({ of }: { of: Piece }) => (
  <>
    <path d={of.edge.map((q) => path(q)).join('')} className="pt-road-edge" />
    <path d={path(of.deck)} className="pt-road" />
    <path d={of.rails.map((q) => path(q, false)).join('')} className="pt-road-line" />
  </>
)

/** They rise when the Map is first shown; after that they stand. */
let risen = false

function Terrain(p: Props) {
  const { turn, turning } = useTurn(p.turn)
  const phone = useSmall()
  const more = p.workspaces.length > 5
  /** The finest drawing waits until a turn ends: every frame of one redraws the city. */
  const fine = p.detail && !turning
  const cam = useMemo(() => camera(turn, more), [turn, more])
  /** The city on many levels (roads.ts): each plot at its own height, with roads between and over them. */
  const layered = p.towers && p.detail
  const on = (index: number, c = cam) => (layered ? onPlot(c, index) : c)
  const city = useMemo(() => buildCity(p.workspaces, p.showTodos), [p.sig, p.showTodos]) // eslint-disable-line react-hooks/exhaustive-deps
  const ground = useMemo(() => {
    let d = ''
    if (layered) return d
    for (let i = -HALF; i <= HALF; i++) {
      d += path([project(cam, i, -HALF), project(cam, i, HALF)], false)
      d += path([project(cam, -HALF, i), project(cam, HALF, i)], false)
    }
    return d
  }, [cam, layered])
  // The streets beyond the city, fading out: scenery, so it carries no data.
  const far = useMemo(() => {
    const R = HALF + 12
    let d = ''
    if (layered) return d
    for (let i = -R; i <= R; i += 2) {
      d += path([project(cam, i, -R), project(cam, i, R)], false)
      d += path([project(cam, -R, i), project(cam, R, i)], false)
    }
    return d
  }, [cam, layered])
  const looks = useLooks(p.workspaces)
  const [fresh] = useState(!risen)
  useEffect(() => {
    risen = true
  }, [])
  const lots = useMemo(() => new Map(city.flatMap((d) => d.buildings.flatMap((b): [string, Lot][] => {
    const w = b.kind === 'window' && p.workspaces[d.index].windows[b.index]
    const look = w && looks.get(w.key)
    return look && b.foot ? [[b.key, { look, at: b.at, w: b.foot.w, d: b.foot.d, turn: 0 }]] : []
  }))), [city, looks]) // eslint-disable-line react-hooks/exhaustive-deps
  const high = (b: Building) => (b.closed ? 3 : Math.max(8, (b.foot?.gb ?? 0) * TOWER_PX_PER_GB))
  const drawn = useMemo(
    () =>
      city.map((d) => ({
        ...d,
        path: path(d.plot.map(([x, y]) => project(on(d.index), x, y))),
        // Lines every half cell across the plot, shown when it is selected.
        fill: (() => {
          const [a, , c] = d.plot
          let s = ''
          for (let y = a[1] + 0.5; y < c[1]; y += 0.5) s += path([project(on(d.index), a[0], y), project(on(d.index), c[0], y)], false)
          return s
        })(),
      })),
    [city, cam, layered], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const tower = useMemo(() => {
    const t = todayTower(p.done, p.total)
    return { top: t.floors.at(-1)?.solid.z1 ?? 9, base: drawPrism(cam, t.base), floors: t.floors.map((f) => ({ ...drawPrism(cam, f.solid, 5), lit: f.lit })), walks: p.detail ? plaza(cam) : '', sign: p.detail ? clockSign(cam, t.floors.at(-1)?.solid.z1 ?? 9, p.clock) : null }
  }, [cam, p.done, p.total, p.detail, p.clock])
  /** A new building's sign, for the light it throws. */
  const standOn = (index: number, b: Building) => {
    const w = p.workspaces[index].windows[b.index]
    const lot = lots.get(b.key)
    return { sign: p.detail && w && lot && !b.closed ? signOn(on(index), { ...lot, seed: seedOf(w.key) }, high(b), w.key, b.index, kindOf(w.app), w.app, b.live) : null, roof: [] as string[] }
  }
  const blocks = useMemo(() => {
    const all = city.flatMap((d) =>
      d.buildings.map((b) => ({
        b,
        ws: d.id,
        cam: on(d.index),
        near: depth(cam, b.at[0], b.at[1]),
        solids: p.towers && b.kind === 'window' ? [] : [...b.solids].sort((m, n) => m.z0 - n.z0 || depth(cam, ...mid(m.base)) - depth(cam, ...mid(n.base))).map((s, i) => ({ ...drawPrism(on(d.index), s), panes: fine && b.live ? panes(on(d.index), s, b.index * 31 + d.index * 7 + i) : '' })),
        ...(p.towers && b.kind === 'window' ? standOn(d.index, b) : dress(on(d.index), b, p.detail ? p.workspaces[d.index].windows[b.index]?.app : undefined)),
      })),
    )
    return all.sort((a, b) => a.near - b.near)
  }, [city, cam, p.detail, fine, p.towers, lots]) // eslint-disable-line react-hooks/exhaustive-deps
  const extra = useMemo(() => {
    if (!fine) return null
    const far = p.towers ? [] : skyline(more)
    const low = far.map((s) => ({ near: depth(cam, ...mid(s.base)), z: s.z0, d: drawPrism(cam, s, 9) }))
    return {
      stripes: stripes(cam),
      trails: layered ? [] : trails(cam, HALF),
      farNeon: farNeon(cam, far),
      curbs: city.map((d) => path([[0.22, 0.22], [-0.22, 0.22], [-0.22, -0.22], [0.22, -0.22]].map(([x, y], i) => project(on(d.index), d.plot[i][0] + x, d.plot[i][1] + y)))),
      skyline: low.sort((a, b) => a.near - b.near || a.z - b.z).map((x) => x.d),
    }
  }, [fine, more, cam, city, p.towers])
  /** The small things that stand among the buildings, each with its own depth. */
  const small = useMemo(() => {
    if (!p.detail) return []
    const out: { near: number; el: ReactNode }[] = []
    city.forEach((d) => {
      const ws = p.workspaces[d.index]
      const lit = ws.windows.some((w) => w.status === 'open') || undefined
      if (fine) cars(ws, d.index).forEach((s, i) => {
        const at = mid(s.base)
        out.push({ near: depth(cam, ...at), el: <path key={`${d.id}:car:${i}`} className="pt-car" data-ws={d.id} data-on={d.id === p.selected || undefined} d={drawPrism(on(d.index), s).faces.join('')} /> })
      })
      if (fine) lamps(d.index).forEach(([x, y], i) => {
        const [a, b] = project(on(d.index), x, y, 10)
        out.push({
          near: depth(cam, x, y),
          el: (
            <g key={`${d.id}:lamp:${i}`} className="pt-lamp" data-lit={lit}>
              <path d={path([project(on(d.index), x, y), [a, b]], false)} />
              <circle cx={a} cy={b} r={lit ? 1.5 : 1} />
            </g>
          ),
        })
      })
    })
    for (let i = 0; i < PIECES; i++) {
      const t = rail(cam, i)
      out.push({ near: depth(cam, ...t.at), el: <g key={`rail:${i}`} className="pt-rail"><path d={t.post} /><path d={t.deck} className="pt-face" /></g> })
    }
    train(p.day).forEach((c, i) => {
      const s = drawPrism(cam, c.solid, 3.5)
      // Just over the deck it stands on.
      out.push({ near: depth(cam, ...c.at) + 0.9, el: <g key={`train:${i}`} className="pt-train"><path d={s.faces.join('')} /></g> })
    })
    return out
  }, [p.detail, fine, p.day, p.selected, p.sig, cam, city]) // eslint-disable-line react-hooks/exhaustive-deps
  const marks = useMemo(() => plates(camera(p.turn, more), city, tower.top, (i) => on(i, camera(p.turn, more))), [p.turn, more, city, tower.top, layered]) // eslint-disable-line react-hooks/exhaustive-deps
  /** The lights that come and go, on whatever nothing stands in front of. */
  const later = useLater()
  const alive = useMemo((): Alive[] => {
    if (!later || !fine || !p.towers || !p.moves) return []
    const half = 1.75 * cam.scale
    const [tx, ty] = project(cam, 0, 0, tower.top + 40)
    const middleTower: P2[] = [[tx - half, ty], [tx + half, ty], [tx + half, cam.cy + 20], [tx - half, cam.cy + 20]]
    const all = blocks.map((x) => {
      const w = x.b.kind === 'window' ? p.workspaces.find((s) => s.id === x.ws)?.windows[x.b.index] : undefined
      const lot = lots.get(x.b.key)
      const art = w && lot ? built(x.cam, w.key, { ...lot, seed: seedOf(w.key) }, high(x.b), x.b.live) : null
      return { x, art, walls: art ? art.walls : x.b.solids.flatMap((s) => [s.base.map(([a, b]) => project(x.cam, a, b, s.z1)), s.base.map(([a, b]) => project(x.cam, a, b, s.z0))]) }
    })
    return all.flatMap(({ x, art }, i) => {
      if (!art || !x.b.live) return []
      const front = all.slice(i + 1).flatMap((y) => (y.x.sign ? [...y.walls, y.x.sign.quad] : y.walls))
      if (x.near < 0) front.push(middleTower)
      return [seen(aliveOf(x.b.key, art, x.sign), front)]
    })
  }, [later, fine, p.towers, p.moves, blocks, lots, cam, tower.top]) // eslint-disable-line react-hooks/exhaustive-deps
  const byId = (id: string) => p.workspaces.find((w) => w.id === id)
  // ---- the roads among the workspaces: streets between the plots, and the expressway over them
  const roads = useMemo(() => {
    if (!layered) return null
    const [over, wide, short] = [street(false, 0), street(true, 0), street(true, -1)]
    const flat = (s: Street, a: number, b: number) => along(cam, s, a, b, () => 0)
    const streets = [flat({ ...street(false, -1), wide: 0.44 }, -3.05, 3.05), flat({ ...over, wide: 0.44 }, -HALF, HALF), flat({ ...wide, wide: 0.44 }, -HALF, HALF), flat({ ...short, wide: 0.44 }, -HALF, 3.05)]
    const seen = new Map<number, number>()
    const z = (u: number) => heightAt(cam, over, u, seen)
    // It goes on in front of the workspaces, where the canvas behind them can't draw it.
    const ahead = depth(cam, over.at, HALF) > depth(cam, over.at, -HALF)
    const [from, to] = ahead ? [-HALF, HALF + 7] : [-HALF - 7, HALF]
    const n = Math.round((to - from) / 1.5)
    const bridge = Array.from({ length: n }, (_, i) => {
      const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]
      return { near: depth(cam, ...onStreet(over, (a + b) / 2)), d: along(cam, over, a, b, z), post: i % 4 === 2 ? path([project(cam, ...onStreet(over, (a + b) / 2), z((a + b) / 2) - 4), project(cam, ...onStreet(over, (a + b) / 2))], false) : '' }
    })
    return { streets, bridge, over, wide, short, z, from, to }
  }, [cam, layered])
  /** What a flyer can be behind: the towers, and Today's in the middle. */
  const stands = useMemo((): Stand[] => {
    if (!layered || !later) return []
    const half = 1.75 * cam.scale
    const [tx, ty] = project(cam, 0, 0, tower.top + 40)
    return [
      ...blocks.map((x) => {
        const w = x.b.kind === 'window' ? byId(x.ws)?.windows[x.b.index] : undefined
        const lot = lots.get(x.b.key)
        return { near: x.near, walls: w && lot ? [...built(x.cam, w.key, { ...lot, seed: seedOf(w.key) }, high(x.b), x.b.live).walls, ...(x.sign ? [x.sign.quad] : [])] : [] }
      }),
      { near: 0, walls: [[[tx - half, ty], [tx + half, ty], [tx + half, cam.cy + 20], [tx - half, cam.cy + 20]] as P2[]] },
    ]
  }, [layered, later, blocks, lots, tower.top, cam]) // eslint-disable-line react-hooks/exhaustive-deps
  /** What the cars can be behind, in the order it is painted. */
  const veil = useMemo((): Veil[] => {
    if (!roads || !later || !fine) return []
    const flat = (d: string): Veil => ({ d, road: null })
    const stand: { near: number; all: Veil[] }[] = [
      ...blocks.map((x) => {
        const w = x.b.kind === 'window' ? byId(x.ws)?.windows[x.b.index] : undefined
        const lot = lots.get(x.b.key)
        const all = w && lot ? built(x.cam, w.key, { ...lot, seed: seedOf(w.key) }, high(x.b), x.b.live).walls.map((q) => path(q)) : x.solids.flatMap((s) => s.faces)
        return { near: x.near, all: [...all, ...(x.sign ? [x.sign.board] : [])].map(flat) }
      }),
      ...roads.bridge.map((b): { near: number; all: Veil[] } => ({ near: b.near, all: [{ d: path(b.d.deck), road: 'over' }] })),
      ...train(p.day).map((c) => ({ near: depth(cam, ...c.at) + 0.9, all: drawPrism(cam, c.solid).faces.map(flat) })),
      { near: 0, all: [...tower.base.faces, ...tower.floors.flatMap((f) => f.faces), ...(tower.sign ? [tower.sign.board] : [])].map(flat) },
    ].sort((a, b) => a.near - b.near)
    return [...roads.streets.map((s) => ({ d: path(s.deck), road: 'street' as const })), ...drawn.map((d) => flat(d.path)), ...stand.flatMap((s) => s.all)]
  }, [roads, later, fine, blocks, lots, drawn, tower, p.day, cam]) // eslint-disable-line react-hooks/exhaustive-deps
  const pin = useMemo(() => {
    const d = p.next && city.find((x) => x.id === p.next?.ws)
    if (!d) return null
    const z = Math.max(20, ...d.buildings.flatMap((b) => (p.towers && b.kind === 'window' ? [high(b) + 14] : b.solids.map((s) => s.z1))))
    const at = d.buildings[0]?.at ?? mid(d.plot)
    return [project(on(d.index), at[0], at[1], z + 12), project(on(d.index), at[0], at[1], z + 34)] as const
  }, [p.next, city, cam, p.towers]) // eslint-disable-line react-hooks/exhaustive-deps

  const svg = useRef<SVGSVGElement>(null)
  const [held, setHeld] = useState<{ id: string; x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const grab = (e: React.PointerEvent, id: string, x: number, y: number) => {
    if (e.button !== 0) return
    const r = svg.current?.getBoundingClientRect()
    const k = r ? Math.min(r.width / VIEW.w, r.height / VIEW.h) : 1
    const x0 = e.clientX
    const y0 = e.clientY
    dragged.current = false
    const to = (m: PointerEvent) => ({ id, x: Math.round(Math.max(0, Math.min(VIEW.w - PLATE.w, x + (m.clientX - x0) / k))), y: Math.round(Math.max(20, Math.min(VIEW.h - 46, y + (m.clientY - y0) / k))) })
    track(
      (m) => {
        if (!dragged.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return
        dragged.current = true
        setHeld(to(m))
      },
      (m) => {
        setHeld(null)
        const q = to(m)
        if (dragged.current) p.onPlace(id, q.x, q.y)
      },
    )
  }

  const block = ({ b, ws, cam: its, solids, roof: units, sign }: (typeof blocks)[number]) => {
    const shapes = solids.map((s, i) => (
      <g key={i}>
        {s.faces.map((f, j) => (
          <path key={j} d={f} className="pt-face" />
        ))}
        {b.live && <path d={s.hatch} className="pt-hatch" />}
        {s.panes && <path d={s.panes} className="pt-pane" data-tone={sign?.tone} />}
      </g>
    ))
    const on = ws === p.selected || undefined
    if (b.kind === 'todo')
      return (
        <g key={b.key} className="pt-todo" data-ws={ws} data-on={on} data-urgent={b.urgent || undefined}>
          {shapes}
        </g>
      )
    const w = byId(ws)?.windows[b.index]
    if (!w) return null
    const go = () => p.onWindow(ws, w.key)
    const lot = p.towers ? lots.get(b.key) : undefined
    return (
      <g
        key={b.key}
        className={lot ? 'pt-bld pt-tow' : 'pt-bld'}
        data-solid
        data-ws={ws}
        data-live={b.live || undefined}
        data-on={on}
        data-hot={p.hot === w.key || undefined}
        data-key={b.key}
        role="button"
        tabIndex={on ? 0 : -1}
        aria-label={`${b.live ? 'Go to' : b.closed ? 'Reopen' : 'Show'} ${w.title}, ${w.app}, ${memWords(w)}`}
        onClick={go}
        onKeyDown={enter(go)}
        onPointerEnter={() => p.onHot(w.key)}
        onPointerLeave={() => p.onHot(null)}
        onFocus={() => p.onHot(w.key)}
        onBlur={() => p.onHot(null)}
      >
        {shapes}
        {lot && <Tower cam={its} id={w.key} index={b.index} lot={lot} app={w.app} gb={w.memGb} perGb={TOWER_PX_PER_GB} closed={b.closed} live={b.live} rough={turning} delay={b.index * 55} fresh={fresh} again={on ? ws : ''} />}
        {units.map((d, i) => <path key={i} d={d} className="pt-face pt-roof" />)}
        {sign && !lot && (
          <g className="pt-sign" data-tone={sign.tone} data-lit={b.live || undefined} style={{ fontSize: sign.size }} aria-hidden>
            {sign.legs && <path d={sign.legs} className="pt-sign-legs" />}
            <path d={sign.board} className="pt-sign-board" />
            {sign.letters.map((l, i) => (
              <text key={i} transform={l.m}>
                {l.t}
              </text>
            ))}
          </g>
        )}
      </g>
    )
  }

  const near = phone ? nearPlates(marks) : null
  const shown: Plate[] = near ?? marks
  const nv = nearView(marks.length)
  const viewBox = phone ? `${NEAR.x} ${nv.y} ${NEAR.w} ${nv.h}` : `0 0 ${VIEW.w} ${VIEW.h}`
  const placeOf = (m: Plate) => {
    const row = near?.find((q) => q.id === m.id)
    if (row) return { x: row.x, y: row.y }
    const own = held?.id === m.id ? held : p.places[m.id]
    return { x: own?.x ?? (m.right ? VIEW.w - PLATE.w - 2 : 2), y: own?.y ?? m.y }
  }
  /** Each box's line to its district, drawn under the buildings. */
  const lead = (m: Plate) => {
    const { x, y } = placeOf(m)
    const side = m.anchor[0] > x + PLATE.w / 2 ? x + PLATE.w : x
    // Over and under the city: a line along the box, then to its district.
    const under = y < m.anchor[1] ? y + 66 : y - 34
    const at = Math.max(x, Math.min(x + 230, m.anchor[0]))
    const line: P2[] = phone ? [[x, under], [x + 230, under], [at, under], m.anchor] : [[2 * x + PLATE.w - side, y + 6], [side, y + 6], m.anchor]
    return (
      <g key={m.id} className="pt-mark" data-ws={m.id} data-on={m.id === p.selected || undefined} data-over={p.over === m.id || undefined}>
        <path d={path(line, false)} className="pt-mark-line" />
      </g>
    )
  }

  const plate = (m: Plate) => {
    const ws = byId(m.id)
    const { x, y } = placeOf(m)
    const today = m.id === 'today'
    if (!ws && !today) return null
    // One press picks the workspace, two open it. A finger's second tap opens it too, however late.
    const press = () => {
      if (dragged.current) return
      if (today) p.onToday()
      else if (phone && m.id === p.selected) p.onOpen(m.id)
      else p.onSelect(m.id)
    }
    const open = () => !today && !dragged.current && p.onOpen(m.id)
    const shut = ws?.windows.filter((w) => w.status === 'closed').length ?? 0
    const todos = ws?.todos.filter((t) => !t.done).length ?? 0
    const lines = ws
      ? [`${count(ws.windows.length, 'window')}, ${ws.windows.filter((w) => w.status === 'open').length} live`, `${todos ? count(todos, 'to do') : 'No to dos'}${shut ? `, ${shut} closed` : ''}`]
      : [`${count(p.facts.todos, 'to do')} left`, `${count(p.facts.events, 'event')}, ${p.facts.unread} unread`]
    return (
      <g
        key={m.id}
        className="pt-mark"
        data-solid
        data-ws={m.id}
        data-on={m.id === p.selected || undefined}
        data-over={p.over === m.id || undefined}
        role="button"
        tabIndex={0}
        aria-label={today ? `Open Today: ${lines.join(', ')}` : `${ws?.name}: ${lines.join(', ')}. ${m.id === p.selected ? 'Picked. Press again to open' : 'Press to pick, twice to open'}`}
        onClick={press}
        onDoubleClick={open}
        onKeyDown={(e) => enter(!today && m.id === p.selected ? open : press)(e)}
        onPointerDown={(e) => !phone && grab(e, m.id, x, y)}
      >
        <title>{today ? 'Click to open Today' : 'Click to pick, double-click to open'}</title>
        <rect x={x} y={phone ? y - 30 : y - 20} width={phone ? 240 : PLATE.w} height={phone ? 96 : PLATE.h} className="pt-mark-hit" />
        <rect x={x} y={phone ? y - 27 : y - 19} width={phone ? 236 : PLATE.w} height={phone ? 36 : 25} className="pt-mark-head" />
        <text x={x + 7} y={y - 1} className="pt-mark-name">
          {today ? 'Today' : ws?.name}
        </text>
        <text x={x + 1} y={phone ? y + 32 : y + 23} className="pt-mark-sub">
          {lines[0]}
        </text>
        <text x={x + 1} y={phone ? y + 58 : y + 41} className="pt-mark-sub">
          {lines[1]}
        </text>
      </g>
    )
  }

  const today = (
    <g
      key="today"
      className="pt-tower"
      data-solid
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
      {tower.walks && <path d={tower.walks} className="pt-walks" />}
      {tower.floors.map((f, i) => (
        <g key={i} data-lit={f.lit || undefined} className="pt-floor">
          {f.faces.map((x, j) => (
            <path key={j} d={x} className="pt-face" />
          ))}
        </g>
      ))}
      {tower.sign && (
        <g className="pt-sign pt-sign-clock" data-lit aria-hidden>
          <path d={tower.sign.legs} className="pt-sign-legs" />
          <path d={tower.sign.board} className="pt-sign-board" />
          <text x={tower.sign.x} y={tower.sign.y}>
            {p.clock}
          </text>
        </g>
      )}
    </g>
  )
  // Nearest last, so what stands in front covers what is behind it.
  const standing = [...blocks.map((x) => ({ near: x.near, el: block(x) })), ...small, ...(roads?.bridge.map((b, i) => ({ near: b.near, el: <g key={`over:${i}`} className="pt-roads pt-over">{b.post && <path d={b.post} className="pt-post" />}<Road of={b.d} /></g> })) ?? []), { near: 0, el: today }].sort((x, y) => x.near - y.near).map((x) => x.el)

  const shine = blocks.flatMap((x) => (x.sign && x.b.live ? [{ ...x.sign, key: x.b.key }] : []))
  return (
    <>
    <svg ref={svg} className="pt-city" data-towers={p.towers || undefined} viewBox={viewBox} data-small={phone || undefined} data-turning={turning || undefined} role="group" aria-label="Workspaces as a city">
      <defs>
        <radialGradient id="pt-fade" gradientUnits="userSpaceOnUse" cx={VIEW.w / 2} cy="318" r="560" gradientTransform={`translate(0 ${318 * 0.45}) scale(1 .55)`}>
          <stop offset=".35" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {/* The far ground fades by its line's own color: a mask there cost WebKit most of every frame of a turn. */}
        <radialGradient id="pt-fade-far" gradientUnits="userSpaceOnUse" cx={VIEW.w / 2} cy="318" r="560" gradientTransform={`translate(0 ${318 * 0.45}) scale(1 .55)`}>
          <stop offset=".35" className="pt-far-stop" />
          <stop offset="1" className="pt-far-stop" stopOpacity="0" />
        </radialGradient>
        {[0, 1].map((i) => (
          <radialGradient key={i} id={`pt-haze-${i}`}>
            <stop offset="0" stopColor={`var(--glow-${i})`} stopOpacity=".2" />
            <stop offset="1" stopColor={`var(--glow-${i})`} stopOpacity="0" />
          </radialGradient>
        ))}
        <mask id="pt-fade-m" maskUnits="userSpaceOnUse" x="-300" y="-100" width="1580" height="800">
          <rect x="-300" y="-100" width="1580" height="800" fill="url(#pt-fade)" />
        </mask>
      </defs>
      {extra && (
        <g className="pt-haze" aria-hidden>
          <ellipse cx={VIEW.w * 0.36} cy="250" rx="470" ry="190" fill="url(#pt-haze-0)" />
          <ellipse cx={VIEW.w * 0.7} cy="330" rx="430" ry="190" fill="url(#pt-haze-1)" />
        </g>
      )}
      <g className="pt-far">
        <path d={far} className="pt-ground" />
      </g>
      {extra && (
        <g className="pt-skyline" mask="url(#pt-fade-m)" aria-hidden>
          {extra.skyline.map((s, i) => (
            <g key={i}>
              <path d={s.faces.join('')} />
              <path d={s.hatch} className="pt-far-hatch" />
            </g>
          ))}
          {extra.farNeon.map((d, i) => <path key={`n${i}`} d={d} className="pt-far-neon" data-tone={i} />)}
        </g>
      )}
      <path d={ground} className="pt-ground" />
      {roads && <g className="pt-roads" aria-hidden>{roads.streets.map((s, i) => <Road key={i} of={s} />)}</g>}
      {drawn.map((d) => (
        <g key={d.id} className="pt-plot" data-on={d.id === p.selected || undefined} data-ws={d.id} onClick={() => p.onSelect(d.id)} onDoubleClick={() => p.onOpen(d.id)}>
          <path d={d.path} className="pt-plot-area" />
          {d.id === p.selected && <path d={d.fill} className="pt-plot-fill" />}
        </g>
      ))}
      {extra && (
        <g className="pt-streets" aria-hidden>
          {extra.trails.map((d, i) => <path key={i} d={d} className="pt-trail" data-tone={i} />)}
          <path d={extra.stripes} />
          <path d={extra.curbs.join('')} />
        </g>
      )}
      <g className="pt-marks">{shown.map(lead)}</g>
      {standing}
    </svg>
    {fine && (
      <svg className="pt-shine" viewBox={viewBox} aria-hidden>
        <defs>
          {[0, 1, 2].map((i) => (
            <radialGradient key={i} id={`pt-shine-${i}`}>
              <stop offset="0" stopColor={`var(--glow-${i})`} stopOpacity=".5" />
              <stop offset=".45" stopColor={`var(--glow-${i})`} stopOpacity=".14" />
              <stop offset="1" stopColor={`var(--glow-${i})`} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        {shine.map((n) => (
          <g key={n.key} fill={`url(#pt-shine-${n.tone})`}>
            <circle cx={n.glow[0]} cy={n.glow[1]} r={26 + n.size * 1.6} />
            <ellipse cx={n.foot[0]} cy={n.foot[1] + 16} rx="58" ry="25" />
          </g>
        ))}
      </svg>
    )}
    <Living cam={cam} roads={p.traffic ? roads : null} veil={veil} list={alive} plates={shown.map((m) => ({ ...placeOf(m), w: phone ? 240 : PLATE.w, h: phone ? 96 : PLATE.h, up: phone ? 30 : 20 }))} view={phone ? { x: NEAR.x, y: nv.y, w: NEAR.w, h: nv.h } : { x: 0, y: 0, w: VIEW.w, h: VIEW.h }} />
    {layered && p.traffic && !turning && <Sky cam={cam} stands={stands} view={phone ? { x: NEAR.x, y: nv.y, w: NEAR.w, h: nv.h } : { x: 0, y: 0, w: VIEW.w, h: VIEW.h }} />}
    {/* The boxes' names, over everything that moves. */}
    <svg className="pt-city pt-labels" viewBox={viewBox} data-small={phone || undefined} data-turning={turning || undefined}>
      {pin && (
        <g className="pt-pin" aria-hidden>
          <path d={path([pin[0], pin[1]], false)} />
          <path d={phone ? `M${pin[1][0] + 5} ${pin[1][1]}h-165v-29h165z` : `M${pin[1][0] + 5} ${pin[1][1]}h-110v-20h110z`} className="pt-pin-head" />
          <text x={pin[1][0] - 2} y={pin[1][1] - (phone ? 7 : 5)} textAnchor="end">
            {p.next?.label}
          </text>
        </g>
      )}
      <g className="pt-marks">{shown.map(plate)}</g>
    </svg>
    </>
  )
}

/** What a building wears: its sign, and roof units where the sign leaves room. No app name: the plain city. */
function dress(cam: Camera, b: Building, app: string | undefined) {
  if (app === undefined) return { sign: null, roof: [] as string[] }
  const sign = signFor(cam, b, app)
  return { sign, roof: roof(b, !!sign?.legs).map((u) => drawPrism(cam, u).faces.join('')) }
}

function mid(base: P2[]): P2 {
  return [base.reduce((n, q) => n + q[0], 0) / base.length, base.reduce((n, q) => n + q[1], 0) / base.length]
}

const KEYS = ['sig', 'done', 'total', 'selected', 'turn', 'hot', 'showTodos', 'detail', 'towers', 'traffic', 'moves', 'day', 'clock', 'over', 'places'] as const
export default memo(Terrain, (a, b) => KEYS.every((k) => a[k] === b[k]) && a.next?.label === b.next?.label && a.next?.ws === b.next?.ws && Object.values(a.facts).join() === Object.values(b.facts).join())
