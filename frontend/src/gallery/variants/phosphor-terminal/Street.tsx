// The night city from the street (0.19): one workspace's windows as towers, or every workspace side by side on one scale.
// Height is memory and lit is open. Kiosks at the curb are open to dos, solid red when urgent; parked cars are saved tabs.

import { useContext, useMemo } from 'react'
import type { Win, Ws } from '../../kit/hub'
import { about, memWords } from '../../kit/memory'
import { STATUS_WORD } from '../../kit/rules'
import { lengthMin } from '../../kit/todo'
import { Frame, press } from './art'
import { kindOf } from './city'
import { noise } from './cityDetail'
import { box, drawPrism, path, project, type Camera, type P2 } from './iso'
import { signFor, signText } from './neon'
import { City } from './nightview'
import { backdrop, tower } from './towers'

const seedOf = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 997, 7)
/** Past this many the towers would run into each other; the rest are counted. */
const MOST = 8

function Tower({ cam, ws, w, i, at, wide, z, onOpen, named }: { cam: Camera; ws: Ws; w: Win; i: number; at: P2; wide: number; z: number; onOpen: (w: Win) => void; named: boolean }) {
  const neon = useContext(City).on
  const live = w.status === 'open'
  const app = kindOf(w.app)
  const art = useMemo(() => {
    const seed = seedOf(ws.id) + i * 17
    const t = tower(cam, app, seed, at, wide, z, 0.42 + noise(seed, 3) * 0.24, live)
    const word = signText(w.app)
    const down = t.shaft.z1 - t.shaft.z0 >= word.length * 7.4 + 16
    const b = { key: `${ws.id}:${i}`, kind: 'window' as const, app, index: i, at, solids: [down ? t.shaft : t.crown], live, closed: w.status === 'closed', urgent: false }
    return { ...t, sign: neon ? signFor(cam, b, w.app, down ? 'blade' : 'roof') : null }
  }, [cam, app, ws.id, i, at, wide, z, live, neon, w.app, w.status])
  // The names clear what stands on the roof.
  const up = Math.max(art.sign?.legs ? art.sign.size * 1.35 + 9 : 0, z < 24 ? 2 : Math.min(24, z * 0.16) + 3)
  const verb = live ? 'Go to' : w.status === 'asleep' ? 'Show' : 'Reopen'
  const say = `${w.title}, ${w.app}, ${memWords(w)}, ${STATUS_WORD[w.status]}`
  return (
    <g className="pt-tow" data-live={live || undefined} data-tone={art.sign?.tone ?? i % 3} role="button" tabIndex={0} aria-label={`${verb} ${say}`} onClick={() => onOpen(w)} onKeyDown={press(() => onOpen(w))}>
      {!named && <title>{say}</title>}
      {neon && live && <ellipse cx={art.foot[0]} cy={art.foot[1] + 5} rx={wide * cam.scale * 0.95} ry={wide * cam.scale * 0.3} className="pt-tow-pool" />}
      {art.masts && <path d={art.masts} className="pt-tow-mast" />}
      {art.parts.map((p, k) => (
        <g key={k} data-lit={(p.lit && live) || undefined}>
          {p.faces.map((f, j) => (
            <path key={j} d={f.d} className="pt-tow-wall" data-shade={f.shade} />
          ))}
          {p.lines && <path d={p.lines} className="pt-tow-line" />}
          {p.warm && <path d={p.warm} className="pt-tow-pane" />}
          {p.cool && <path d={p.cool} className="pt-tow-pane" data-c="cool" />}
          {p.hot && <path d={p.hot} className="pt-tow-pane" data-c="hot" />}
          {p.glow && <path d={p.glow} className="pt-tow-glow" />}
        </g>
      ))}
      {neon && art.emblem && <path d={art.emblem} className="pt-tow-emblem" />}
      {neon && live && art.seam && (
        <>
          <path d={art.seam} className="pt-tow-seam" data-wide />
          <path d={art.seam} className="pt-tow-seam" />
        </>
      )}
      {live && art.lamps.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={k ? 1.3 : 1.9} className="pt-tow-lamp" />)}
      {art.sign && (
        <g className="pt-sign" data-tone={art.sign.tone} data-lit={live || undefined} style={{ fontSize: art.sign.size }} aria-hidden>
          {art.sign.legs && <path d={art.sign.legs} className="pt-sign-legs" />}
          <path d={art.sign.board} className="pt-sign-board" />
          {art.sign.letters.map((l, k) => (
            <text key={k} transform={l.m}>
              {l.t}
            </text>
          ))}
        </g>
      )}
      {named && (
        <>
          <text x={art.top[0]} y={art.top[1] - 21 - up} textAnchor="middle" className="pt-art-name">
            {w.title}
          </text>
          <text x={art.top[0]} y={art.top[1] - 6 - up} textAnchor="middle" className="pt-art-sub">
            {about([w])}
            {w.memGb.toFixed(2)} GB, {STATUS_WORD[w.status].toLowerCase()}
          </text>
        </>
      )}
    </g>
  )
}

