// The vehicles of the Map, as small solid models: cars for the roads (traffic.ts) and flyers for the sky over them (Sky.tsx).
// A model is a list of blocks in cells, with its nose along x. It is drawn once for the way it heads and then only moved.
// All of them are Waypoint's own shapes; no company's or game's badge is on any.

import type { P2 } from './iso'

type Pair = [number, number]
/** A block; `tx` and `ty` make its top smaller than its foot. */
type Block = { x: Pair; y: Pair; z: Pair; tx?: Pair; ty?: Pair; c: Ink }
type Ink = 'body' | 'trim' | 'glass' | 'dark' | 'head' | 'tail' | 'red' | 'blue'
/** A lamp on the nose or the tail. */
type Lamp = { x: number; y: Pair; z: Pair; c: Ink }
export type Model = { long: number; blocks: Block[]; lamps: Lamp[]; /** Signs on its roof. */ marks?: { at: P2[]; z: number; c: Ink }[]; /** Where a flyer's engines are. */ pods?: P2[] }

const lights = (x: number, y: number, z: Pair, wide = 0.05): Lamp[] => [-1, 1].flatMap((s): Lamp[] => {
  const at: Pair = [s * y - wide, s * y + wide]
  return [{ x, y: at, z, c: 'head' }, { x: -x, y: at, z, c: 'tail' }]
})
export const CARS: Model[] = [
  // A family car.
  { long: 0.84, blocks: [{ x: [-0.42, 0.42], y: [-0.17, 0.17], z: [0.04, 0.2], tx: [-0.4, 0.38], ty: [-0.15, 0.15], c: 'body' }, { x: [-0.28, 0.16], y: [-0.14, 0.14], z: [0.2, 0.33], tx: [-0.2, 0.03], ty: [-0.11, 0.11], c: 'glass' }], lamps: lights(0.42, 0.11, [0.1, 0.16]) },
  // A low wedge.
  { long: 0.9, blocks: [{ x: [-0.45, 0.45], y: [-0.18, 0.18], z: [0.03, 0.18], tx: [-0.43, 0.02], ty: [-0.16, 0.16], c: 'body' }, { x: [-0.3, 0.06], y: [-0.13, 0.13], z: [0.18, 0.27], tx: [-0.26, -0.1], ty: [-0.09, 0.09], c: 'glass' }, { x: [-0.45, -0.38], y: [-0.18, 0.18], z: [0.2, 0.24], c: 'trim' }], lamps: lights(0.45, 0.12, [0.05, 0.09], 0.06) },
  // A van.
  { long: 0.96, blocks: [{ x: [-0.48, 0.44], y: [-0.18, 0.18], z: [0.05, 0.4], tx: [-0.48, 0.26], ty: [-0.17, 0.17], c: 'body' }, { x: [-0.4, 0.1], y: [-0.1, 0.1], z: [0.4, 0.44], c: 'trim' }], lamps: lights(0.44, 0.13, [0.1, 0.16], 0.04) },
  // A truck.
  { long: 1.3, blocks: [{ x: [-0.65, 0.28], y: [-0.19, 0.19], z: [0.08, 0.5], c: 'trim' }, { x: [0.31, 0.65], y: [-0.17, 0.17], z: [0.05, 0.38], tx: [0.31, 0.56], c: 'body' }], lamps: lights(0.65, 0.12, [0.09, 0.15], 0.04) },
  // A taxi.
  { long: 0.84, blocks: [{ x: [-0.42, 0.42], y: [-0.17, 0.17], z: [0.04, 0.21], tx: [-0.41, 0.36], ty: [-0.15, 0.15], c: 'trim' }, { x: [-0.3, 0.18], y: [-0.14, 0.14], z: [0.21, 0.34], tx: [-0.24, 0.06], ty: [-0.12, 0.12], c: 'glass' }, { x: [-0.13, -0.05], y: [-0.06, 0.06], z: [0.34, 0.4], c: 'head' }], lamps: lights(0.42, 0.11, [0.1, 0.16]) },
]

