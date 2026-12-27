// The drawn centerpieces of the five added pages, each from that page's own data: a workspace's street, a stack of
// letters, a week of blocks, a skyline of patterns, a line diagram of jobs to models. Same camera family as the city.

import { useContext, useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { eventKey } from '../../demo'
import type { Hub, Win, Ws } from '../../kit/hub'
import { DAY, STATUS_WORD, type Pattern } from '../../kit/rules'
import { lengthMin } from '../../kit/todo'
import { about, memWords } from '../../kit/memory'
import { kindOf, shape } from './city'
import { panes } from './cityDetail'
import { City } from './nightview'
import { signFor, type Sign } from './neon'
import { box, depth, drawPrism, path, project, type Camera, type P2, type Prism } from './iso'
import { END, START, clock12, duration } from './levels'
import { modelName, modelsOf, wiringHeight, type Job } from './wiring'

const press = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  run()
}
const lines = (cam: Camera, list: [P2, P2][]) => list.map(([a, b]) => path([project(cam, ...a), project(cam, ...b)], false)).join('')

function Solids({ cam, solids, lit, floor }: { cam: Camera; solids: Prism[]; lit?: boolean; floor?: number }) {
  return (
    <>
      {solids.map((p, i) => {
        const s = drawPrism(cam, p, floor)
        return (
          <g key={i}>
            {s.faces.map((f, j) => (
              <path key={j} d={f} className="pt-face" />
            ))}
            {lit && <path d={s.hatch} className="pt-hatch" />}
          </g>
        )
      })}
    </>
  )
}

