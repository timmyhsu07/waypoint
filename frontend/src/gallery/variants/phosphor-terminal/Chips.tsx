// The threads as a stack of circuit boards at the foot of the inbox list, newest on top; the open one is drawn out. A
// board's chip, traces and small parts come from the thread's own id, so every thread has its own and keeps it.
// Contacts run along the front edge; a filled corner is a priority.

import { useContext, useMemo } from 'react'
import type { Hub } from '../../kit/hub'
import { Frame, press } from './art'
import { noise } from './cityDetail'
import { seedOf } from './designs'
import { box, drawPrism, path, project, type Camera, type P2 } from './iso'
import { City } from './nightview'

/** Half a board, in cells. */
const [HX, HY] = [4.5, 2.8]
const OUT = 2.2
const THICK = 5

type Board = { chip: string; dies: string; pins: string; traces: string; bright: string; vias: P2[]; parts: string; contacts: string; mark: string }
/** One board's drawing, seen by `c`, whose ground is the board's top. */
export function boardOf(c: Camera, x: number, seed: number): Board {
  const at = (a: number, b: number) => project(c, x + a, b)
  const rect = (a: number, b: number, w: number, h: number) => path([at(a, b), at(a + w, b), at(a + w, b + h), at(a, b + h)])
  const line = (...p: P2[]) => path(p.map(([a, b]) => at(a, b)), false)
  const out: Board = { chip: '', dies: '', pins: '', traces: '', bright: '', vias: [], parts: '', contacts: '', mark: '' }
  const cx = -0.5 + (noise(seed, 1) - 0.5) * 2.4
  const cy = -0.25
  const [w, h] = [1.15 + noise(seed, 2) * 0.35, 1.05]
  out.chip = rect(cx - w, cy - h, w * 2, h * 2)
  out.dies = rect(cx - w * 0.62, cy - h * 0.6, w * 1.24, h * 1.2)
  // A mark in one corner says which pin is the first.
  out.mark = rect(cx - w + 0.16, cy - h + 0.16, 0.24, 0.24)
  const wire = (from: P2, k: number, d: string) => (noise(seed + k, 5) > 0.72 ? (out.bright += d) : (out.traces += d), void from)
  const PINS = 6
  for (let i = 0; i < PINS; i++) {
    const t = (i + 0.5) / PINS
    for (const s of [-1, 1]) {
      // Left and right: out, a bend of 45 degrees, and on to the edge or to a via.
      const y = cy - h + t * h * 2
      const x0 = cx + s * w
      out.pins += line([x0, y], [x0 + s * 0.24, y])
      const bend = (i - (PINS - 1) / 2) * 0.17
      const x1 = x0 + s * (0.4 + Math.abs(i - (PINS - 1) / 2) * 0.12)
      const far = noise(seed + i * 3, s + 7)
      const end = far > 0.45 ? s * (HX - 0.12) : x1 + s * (0.7 + far * 1.6)
      const stop = Math.abs(end) > HX - 0.15 ? s * (HX - 0.12) : end
      const y1 = y + bend
      const x2 = x1 + s * Math.abs(bend)
      if ((stop - x2) * s > 0.1) {
        wire([x0, y], i + s * 20, line([x0 + s * 0.24, y], [x1, y], [x2, y1], [stop, y1]))
        if (Math.abs(stop) < HX - 0.15) out.vias.push(at(stop, y1))
      }
      // Front and back.
      const px = cx - w + t * w * 2
      const y0 = cy + s * h
      out.pins += line([px, y0], [px, y0 + s * 0.2])
      const lean = (i - (PINS - 1) / 2) * 0.22
      const ye = s < 0 ? -HY + 0.1 : HY - 0.62
      if (noise(seed + i, s + 31) > 0.25) wire([px, y0], i + s * 40, line([px, y0 + s * 0.2], [px, y0 + s * 0.4], [px + lean, y0 + s * (0.4 + Math.abs(lean))], [px + lean, ye]))
    }
  }
  // A memory chip, and rows of small parts, where the big one leaves room.
  const side = cx > -0.5 ? -1 : 1
  const mx = side < 0 ? -HX + 0.45 : HX - 1.95
  for (let k = 0; k < 2; k++) {
    out.parts += rect(mx, -2.35 + k * 1.05, 1.45, 0.72)
    for (let i = 0; i < 5; i++) out.pins += line([mx + 0.18 + i * 0.27, -1.63 + k * 1.05], [mx + 0.18 + i * 0.27, -1.5 + k * 1.05])
  }
  for (let i = 0; i < 5; i++) if (noise(seed, i + 50) > 0.2) out.parts += rect(-side * (HX - 0.9) + (i % 2) * 0.34 - 0.2, -2.3 + i * 0.42, 0.2, 0.26)
  const n = 22
  for (let i = 0; i < n; i++) if (i !== 7) out.contacts += rect(-HX + 0.3 + (i * (HX * 2 - 0.6)) / n, HY - 0.46, ((HX * 2 - 0.6) / n) * 0.62, 0.4)
  return out
}