type Lot = { ws: Ws; x: number; long: number; wide: number; shown: Win[]; at: P2[] }
const DEEP = 6.2
/** A workspace's stretch of the street, `long` cells from `x`. Low sky, slim towers: they stay taller than wide. */
function lotOf(ws: Ws, x: number, long: number, widest: number): Lot {
  const shown = ws.windows.slice(0, MOST)
  const step = long / Math.max(1, shown.length)
  return { ws, x, long, wide: Math.min(2.7, step * 0.62, widest), shown, at: shown.map((_, i): P2 => [x + step * (i + 0.5), 1.5 + (i % 2) * 0.25]) }
}

/** The ground a workspace stands on, what is parked at its curb and the kiosks of its to dos. */
function Ground({ cam, lot, neon }: { cam: Camera; lot: Lot; neon: boolean }) {
  const { ws, x, long } = lot
  const art = useMemo(() => {
    const at = (a: number, b: number) => project(cam, x + a, b)
    const row = (y: number) => path([at(0, y), at(long, y)], false)
    let slabs = ''
    for (let a = 0.8; a < long; a += 0.8) slabs += path([at(a, 0), at(a, 3.4)], false)
    for (const y of [0.85, 1.7, 2.55]) slabs += row(y)
    let dashes = ''
    for (let a = 0.3; a + 0.7 < long; a += 1.5) dashes += path([at(a, 5), at(a + 0.7, 5)], false)
    let walk = ''
    for (let k = 0; k < 5; k++) walk += path([at(long - 0.5 - k * 0.34, 4.35), at(long - 0.5 - k * 0.34, 5.7)], false)
    const seed = seedOf(ws.id)
    // Lights left on the road, one color each way.
    const trail = (y: number, s: number) => {
      let d = ''
      for (let a = noise(seed, s) * 2; a < long - 0.6; ) {
        const run = 0.6 + noise(seed + a, s) * 1.7
        if (noise(a, seed + s) > 0.4) d += path([at(a, y), at(Math.min(long, a + run), y)], false)
        a += run + 0.5
      }
      return d
    }
    const step = Math.min(1.15, (long - 1) / Math.max(1, ws.tabs.length))
    const cars = ws.tabs.slice(0, 14).map((_, i) => {
      const cx = x + 0.4 + i * step
      return [box(cx, 4, Math.min(0.9, step * 0.78), 0.42, 0, 4), box(cx + 0.2, 4.05, Math.min(0.46, step * 0.4), 0.32, 4, 7)].map((p) => drawPrism(cam, p).faces.join('')).join('')
    })
    const posts = Math.max(2, Math.round(long / 3.6))
    const lamps = Array.from({ length: posts }, (_, i) => {
      const a = (long * (i + 0.5)) / posts
      const [px, py] = at(a, 3.5)
      return { d: `M${px} ${py}v-17h5`, x: px + 5, y: py - 17 }
    })
    return { area: path([at(0, 0), at(long, 0), at(long, 3.5), at(0, 3.5)]), road: path([at(0, 3.9), at(long, 3.9), at(long, DEEP), at(0, DEEP)]), slabs, dashes, walk, trails: [trail(4.7, 1), trail(5.35, 2)], cars, lamps }
  }, [cam, x, long, ws.id, ws.tabs])
  const lit = ws.windows.some((w) => w.status === 'open') || undefined
  return (
    <>
      <path d={art.slabs} className="pt-ground" />
      <path d={art.area} className="pt-plot-area" />
      <path d={art.road} className="pt-tow-road" />
      <path d={art.dashes + art.walk} className="pt-ground" />
      {neon && art.trails.map((d, i) => <path key={i} d={d} className="pt-roadlight" data-tone={i} />)}
      {art.lamps.map((l, i) => (
        <g key={i} className="pt-lamp" data-lit={lit}>
          <path d={l.d} />
          <circle cx={l.x} cy={l.y + 1} r={lit ? 1.7 : 1.1} />
        </g>
      ))}
      {art.cars.map((d, i) => (
        <path key={i} d={d} className="pt-car" />
      ))}
    </>
  )
}

