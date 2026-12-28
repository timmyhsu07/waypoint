// The street of the Workspaces page: the picked workspace's windows as buildings on their grid, or every workspace on one
// street with the same scale. Height is memory and lit is open; low blocks are open to dos, solid red when urgent.

import { useContext, useEffect, useMemo, useState } from 'react'
import type { Win, Ws } from '../../kit/hub'
import { about, aboutOpen, memWords } from '../../kit/memory'
import { STATUS_WORD, count } from '../../kit/rules'
import { lengthMin } from '../../kit/todo'
import { Frame, press } from './art'
import { kindOf } from './city'
import { noise } from './cityDetail'
import { seedOf, type Look } from './designs'
import { box, drawPrism, path, project, type Camera, type P2 } from './iso'
import { Life, seen, type Alive } from './Life'
import { liveGb } from './levels'
import { City } from './nightview'
import { Tower, useLater, useLooks, type Lot } from './Tower'
import { aliveOf, built, signOn } from './towers'

/** Past this many the buildings would run into each other; the rest are counted. */
const MOST = 8
const LONG = 27
const DEEP = 5.2
type Stand = { w: Win; i: number; ws: Ws; lot: Lot }
type Block = { ws: Ws; x: number; long: number; stands: Stand[]; more: number }

const cams = new Map<string, Camera>()
/** What stood here last: coming back to the page finds it standing, another workspace rises. */
let stood = ''

/** Where everything stands on a street this big. */
function planOf(list: Ws[], looks: Map<string, Look>, all: boolean, W: number, H: number) {
  const k = W / 960
  // The ground's near corner is the lowest point; the tallest building takes what is left above, less two lines of text.
  const size = `${W}x${H}${all}`
  const low: Camera = { theta: 0.14, scale: 33 * k, tilt: Math.max(0.24, Math.min(all ? 0.34 : 0.36, H / 640)), cx: 58 * k, cy: 0 }
  // One size keeps its camera, and with it the buildings drawn from there (towers.ts, `built`).
  const cam = cams.get(size) ?? { ...low, cy: H - (all ? 42 : 6) - project(low, LONG, DEEP)[1] }
  if (cams.size > 12) cams.clear()
  cams.set(size, cam)
  const gap = all ? 0.55 : 0
  const each = (LONG - gap * (list.length - 1)) / Math.max(1, list.length)
  const blocks = list.map((ws, b): Block => {
    const shown = ws.windows.slice(0, MOST)
    const x = b * (each + gap)
    const step = each / Math.max(all ? 1 : 2, shown.length)
    const wide = all ? Math.min(1.75, step * 0.9) : Math.min(2.25, step * 0.62)
    return {
      ws, x, long: each, more: ws.windows.length - shown.length,
      stands: shown.map((w, i) => ({ w, i, ws, lot: { look: looks.get(w.key) ?? { design: i, copy: 0 }, at: [x + step * (i + 0.5), all ? 1.15 + (i % 2) * 1.05 : 1.5], w: wide, d: wide, turn: 0.3 + noise(seedOf(w.key), 3) * 0.3 } })),
    }
  })
  const stands = blocks.flatMap((b) => b.stands)
  // The tallest reaches the line of names; every other building is on the same scale. The tabs keep the right corner.
  const over = (s: Stand) => (all ? 24 : 58) + (project(cam, ...s.lot.at)[0] > W - 215 ? 40 : 0)
  const perGb = Math.min(520, ...stands.map((s) => (project(cam, ...s.lot.at)[1] - over(s)) / Math.max(0.1, s.w.memGb)))
  return { cam, blocks, stands, perGb: Math.max(40, perGb) }
}
const heightOf = (w: Win, perGb: number) => (w.status === 'closed' ? 3 : Math.max(8, w.memGb * perGb))