/** Drawn at the size it is shown, so its text never shrinks with it. */
function Frame({ w0, h0, label, className, style, children }: { w0: number; h0: number; label: string; className: string; style?: CSSProperties; children: (w: number, h: number) => ReactNode }) {
  const [el, setEl] = useState<SVGSVGElement | null>(null)
  const [size, setSize] = useState({ w: w0, h: h0 })
  useEffect(() => {
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = Math.max(320, el.clientWidth)
      const h = Math.max(100, el.clientHeight)
      setSize((x) => (x.w === w && x.h === h ? x : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return (
    <svg ref={setEl} style={style} className={`pt-city pt-art ${className}`} viewBox={`0 0 ${size.w} ${size.h}`} role="group" aria-label={label}>
      {children(size.w, size.h)}
    </svg>
  )
}

/** A sign as neon.ts places it. */
function NeonSign({ s, lit }: { s: Sign; lit: boolean }) {
  return (
    <g className="pt-sign" data-tone={s.tone} data-lit={lit || undefined} style={{ fontSize: s.size }} aria-hidden>
      {s.legs && <path d={s.legs} className="pt-sign-legs" />}
      <path d={s.board} className="pt-sign-board" />
      {s.letters.map((l, i) => (
        <text key={i} transform={l.m}>
          {l.t}
        </text>
      ))}
    </g>
  )
}

/** One workspace up close: its windows along the street as tall as their memory, its open to dos in front. */
export function Street({ ws, onFlip }: { ws: Ws; onFlip: (w: Win) => void }) {
  return (
    <Frame w0={960} h0={300} label={`${ws.name} up close: height is memory`} className="pt-street">
      {(w, h) => <StreetPlan w={w} h={h} ws={ws} onFlip={onFlip} />}
    </Frame>
  )
}

function StreetPlan({ w: W, h: H, ws, onFlip }: { w: number; h: number; ws: Ws; onFlip: (w: Win) => void }) {
  const neon = useContext(City).on
  // Past eight the names would run into each other; the rest are counted.
  const shown = ws.windows.slice(0, 8)
  const more = ws.windows.length - shown.length
  const n = Math.max(shown.length, 2)
  const long = 27
  const lot = long / n
  const wide = Math.min(4.8, lot - 1.6)
  const k = W / 960
  // Seen from lower down in a flat box, so the buildings keep their height.
  // The ground's near corner is the lowest point; the tallest building takes what is left above, less two lines of text.
  const low: Camera = { theta: 0.14, scale: 33 * k, tilt: Math.max(0.24, Math.min(0.52, H / 520)), cx: 58 * k, cy: 0 }
  const cam: Camera = { ...low, cy: H - 6 - project(low, long, 5.2)[1] }
  const tallest = Math.max(0.5, ...shown.map((w) => w.memGb))
  const perGb = Math.min(210, ...shown.map((w, i) => (project(cam, lot * i, 0)[1] - (neon ? 66 : 42)) / w.memGb), (cam.cy + 40) / tallest)
  const todos = ws.todos.filter((t) => !t.done).slice(0, 12)
  const grid: [P2, P2][] = []
  for (let x = 0; x <= long + 0.01; x += long / 27) grid.push([[x, -0.4], [x, 5.2]])
  for (let y = -0.4; y <= 5.21; y += 0.8) grid.push([[0, y], [long, y]])
  // Lights left on the road in front, one color each way.
  const road = (y: number, seed: number) => Array.from({ length: 9 }, (_, i): [P2, P2] => [[i * 3 + ((i * seed) % 3) * 0.5, y], [i * 3 + 1.1 + ((i * seed * 7) % 5) * 0.3, y]])
  const corners: P2[] = [[0, -0.4], [long, -0.4], [long, 5.2], [0, 5.2]]
  return (
    <g data-ws={ws.id}>
      <path d={lines(cam, grid)} className="pt-ground" />
      <path d={path(corners.map(([x, y]) => project(cam, x, y)))} className="pt-plot-area" />
      {neon && (
        <>
          <path d={lines(cam, road(3.15, 2))} className="pt-roadlight" data-tone="0" />
          <path d={lines(cam, road(3.45, 5))} className="pt-roadlight" data-tone="1" />
        </>
      )}
      {more > 0 && (
        <text x={W - 6} y={16} textAnchor="end" className="pt-art-sub">
          +{more} more windows
        </text>
      )}
      {shown.map((w, i) => {
        const x = lot * i + (lot - wide) / 2
        const z = w.status === 'closed' ? 2 : w.memGb * perGb
        const top = project(cam, x, 0, z)
        const solids = shape(kindOf(w.app), x, 0, wide, 2.6, z).sort((a, b) => a.z0 - b.z0)
        const live = w.status === 'open'
        const sign = neon ? signFor(cam, { key: `${ws.id}:${i}`, kind: 'window', app: kindOf(w.app), index: i, at: [x, 0], solids, live, closed: w.status === 'closed', urgent: false }, w.app) : null
        // A sign on the roof lifts the name over it.
        const up = sign?.legs ? sign.size * 1.35 + 9 : 0
        const verb = w.status === 'open' ? 'Sleep' : w.status === 'asleep' ? 'Wake' : 'Reopen'
        return (
          <g key={w.key} className="pt-bld" data-live={w.status === 'open' || undefined} data-on role="button" tabIndex={0} aria-label={`${verb} ${w.title}, ${w.app}, ${memWords(w)}, ${STATUS_WORD[w.status]}`} onClick={() => onFlip(w)} onKeyDown={press(() => onFlip(w))}>
            <Solids cam={cam} solids={solids} lit={live} />
            {neon && live && <path d={solids.map((p, k) => panes(cam, p, i * 31 + k)).join('')} className="pt-pane" data-tone={sign?.tone} />}
            {sign && <NeonSign s={sign} lit={live} />}
            <text x={top[0]} y={top[1] - 21 - up} className="pt-art-name">
              {w.title}
            </text>
            <text x={top[0]} y={top[1] - 6 - up} className="pt-art-sub">
              {about([w])}{w.memGb.toFixed(2)} GB, {STATUS_WORD[w.status].toLowerCase()}
            </text>
          </g>
        )
      })}
      {todos.map((t, i) => (
        <g key={t.id} className="pt-todo" data-on data-urgent={t.urgent || undefined}>
          <Solids cam={cam} solids={[box((long / Math.max(2, todos.length)) * i + lot * 0.3, 3.6, 1.6, 1.1, 0, Math.max(6, lengthMin(t.length) * 0.16))]} />
          <title>{t.text}</title>
        </g>
      ))}
    </g>
  )
}

/** The list as a stack of letters, newest on top; the open one is drawn out, one ruled line per paragraph. */
export function Letters({ list: all, open, unread, onOpen }: { list: Hub['mail']; open: string | null; unread: (id: string) => boolean; onOpen: (id: string) => void }) {
  // Ten fit; the whole list is beside them.
  const from = Math.max(0, Math.min(all.length - 10, all.findIndex((m) => m.id === open) - 5))
  const list = all.slice(from, from + 10)
  const neon = useContext(City).on
  return (
    <Frame w0={920} h0={320} label="The threads as a stack of letters" className="pt-letters">
      {(W, H) => {
        const n = list.length
        const step = Math.min(H * 0.125, (H * 0.5) / Math.max(1, n - 1))
        const cam: Camera = { theta: 0.62, scale: H / 9.6, tilt: 0.5, cx: W * 0.24, cy: H * 0.745 }
        const stack = list.map((m, i) => ({ m, z: (n - 1 - i) * step, at: i })).reverse()
        const gap = Math.min(56, (H - 40) / Math.max(1, n - 1))
        const x1 = W * 0.6
        const [bx, by] = [W * 0.24, cam.cy + H * 0.05]
        const r = H * 0.62
        // The projector the stack floats over: rings on the ground and a cone of light.
        const holo = neon && (
          <g key="holo" className="pt-holo" aria-hidden>
            <defs>
              <linearGradient id="pt-holo-beam" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor="var(--neon-1)" stopOpacity="0.34" />
                <stop offset="1" stopColor="var(--neon-1)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="pt-holo-beam" d={`M${bx - r * 0.42} ${by + H * 0.06}L${bx - r * 1.12} ${H * 0.04}H${bx + r * 1.12}L${bx + r * 0.42} ${by + H * 0.06}Z`} />
            {[1, 0.72, 0.42].map((k) => (
              <ellipse key={k} cx={bx} cy={by + H * 0.06} rx={r * k} ry={r * k * 0.24} data-tone={k === 0.72 ? 0 : 1} />
            ))}
          </g>
        )
        return [holo, ...stack.map(({ m, z, at }) => {
          const on = m.id === open
          const x = -4.5 + (on ? 2.4 : 0)
          const right = project(cam, x + 9, -2.8, z + 3)
          const y = (H - gap * (n - 1)) / 2 + at * gap
          const lift: Camera = { ...cam, cy: cam.cy - z - 5 }
          const rule = m.body.map((b, k): [P2, P2] => [[x + 1, -1.8 + k * 0.9], [x + 1 + Math.min(7, 1 + b.length / 12), -1.8 + k * 0.9]])
          return (
            <g key={m.id} className="pt-letter" data-ws={m.ws} data-on={on || undefined} data-unread={unread(m.id) || undefined} role="button" tabIndex={0} aria-label={`Open ${m.subject}`} onClick={() => onOpen(m.id)} onKeyDown={press(() => onOpen(m.id))}>
              {neon && on && [0, 1].map((k) => <path key={k} className="pt-ghost" data-tone={k} d={path(([[x, -2.8], [x + 9, -2.8], [x + 9, 2.8], [x, 2.8]] as P2[]).map(([a, b]) => project({ ...cam, cx: cam.cx + (k ? 4 : -4), cy: cam.cy - z - 5 }, a, b)))} />)}
              <Solids cam={cam} solids={[box(x, -2.8, 9, 5.6, z, z + 5)]} />
              <path d={lines(lift, rule)} className="pt-letter-text" />
              {m.priority && <path d={path(([[x + 7.4, -2.8], [x + 9, -2.8], [x + 9, -1.4]] as P2[]).map(([a, b]) => project(lift, a, b)))} className="pt-letter-flag" />}
              <path d={path([right, [x1 - 38, y - 4], [x1 - 8, y - 4]], false)} className="pt-mark-line" />
              <text x={x1} y={y} className="pt-art-name">
                {m.from}
              </text>
              <text x={W - 6} y={y} textAnchor="end" className="pt-art-sub">
                {m.age} ago
              </text>
            </g>
          )
        })]
      }}
    </Frame>
  )
}

type Session = { day: number; start: number; minutes: number }
/** The week as ground: a row for each day, 8 AM to 10 PM along it, every event a block as high as it is long. */
export function WeekBlocks(p: { events: Hub['events']; sessions: Session[]; now: number | null; today: number; picked: string | null; done: Record<string, boolean>; onPick: (key: string) => void }) {
  return (
    <Frame w0={1000} h0={206} label="The week as blocks: length and height are hours" className="pt-weekart">
      {(w, h) => <WeekPlan w={w} h={h} {...p} />}
    </Frame>
  )
}

function WeekPlan({ w: W, h: H, events, sessions, now, today, picked, done, onPick }: { w: number; h: number } & Parameters<typeof WeekBlocks>[0]) {
  const neon = useContext(City).on
  const long = END - START
  const theta = 0.2
  const row = 1
  // The ground fills the box: a margin for the day names, the tallest block above and the hours below.
  const scale = (W - 62) / (long * Math.cos(theta) + 7 * Math.sin(theta))
  const tilt = (H - 34 - 20) / (scale * (long * Math.sin(theta) + 7 * Math.cos(theta)))
  const cam: Camera = { theta, scale, tilt, cx: 48 + 7 * Math.sin(theta) * scale, cy: 34 }
  const clip = (h: number) => Math.max(START, Math.min(END, h)) - START
  const ground = lines(cam, [
    ...Array.from({ length: long + 1 }, (_, i): [P2, P2] => [[i, 0], [i, 7 * row]]),
    ...Array.from({ length: 8 }, (_, i): [P2, P2] => [[0, i * row], [long, i * row]]),
  ])
  const blocks = [
    ...sessions.map((s, i) => ({ key: `p${i}`, event: null, ws: 'prep', y: s.day * row, x0: clip(s.start), x1: clip(s.start + s.minutes / 60), z: 3, name: `Practice, ${DAY[s.day]} ${clock12(s.start)}, ${duration(s.minutes)}` })),
    ...events.map((e) => ({ key: eventKey(e), event: e, ws: e.ws as string, y: e.day * row, x0: clip(e.start), x1: clip(e.end), z: 5 + (e.end - e.start) * 8, name: `${e.title}, ${DAY[e.day]} ${clock12(e.start)}` })),
  ].sort((a, b) => a.y - b.y || depth(cam, a.x0, a.y) - depth(cam, b.x0, b.y))
  return (
    <>
      <path d={ground} className="pt-ground" />
      {neon && now !== null && (
        <>
          <path d={lines(cam, [[[0, today * row], [clip(now), today * row]], [[0, (today + 1) * row], [clip(now), (today + 1) * row]]])} className="pt-roadlight" data-tone="0" />
          <path d={lines(cam, [[[clip(now), today * row], [long, today * row]], [[clip(now), (today + 1) * row], [long, (today + 1) * row]]])} className="pt-roadlight" data-tone="1" />
        </>
      )}
      {DAY.map((name, i) => (
        <text key={name} x={project(cam, 0, i + 0.5)[0] - 10} y={project(cam, 0, i + 0.5)[1] + 5} textAnchor="end" className="pt-art-sub">
          {name}
        </text>
      ))}
      {blocks.map((b) =>
        b.event ? (
          <g key={b.key} className="pt-bld" data-ws={b.ws} data-live={done[b.key] ? undefined : true} data-pick={picked === b.key || undefined} data-kind={b.event.kind} role="button" tabIndex={-1} aria-label={b.name} onClick={() => onPick(b.key)}>
            <title>{b.name}</title>
            <Solids cam={cam} solids={[box(b.x0, b.y + 0.14, b.x1 - b.x0, 0.72, 0, b.z)]} lit={!done[b.key]} floor={5} />
          </g>
        ) : (
          <g key={b.key} className="pt-slab">
            <title>{b.name}</title>
            <Solids cam={cam} solids={[box(b.x0, b.y + 0.3, Math.max(0.15, b.x1 - b.x0), 0.4, 0, b.z)]} />
          </g>
        ),
      )}
      {now !== null && <path d={path([project(cam, clip(now), (today + 1) * row), project(cam, clip(now), today * row), project(cam, clip(now), today * row, neon ? 44 : 26)], false)} className="pt-nowline" />}
      {Array.from({ length: long / 2 + 1 }, (_, i) => i * 2).map((h) => {
        const [x, y] = project(cam, h, 7 * row)
        return (
          <text key={h} x={x} y={y + 14} textAnchor={h === long ? 'end' : 'middle'} className="pt-art-sub">
            {clock12(START + h).replace(':00', '')}
          </text>
        )
      })}
    </>
  )
}

/** One pattern as a building: a floor for each problem, lit for each solved. */
export function Tower({ p, on }: { p: Pattern; on: boolean }) {
  const cam: Camera = { theta: 0.6, scale: 17, tilt: 0.5, cx: 43, cy: 218 }
  // Up to 16 floors at full height; a taller one is squeezed into the same room.
  const h = p.total > 16 ? (12.4 * 16) / p.total : 12.4
  const neon = useContext(City).on
  const [rx, ry] = project(cam, 0, 0, p.total * h)
  return (
    <svg className="pt-city pt-art pt-tower16" viewBox="0 0 86 246" data-on={on || undefined} aria-hidden>
      <path d={path(([[-2, -2], [2, -2], [2, 2], [-2, 2]] as P2[]).map(([x, y]) => project(cam, x, y)))} className="pt-plot-area" />
      {Array.from({ length: p.total }, (_, i) => (
        <g key={i} className="pt-floor" data-lit={i < p.solved || undefined}>
          <Solids cam={cam} solids={[box(-1.35, -1.35, 2.7, 2.7, i * h, (i + 1) * h)]} floor={99} />
        </g>
      ))}
      {/* A pattern of one or two problems is no tower to put a sign on. */}
      {neon && p.total > 2 && p.solved >= p.total && (
        <g className="pt-sign" data-lit data-tone="1" style={{ fontSize: 13 }}>
          <path className="pt-sign-legs" d={`M${rx - 11} ${ry - 8}V${ry + 1}M${rx + 11} ${ry - 8}V${ry + 1}`} />
          <path className="pt-sign-board" d={`M${rx - 21} ${ry - 26}H${rx + 21}V${ry - 8}H${rx - 21}Z`} />
          <text x={rx} y={ry - 12.5}>DONE</text>
        </g>
      )}
    </svg>
  )
}

/** Which model each job goes to: the first choice as a lit line, its backups dashed, in the order they are tried. */
export function Wiring(p: { jobs: Job[]; open: string | null; onOpen: (job: string) => void }) {
  return (
    <Frame w0={960} h0={310} label="Jobs and the models they use, in order" className="pt-wiring" style={{ '--need': `${wiringHeight(p.jobs)}px` } as CSSProperties}>
      {(w, h) => <WiringPlan w={w} h={h} {...p} />}
    </Frame>
  )
}

function WiringPlan({ w: W, h: H, jobs, open, onOpen }: { w: number; h: number } & Parameters<typeof Wiring>[0]) {
  const models = modelsOf(jobs)
  const x2 = W - 190
  const jy = (i: number) => 34 + i * ((H - 62) / Math.max(1, jobs.length - 1))
  const my = (m: string) => 42 + models.indexOf(m) * ((H - 64) / Math.max(1, models.length - 1))
  const node = (x: number, y: number, z: number): Camera => ({ theta: 0.7, scale: 11, tilt: 0.5, cx: x, cy: y + z / 2 })
  const wires = jobs.flatMap((j, i) => j.models.map((m, k) => ({ job: j.job, i, m, k })))
  return (
    <>
      {[...wires].sort((a, b) => b.k - a.k || Number(a.job === open) - Number(b.job === open)).map((w) => {
        // Each wire leaves its job at its own height and turns in its own lane, so none runs along another.
        const a = jy(w.i) + (w.k - 0.5) * 9
        const b = my(w.m) + (w.i - (jobs.length - 1) / 2) * 6
        const lane = 194 + (w.i * 3 + w.k) * ((x2 - 344) / (jobs.length * 3))
        return (
          <g key={`${w.job}${w.m}`} className="pt-wire" data-first={w.k === 0 || undefined} data-on={w.job === open || undefined}>
            <path d={path([[178, a], [lane, a], [lane + Math.abs(b - a) * 0.5, b], [x2 - 26, b]], false)} />
            {w.k === 0 && <path className="pt-pulse" pathLength={100} data-tone={w.i % 3} d={path([[178, a], [lane, a], [lane + Math.abs(b - a) * 0.5, b], [x2 - 26, b]], false)} />}
            <circle cx={x2 - 26} cy={b} r="2.5" />
          </g>
        )
      })}
      {jobs.map((j, i) => (
        <g key={j.job} className="pt-node" data-on={j.job === open || undefined} role="button" tabIndex={0} aria-pressed={j.job === open} aria-label={`${j.job}: ${j.models.join(', then ')}`} onClick={() => onOpen(j.job)} onKeyDown={press(() => onOpen(j.job))}>
          <rect x="0" y={jy(i) - 13} width="180" height="26" className="pt-mark-hit" />
          <text x="2" y={jy(i) + 5} className="pt-art-name">
            {j.job}
          </text>
          <Solids cam={node(156, jy(i), 14)} solids={[box(-1.2, -1.2, 2.4, 2.4, 0, 14)]} />
        </g>
      ))}
      {models.map((m) => {
        const first = jobs.filter((j) => j.models[0] === m).length
        const z = Math.min(30, 10 + first * 5)
        return (
          <g key={m} className="pt-node" data-lit={first > 0 || undefined}>
            <Solids cam={node(x2, my(m), 14)} solids={[box(-1.4, -1.4, 2.8, 2.8, 0, z)]} lit={first > 0} floor={5} />
            <text x={x2 + 32} y={my(m) - 1} className="pt-art-name">
              {/* Live ids name the account first: "anthropic:claude-haiku-5-5". The whole id is the tooltip. */}
              <title>{m}</title>
              {modelName(m, models)}
            </text>
            <text x={x2 + 32} y={my(m) + 15} className="pt-art-sub">
              {first === 0 ? 'Backup only' : first === 1 ? 'First for 1 job' : `First for ${first} jobs`}
            </text>
          </g>
        )
      })}
    </>
  )
}