/** Open to dos at the curb: a low kiosk each, as long as the to do. */
function Kiosks({ cam, lot }: { cam: Camera; lot: Lot }) {
  const todos = lot.ws.todos.filter((t) => !t.done).slice(0, 8)
  // They stand between the towers, so none hides a sign; more to dos than gaps stand side by side.
  const n = lot.shown.length
  const gaps = Math.max(1, n)
  const deep = Math.ceil(todos.length / gaps)
  const step = lot.long / gaps
  return (
    <>
      {todos.map((t, i) => {
        const w = Math.min(1.3, (step * 0.5) / deep)
        const x = Math.min(lot.x + lot.long - w - 0.1, lot.x + step * ((i % gaps) + 1) - (deep * (w + 0.15)) / 2 + Math.floor(i / gaps) * (w + 0.15))
        const z = Math.min(24, Math.max(9, lengthMin(t.length) * 0.12))
        const s = drawPrism(cam, box(x, 2.75, w, 0.75, 0, z))
        const at = (a: number, up: number) => project(cam, x + w * a, 3.5, up)
        return (
          <g key={t.id} className="pt-todo pt-kiosk" data-on data-urgent={t.urgent || undefined}>
            {s.faces.map((f, k) => (
              <path key={k} d={f} className="pt-face" />
            ))}
            <path d={path([at(0, z * 0.7), at(1, z * 0.7)], false) + path([at(0.14, 0), at(0.14, z * 0.5), at(0.44, z * 0.5), at(0.44, 0)], false) + path([at(0.56, z * 0.18), at(0.86, z * 0.18), at(0.86, z * 0.5), at(0.56, z * 0.5)])} className="pt-kiosk-line" />
            <title>{t.text}</title>
          </g>
        )
      })}
    </>
  )
}

function Sky({ w, foot, high, seed }: { w: number; foot: number; high: number; seed: number }) {
  const b = useMemo(() => backdrop(w, foot, high, seed), [w, foot, high, seed])
  return (
    <g className="pt-back" aria-hidden>
      <defs>
        <linearGradient id="pt-haze" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--neon-0)" stopOpacity=".22" />
          <stop offset=".45" stopColor="var(--neon-1)" stopOpacity=".07" />
          <stop offset="1" stopColor="var(--neon-1)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="pt-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--neon-1)" stopOpacity=".34" />
          <stop offset="1" stopColor="var(--neon-1)" stopOpacity=".03" />
        </linearGradient>
      </defs>
      <rect x="0" y={foot - high} width={w} height={high} fill="url(#pt-haze)" stroke="none" />
      <path d={b.far} className="pt-back-far" />
      {b.beam && (
        <g className="pt-back-beam">
          <rect x={b.beam.x} y={b.beam.y} width={b.beam.w} height={foot - b.beam.y} fill="url(#pt-beam)" />
          {Array.from({ length: Math.floor(high / 17) }, (_, i) => (
            <path key={i} d={i % 3 ? `M${b.beam!.x + 5} ${b.beam!.y + 8 + i * 17}h${8 + (i % 4) * 3}M${b.beam!.x + 5} ${b.beam!.y + 13 + i * 17}h${16 - (i % 3) * 4}` : `M${b.beam!.x + 13} ${b.beam!.y + 5 + i * 17}l6 6l-6 6l-6 -6z`} />
          ))}
        </g>
      )}
      <path d={b.near} className="pt-back-near" />
      <path d={b.panes} className="pt-back-panes" />
      {b.edges.map((d, i) => d && <path key={i} d={d} className="pt-back-edge" data-tone={i} />)}
    </g>
  )
}