type Props = { list: Ws[]; on: string; all: boolean; onOpen: (w: Win) => void; onPick: (id: string) => void }
export function Street({ list, on, all, onOpen, onPick }: Props) {
  const looks = useLooks(list)
  const shown = useMemo(() => (all ? list : list.filter((w) => w.id === on)), [all, list, on])
  const name = shown[0]?.name ?? ''
  const now = all ? 'all' : on
  const [first] = useState(stood)
  useEffect(() => {
    stood = now
  }, [now])
  const later = useLater()
  return (
    <Frame w0={960} h0={300} label={all ? 'Every workspace on one street: height is memory' : `${name} up close: height is memory`} className="pt-street" over={(w, h) => later && <Lights list={shown} looks={looks} all={all} w={w} h={h} />}>
      {(w, h) => <Plan w={w} h={h} list={shown} looks={looks} on={on} all={all} onOpen={onOpen} onPick={onPick} fresh={first !== now} />}
    </Frame>
  )
}

function Plan({ w: W, h: H, list, looks, on, all, onOpen, onPick, fresh }: Props & { w: number; h: number; looks: Map<string, Look>; fresh: boolean }) {
  const neon = useContext(City).on
  const { cam, blocks, perGb } = useMemo(() => planOf(list, looks, all, W, H), [list, looks, all, W, H])
  const grid = useMemo(() => {
    let d = ''
    for (let x = 0; x <= LONG + 0.01; x++) d += path([project(cam, x, -0.4), project(cam, x, DEEP)], false)
    for (let y = -0.4; y <= DEEP + 0.01; y += 0.8) d += path([project(cam, 0, y), project(cam, LONG, y)], false)
    return d
  }, [cam])
  // Lights left on the road in front, one color each way.
  const road = (y: number, seed: number) => Array.from({ length: 9 }, (_, i) => path([project(cam, i * 3 + ((i * seed) % 3) * 0.5, y), project(cam, i * 3 + 1.1 + ((i * seed * 7) % 5) * 0.3, y)], false)).join('')
  return (
    <>
      <path d={grid} className="pt-ground" />
      {blocks.map((b) => {
        const plot = path(([[b.x, -0.4], [b.x + b.long, -0.4], [b.x + b.long, DEEP], [b.x, DEEP]] as P2[]).map(([x, y]) => project(cam, x, y)))
        const [nx, ny] = project(cam, b.x, DEEP)
        const todos = b.ws.todos.filter((t) => !t.done)
        const picked = all && b.ws.id === on
        const pick = () => onPick(b.ws.id)
        return (
          <g key={b.ws.id} data-ws={b.ws.id}>
            <g className="pt-plot" data-on={picked || undefined} onClick={all ? pick : undefined}>
              <path d={plot} className="pt-plot-area" />
            </g>
            {all && (
              <g className="pt-lot-name" role="button" tabIndex={0} aria-pressed={picked} aria-label={`Select ${b.ws.name}`} data-on={picked || undefined} onClick={pick} onKeyDown={press(pick)}>
                <rect x={nx - 4} y={ny + 5} width={Math.max(60, (b.long - 0.3) * cam.scale)} height="37" />
                <text x={nx + 2} y={ny + 20} className="pt-art-name">
                  {b.ws.name}
                </text>
                <text x={nx + 2} y={ny + 36} className="pt-art-sub">
                  {aboutOpen(b.ws.windows)}
                  {liveGb(b.ws.windows)} GB, {todos.length ? count(todos.length, 'to do') : 'no to dos'}
                </text>
              </g>
            )}
          </g>
        )
      })}
      {neon && (
        <>
          <path d={road(3.15, 2)} className="pt-roadlight" data-tone="0" />
          <path d={road(3.45, 5)} className="pt-roadlight" data-tone="1" />
        </>
      )}
      {blocks.map((b, n) => (
        <g key={b.ws.id} data-ws={b.ws.id}>
          {b.more > 0 && (
            <text x={all ? project(cam, b.x + b.long, DEEP)[0] - 6 : W - 6} y={all ? project(cam, b.x + b.long, DEEP)[1] - 6 : 48} textAnchor="end" className="pt-art-sub">
              +{b.more}{all ? '' : ' more windows'}
            </text>
          )}
          {/* The far row first: what stands in front covers it. */}
          {[...b.stands].sort((p, q) => p.lot.at[1] - q.lot.at[1]).map(({ w, i, lot }) => {
            const live = w.status === 'open'
            const verb = live ? 'Go to' : w.status === 'asleep' ? 'Show' : 'Reopen'
            const say = `${w.title}, ${w.app}, ${memWords(w)}, ${STATUS_WORD[w.status]}`
            return (
              <g key={w.key} className="pt-bld pt-tow" data-live={live || undefined} data-on={!all || b.ws.id === on || undefined} role="button" tabIndex={0} aria-label={`${verb} ${say}`} onClick={() => onOpen(w)} onKeyDown={press(() => onOpen(w))}>
                {all && <title>{say}</title>}
                <Tower
                  cam={cam} id={w.key} index={i} lot={lot} app={w.app} gb={w.memGb} perGb={perGb} closed={w.status === 'closed'} live={live} delay={n * 45 + i * 55} fresh={fresh}
                  label={all ? undefined : ([x, y], clear) => (
                    <>
                      <text x={x} y={y - 21 - clear} textAnchor="middle" className="pt-art-name">
                        {w.title}
                      </text>
                      <text x={x} y={y - 6 - clear} textAnchor="middle" className="pt-art-sub">
                        {about([w])}
                        {w.memGb.toFixed(2)} GB, {STATUS_WORD[w.status].toLowerCase()}
                      </text>
                    </>
                  )}
                />
              </g>
            )
          })}
          {b.ws.todos.filter((t) => !t.done).slice(0, all ? 5 : 12).map((t, i, todos) => {
            const wide = all ? Math.min(0.8, (b.long - 0.4) / Math.max(4, todos.length) - 0.15) : 1.6
            const at = all ? b.x + 0.3 + i * (wide + 0.3) : (LONG / Math.max(2, todos.length)) * i + (LONG / Math.max(2, b.stands.length)) * 0.3
            return (
              <g key={t.id} className="pt-todo" data-on data-urgent={t.urgent || undefined}>
                {drawPrism(cam, box(at, all ? 3.75 : 3.7, wide, all ? 0.8 : 1.1, 0, Math.max(6, lengthMin(t.length) * (all ? 0.1 : 0.16)))).faces.map((f, k) => (
                  <path key={k} d={f} className="pt-face" />
                ))}
                <title>{t.text}</title>
              </g>
            )
          })}
        </g>
      ))}
    </>
  )
}