const four = (x: number, y: number): P2[] => [[x, y], [x, -y], [-x, y], [-x, -y]]
const plus = (x: number, r: number, w: number): P2[] => [[x - w, -r], [x + w, -r], [x + w, -w], [x + r, -w], [x + r, w], [x + w, w], [x + w, r], [x - w, r], [x - w, w], [x - r, w], [x - r, -w], [x - w, -w]]
export type Flyer = 'guard' | 'medic' | 'board' | 'freight'
export const FLYERS: Record<Flyer, Model & { ink: { body: string; trim: string } }> = {
  // The heavy squad: a black armored hull, red trim, a red and blue bar.
  guard: {
    long: 2.3, ink: { body: '#3a414d', trim: '#ff3b41' }, pods: four(0.68, 0.62),
    blocks: [
      { x: [-0.95, 0.75], y: [-0.36, 0.36], z: [0.2, 0.62], tx: [-0.8, 0.4], ty: [-0.24, 0.24], c: 'body' },
      { x: [0.6, 1.15], y: [-0.26, 0.26], z: [0.22, 0.44], tx: [0.6, 0.82], ty: [-0.18, 0.18], c: 'body' },
      { x: [0.18, 0.74], y: [-0.2, 0.2], z: [0.6, 0.74], tx: [0.22, 0.42], ty: [-0.14, 0.14], c: 'glass' },
      { x: [-0.8, 0.1], y: [-0.05, 0.05], z: [0.62, 0.66], c: 'trim' },
      { x: [-0.2, -0.08], y: [-0.22, 0], z: [0.64, 0.74], c: 'red' }, { x: [-0.2, -0.08], y: [0, 0.22], z: [0.64, 0.74], c: 'blue' },
      { x: [-1.05, -0.72], y: [-0.33, -0.27], z: [0.55, 0.98], tx: [-1.05, -0.92], c: 'trim' }, { x: [-1.05, -0.72], y: [0.27, 0.33], z: [0.55, 0.98], tx: [-1.05, -0.92], c: 'trim' },
    ],
    lamps: lights(1.15, 0.16, [0.24, 0.3]),
  },
  // The ambulance: white, a green plus on its roof.
  medic: {
    long: 2.2, ink: { body: '#e8f1ee', trim: '#12c48b' }, pods: four(0.72, 0.6),
    blocks: [
      { x: [-1, 0.95], y: [-0.36, 0.36], z: [0.2, 0.42], tx: [-1, 0.75], ty: [-0.36, 0.36], c: 'trim' },
      { x: [-1, 0.75], y: [-0.36, 0.36], z: [0.42, 0.76], tx: [-0.92, 0.28], ty: [-0.27, 0.27], c: 'body' },
      { x: [0.36, 0.72], y: [-0.27, 0.27], z: [0.44, 0.66], tx: [0.3, 0.42], ty: [-0.22, 0.22], c: 'glass' },
      { x: [0.02, 0.12], y: [-0.24, 0.24], z: [0.76, 0.83], c: 'red' },
    ],
    marks: [{ at: plus(-0.45, 0.22, 0.075), z: 0.765, c: 'trim' }], lamps: lights(0.95, 0.2, [0.24, 0.32]),
  },
  // A long car for people who never touch the street.
  board: {
    long: 2.5, ink: { body: '#4b4030', trim: '#f2c14e' }, pods: [[0.82, 0.42], [0.82, -0.42], [-0.86, 0.42], [-0.86, -0.42]],
    blocks: [
      { x: [-1.2, 1.2], y: [-0.27, 0.27], z: [0.2, 0.42], tx: [-1.05, 0.9], ty: [-0.24, 0.24], c: 'body' },
      { x: [-0.8, 0.6], y: [-0.21, 0.21], z: [0.42, 0.6], tx: [-0.62, 0.2], ty: [-0.15, 0.15], c: 'glass' },
      { x: [-0.6, 0.18], y: [-0.03, 0.03], z: [0.6, 0.62], c: 'trim' },
    ],
    lamps: lights(1.2, 0.18, [0.24, 0.29], 0.07),
  },
  // Freight.
  freight: {
    long: 2.5, ink: { body: '#5a5248', trim: '#ff8a2a' }, pods: four(0.84, 0.66),
    blocks: [
      { x: [-1.15, 0.55], y: [-0.4, 0.4], z: [0.24, 0.86], c: 'trim' },
      { x: [0.58, 1.15], y: [-0.32, 0.32], z: [0.2, 0.66], tx: [0.58, 0.9], ty: [-0.26, 0.26], c: 'body' },
    ],
    marks: [-0.85, -0.3, 0.25].map((x) => ({ at: [[x - 0.05, -0.4], [x + 0.05, -0.4], [x + 0.05, 0.4], [x - 0.05, 0.4]] as P2[], z: 0.865, c: 'body' as const })),
    lamps: lights(1.15, 0.22, [0.24, 0.32]),
  },
}

/** What a vehicle is painted with: its colors, the ground it stands on, and what light is mixed with. */
export type Paint = { body: string; trim: string; glass: string; bg: string; core: string }
export type View = { theta: number; scale: number; tilt: number }
const mix = (a: string, n: number, b: string) => `color-mix(in srgb, ${a} ${n}%, ${b})`

/** Draws a model with its middle at 0, 0. `heading` is the angle its nose points to on the ground; `beat` picks which light of a
    pair is on. */