/** One workspace up close. */
export function Street({ ws, onOpen }: { ws: Ws; onOpen: (w: Win) => void }) {
  const list = useMemo(() => [ws], [ws])
  return (
    <Frame w0={960} h0={300} label={`${ws.name} up close: height is memory`} className="pt-street">
      {(w, h) => <Plan w={w} h={h} list={list} onOpen={onOpen} />}
    </Frame>
  )
}

/** Every workspace on one scale, each as wide as its column in the table under it, which starts `left` px in. */
export function Skyline({ list, left, onOpen }: { list: Ws[]; left: number; onOpen: (w: Win) => void }) {
  return (
    <Frame w0={1380} h0={320} label="Every workspace on one scale: height is memory" className="pt-street pt-all-city">
      {(w, h) => <Plan w={w} h={h} list={list} left={left} onOpen={onOpen} all />}
    </Frame>
  )
}

function Plan({ w: W, h: H, list, left = 0, onOpen, all }: { w: number; h: number; list: Ws[]; left?: number; onOpen: (w: Win) => void; all?: boolean }) {
  const neon = useContext(City).on
  const one = !all
  const scale = 33 * Math.max(0.62, Math.min(1.25, one ? W / 960 : H / 330))
  const tilt = 0.3
  const under = 8
  const cam = useMemo((): Camera => ({ theta: 0, scale, tilt, cx: 0, cy: H - under - DEEP * scale * tilt }), [scale, H])
  const [from, wide] = one ? [16, W - 32] : [left, (W - left) / list.length]
  const gap = one ? 0 : 14
  // The tallest reaches the names' line; every other tower is on the same scale.
  const head = one ? 62 : 30
  const most = Math.max(0.1, ...list.flatMap((ws) => ws.windows.slice(0, MOST).map((w) => w.memGb)))
  const room = cam.cy + 1.5 * scale * tilt - head
  const perGb = Math.min(room / most, 520)
  const widest = Math.max(1.4, Math.round((room / scale) * 4) / 10)
  const lots = useMemo(() => list.map((ws, i) => lotOf(ws, (from + i * wide + gap / 2) / scale, (wide - gap) / scale, widest)), [list, from, wide, gap, scale, widest])
  const foot = Math.round(cam.cy + 4)
  return (
    <>
      {neon && <Sky w={W} foot={foot} high={Math.round(foot * 0.94)} seed={one ? seedOf(list[0].id) : 5} />}
      {lots.map((lot) => {
        const more = lot.ws.windows.length - lot.shown.length
        return (
          <g key={lot.ws.id} data-ws={lot.ws.id}>
            <Ground cam={cam} lot={lot} neon={neon} />
            {lot.shown.map((w, i) => (
              <Tower key={w.key} cam={cam} ws={lot.ws} w={w} i={i} at={lot.at[i]} wide={lot.wide} z={w.status === 'closed' ? 3 : Math.max(8, w.memGb * perGb)} onOpen={onOpen} named={one} />
            ))}
            <Kiosks cam={cam} lot={lot} />
            {more > 0 && (
              <text x={(lot.x + lot.long) * scale - 4} y={one ? 16 : 28} textAnchor="end" className="pt-art-sub">
                +{more} more windows
              </text>
            )}
          </g>
        )
      })}
    </>
  )
}