export function Chips({ list: all, open, unread, onOpen }: { list: Hub['mail']; open: string | null; unread: (id: string) => boolean; onOpen: (id: string) => void }) {
  // Eight fit; the whole list is right over them.
  const from = Math.max(0, Math.min(all.length - 8, all.findIndex((m) => m.id === open) - 4))
  const list = all.slice(from, from + 8)
  const fit = (W: number, H: number) => {
    const n = list.length
    // The whole stack, the drawn-out board and the rings under it, inside the frame.
    const s = Math.min((W * 0.6) / 12.7, (H - 22 - (n - 1) * 13) / 5.8)
    const step = Math.min(s * 1.9, (H - 22 - 5.8 * s) / Math.max(1, n - 1))
    return { s, step, cx: 7 + 5.3 * s, cy: H - 9 - 3.2 * s }
  }
  return (
    <Frame
      w0={430} h0={250} label="The threads as a stack of circuit boards" className="pt-chips"
      over={(W, H) => {
        const { s, cx, cy } = fit(W, H)
        return <i className="pt-holo-ring" style={{ left: cx - s * 5, top: cy - s * 0.7, width: s * 10, height: s * 2.6, margin: 0 }} aria-hidden />
      }}
    >
      {(W, H) => <Stack list={list} open={open} unread={unread} onOpen={onOpen} W={W} {...fit(W, H)} />}
    </Frame>
  )
}

function Stack({ list, open, unread, onOpen, W, s, step, cx, cy }: { list: Hub['mail']; open: string | null; unread: (id: string) => boolean; onOpen: (id: string) => void; W: number; s: number; step: number; cx: number; cy: number }) {
  const neon = useContext(City).on
  const n = list.length
  const ids = list.map((m) => m.id).join()
  const boards = useMemo(
    () =>
      list.map((m, i) => {
        const cam: Camera = { theta: 0.62, scale: s, tilt: 0.5, cx, cy }
        const z = (n - 1 - i) * step
        const x = m.id === open ? OUT : 0
        const lift: Camera = { ...cam, cy: cy - z - THICK }
        return { id: m.id, body: drawPrism(cam, box(x - HX, -HY, HX * 2, HY * 2, z, z + THICK)).faces, art: boardOf(lift, x, seedOf(m.id)), right: project(cam, x + HX, -HY, z + 3), corner: path(([[x + 3.1, -HY], [x + HX, -HY], [x + HX, -1.4]] as P2[]).map((p) => project(lift, ...p))) }
      }),
    [ids, open, s, step, cx, cy], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const x1 = cx + 7.35 * s + 26
  const room = Math.max(6, Math.floor((W - x1 - 4) / 7.6))
  const names = (list.length - 1) * step + 6
  const gap = Math.max(17, Math.min(30, names / Math.max(1, n - 1)))
  const top = boards.length ? boards[0].right[1] - 6 : 0
  return (
    <>
      {neon && (
        <g className="pt-holo" aria-hidden>
          {[1, 0.7, 0.4].map((k) => (
            <ellipse key={k} cx={cx} cy={cy + s * 0.6} rx={s * 5.1 * k} ry={s * 1.35 * k} data-tone={k === 0.7 ? 0 : 1} />
          ))}
        </g>
      )}
      {[...boards].reverse().map((b) => {
        const i = list.findIndex((m) => m.id === b.id)
        const m = list[i]
        const y = top + i * gap
        return (
          <g key={m.id} className="pt-board" data-ws={m.ws} data-on={m.id === open || undefined} data-unread={unread(m.id) || undefined} role="button" tabIndex={0} aria-label={`Open ${m.subject}`} onClick={() => onOpen(m.id)} onKeyDown={press(() => onOpen(m.id))}>
            <title>{`${m.subject}, ${m.from}`}</title>
            {b.body.map((d, k) => (
              <path key={k} d={d} className="pt-board-body" />
            ))}
            <path d={b.art.traces} className="pt-board-trace" />
            <path d={b.art.bright} className="pt-board-trace" data-lit />
            <path d={b.art.parts} className="pt-board-part" />
            <path d={b.art.chip} className="pt-board-chip" />
            <path d={b.art.pins} className="pt-board-pin" />
            <path d={b.art.dies} className="pt-board-die" />
            <path d={b.art.mark} className="pt-board-gold" />
            <path d={b.art.contacts} className="pt-board-gold" />
            {b.art.vias.map(([vx, vy], k) => (
              <circle key={k} cx={vx} cy={vy} r="1.5" className="pt-board-via" />
            ))}
            {m.priority && <path d={b.corner} className="pt-letter-flag" />}
            <path d={path([b.right, [x1 - 16, y], [x1 - 5, y]], false)} className="pt-board-lead" />
            <text x={x1} y={y + 5} className="pt-art-name">
              {m.from.length > room ? `${m.from.slice(0, room - 1).trimEnd()}…` : m.from}
            </text>
          </g>
        )
      })}
    </>
  )
}