/** The lights that come and go, over the same buildings. */
function Lights({ list, looks, all, w: W, h: H }: { list: Ws[]; looks: Map<string, Look>; all: boolean; w: number; h: number }) {
  const { on: neon, motion } = useContext(City)
  const alive = useMemo((): Alive[] => {
    if (!motion) return []
    const { cam, stands, perGb } = planOf(list, looks, all, W, H)
    const drawn = [...stands].sort((a, b) => list.indexOf(a.ws) - list.indexOf(b.ws) || a.lot.at[1] - b.lot.at[1]).map((s) => {
      const site = { ...s.lot, seed: seedOf(s.w.key) }
      const z = heightOf(s.w, perGb)
      const live = s.w.status === 'open'
      return { live, key: s.w.key, art: built(cam, s.w.key, site, z, live), sign: neon && s.w.status !== 'closed' ? signOn(cam, site, z, s.w.key, s.i, kindOf(s.w.app), s.w.app, live) : null }
    })
    return drawn.flatMap((d, i) => (d.live ? [seen(aliveOf(d.key, d.art, d.sign), drawn.slice(i + 1).flatMap((x) => (x.sign ? [...x.art.walls, x.sign.quad] : x.art.walls)))] : []))
  }, [list, looks, all, W, H, neon, motion])
  return alive.length ? <Life list={alive} view={{ x: 0, y: 0, w: W, h: H }} /> : null
}