export function drawModel(g: CanvasRenderingContext2D, v: View, m: Model, heading: number, ink: Paint, beat: 0 | 1 = 0) {
  const [sin, cos] = [Math.sin(v.theta), Math.cos(v.theta)]
  const [hs, hc] = [Math.sin(heading), Math.cos(heading)]
  const at = (x: number, y: number, z: number): P2 => {
    const [p, q] = [x * hc - y * hs, x * hs + y * hc]
    return [(p * cos - q * sin) * v.scale, (p * sin + q * cos) * v.scale * v.tilt - z * v.scale * 0.88]
  }
  const near = (x: number, y: number) => (x * hc - y * hs) * sin + (x * hs + y * hc) * cos
  const area = (q: P2[]) => q.reduce((n, p, i) => n + p[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * p[1], 0)
  const line = Math.max(0.5, v.scale / 46)
  const fill = (q: P2[], color: string, edge?: string) => {
    g.beginPath()
    q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)))
    g.closePath()
    g.fillStyle = color
    g.fill()
    if (!edge) return
    g.strokeStyle = edge
    g.lineWidth = line
    g.stroke()
  }
  const glow: Partial<Record<Ink, string>> = { head: '#fff3cf', tail: '#ff4040', red: beat ? '#ff3b41' : '#5a1a1e', blue: beat ? '#1b2a5c' : '#4a8cff' }
  const color = (c: Ink) => glow[c] ?? (c === 'dark' ? mix(ink.trim, 20, ink.bg) : ink[c as 'body' | 'trim' | 'glass'])
  const block = (b: Block) => {
    const [tx, ty] = [b.tx ?? b.x, b.ty ?? b.y]
    const foot = [at(b.x[0], b.y[0], b.z[0]), at(b.x[1], b.y[0], b.z[0]), at(b.x[1], b.y[1], b.z[0]), at(b.x[0], b.y[1], b.z[0])]
    const top = [at(tx[0], ty[0], b.z[1]), at(tx[1], ty[0], b.z[1]), at(tx[1], ty[1], b.z[1]), at(tx[0], ty[1], b.z[1])]
    const base = color(b.c)
    const edge = glow[b.c] ? undefined : mix(base, 62, ink.core)
    foot.forEach((_, i) => {
      const j = (i + 1) % 4
      const q = [foot[i], foot[j], top[j], top[i]]
      if (area(q) <= 0) return
      // Lit from the left.
      fill(q, q[0][1] > q[1][1] ? mix(base, 58, ink.bg) : mix(base, 82, ink.bg), edge)
    })
    fill(top, mix(base, 92, ink.core), edge)
  }
  const pod = ([x, y]: P2) => {
    // The light under an engine, then the engine.
    const [px, py] = at(x, y, 0.02)
    const r = v.scale * 0.34
    const s = g.createRadialGradient(px, py, 0, px, py, r)
    s.addColorStop(0, mix('#7fe3ff', 90, 'transparent'))
    s.addColorStop(0.45, mix('#37a8ff', 40, 'transparent'))
    s.addColorStop(1, 'transparent')
    g.fillStyle = s
    g.fillRect(px - r, py - r, r * 2, r * 2)
    block({ x: [x - 0.24, x + 0.24], y: [y - 0.13, y + 0.13], z: [0.14, 0.4], tx: [x - 0.18, x + 0.16], ty: [y - 0.1, y + 0.1], c: 'body' })
  }
  m.pods?.filter((p) => near(...p) < 0).forEach(pod)
  // A part that is wholly behind another along the hull is drawn first; the rest lie on each other as they are listed.
  const toward = near(1, 0) > 0 ? 1 : -1
  const left = [...m.blocks]
  while (left.length) {
    const i = left.findIndex((b, n) => left.every((o, k) => k === n || (toward > 0 ? b.x[1] <= o.x[0] : b.x[0] >= o.x[1]) || (n < k && !(toward > 0 ? o.x[1] <= b.x[0] : o.x[0] >= b.x[1])) || b.x[0] < o.x[1] && b.x[1] > o.x[0] && n < k))
    block(left.splice(Math.max(0, i), 1)[0])
  }
  for (const k of m.marks ?? []) fill(k.at.map(([x, y]) => at(x, y, k.z)), color(k.c))
  for (const l of m.lamps) {
    const q = l.x > 0 ? [at(l.x, l.y[0], l.z[0]), at(l.x, l.y[1], l.z[0]), at(l.x, l.y[1], l.z[1]), at(l.x, l.y[0], l.z[1])] : [at(l.x, l.y[1], l.z[0]), at(l.x, l.y[0], l.z[0]), at(l.x, l.y[0], l.z[1]), at(l.x, l.y[1], l.z[1])]
    if (area(q) > 0) fill(q, color(l.c))
  }
  m.pods?.filter((p) => near(...p) >= 0).forEach(pod)
}
