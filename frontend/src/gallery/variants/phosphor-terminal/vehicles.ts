// The vehicles of the Map: small solid cars for the roads (traffic.ts), and flat flyers for the air over them (Sky.tsx), which
// are line drawings in the theme's colors like everything else that is drawn there. Sizes are in cells, with the nose along x.
// All of them are Waypoint's own shapes; no company's or game's badge is on any.

import type { P2 } from './iso'

const mix = (a: string, n: number, b: string) => `color-mix(in srgb, ${a} ${n}%, ${b})`
type Pair = [number, number]
export type View = { theta: number; scale: number; tilt: number }
/** A block; `tx` and `ty` make its top smaller than its foot. */
type Block = { x: Pair; y: Pair; z: Pair; tx?: Pair; ty?: Pair; c: Ink }
type Ink = 'body' | 'trim' | 'glass' | 'head' | 'tail'
/** A lamp on the nose or the tail. */
type Lamp = { x: number; y: Pair; z: Pair; c: Ink }
export type Model = { blocks: Block[]; lamps: Lamp[] }

const lights = (x: number, y: number, z: Pair, wide = 0.05): Lamp[] => [-1, 1].flatMap((s): Lamp[] => {
  const at: Pair = [s * y - wide, s * y + wide]
  return [{ x, y: at, z, c: 'head' }, { x: -x, y: at, z, c: 'tail' }]
})
export const CARS: Model[] = [
  // A family car.
  { blocks: [{ x: [-0.42, 0.42], y: [-0.17, 0.17], z: [0.04, 0.2], tx: [-0.4, 0.38], ty: [-0.15, 0.15], c: 'body' }, { x: [-0.28, 0.16], y: [-0.14, 0.14], z: [0.2, 0.33], tx: [-0.2, 0.03], ty: [-0.11, 0.11], c: 'glass' }], lamps: lights(0.42, 0.11, [0.1, 0.16]) },
  // A low wedge.
  { blocks: [{ x: [-0.45, 0.45], y: [-0.18, 0.18], z: [0.03, 0.18], tx: [-0.43, 0.02], ty: [-0.16, 0.16], c: 'body' }, { x: [-0.3, 0.06], y: [-0.13, 0.13], z: [0.18, 0.27], tx: [-0.26, -0.1], ty: [-0.09, 0.09], c: 'glass' }, { x: [-0.45, -0.38], y: [-0.18, 0.18], z: [0.2, 0.24], c: 'trim' }], lamps: lights(0.45, 0.12, [0.05, 0.09], 0.06) },
  // A van.
  { blocks: [{ x: [-0.48, 0.44], y: [-0.18, 0.18], z: [0.05, 0.4], tx: [-0.48, 0.26], ty: [-0.17, 0.17], c: 'body' }, { x: [-0.4, 0.1], y: [-0.1, 0.1], z: [0.4, 0.44], c: 'trim' }], lamps: lights(0.44, 0.13, [0.1, 0.16], 0.04) },
  // A truck.
  { blocks: [{ x: [-0.65, 0.28], y: [-0.19, 0.19], z: [0.08, 0.5], c: 'trim' }, { x: [0.31, 0.65], y: [-0.17, 0.17], z: [0.05, 0.38], tx: [0.31, 0.56], c: 'body' }], lamps: lights(0.65, 0.12, [0.09, 0.15], 0.04) },
  // A taxi.
  { blocks: [{ x: [-0.42, 0.42], y: [-0.17, 0.17], z: [0.04, 0.21], tx: [-0.41, 0.36], ty: [-0.15, 0.15], c: 'trim' }, { x: [-0.3, 0.18], y: [-0.14, 0.14], z: [0.21, 0.34], tx: [-0.24, 0.06], ty: [-0.12, 0.12], c: 'glass' }, { x: [-0.13, -0.05], y: [-0.06, 0.06], z: [0.34, 0.4], c: 'head' }], lamps: lights(0.42, 0.11, [0.1, 0.16]) },
]

const both = (q: P2[]): P2[] => [...q, ...[...q].reverse().map(([x, y]): P2 => [x, -y])]
const tile = (x: number, y: number, w: number, h: number): P2[] => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]]
const pair = (x: number, y: number, w: number, h: number): P2[][] => [tile(x, y, w, h), tile(x, -y, w, h)]
const plus = (x: number, r: number, w: number): P2[] => [[x - w, -r], [x + w, -r], [x + w, -w], [x + r, -w], [x + r, w], [x + w, w], [x + w, r], [x - w, r], [x - w, w], [x - r, w], [x - r, -w], [x - w, -w]]
export type Flyer = 'guard' | 'medic' | 'board' | 'freight'
/** A flyer seen from above. `hull` is half its outline, nose first; `ink` is the theme's color it is drawn in. */
export type Plan = { ink: string; hull: P2[]; arms: P2[][]; pods: P2[][]; glass: P2[]; lines: P2[][]; sign?: P2[]; lamps?: [P2[], P2[]] }
export const FLYERS: Record<Flyer, Plan> = {
  // The heavy squad: an arrowhead with swept fins and two lamps that take turns.
  guard: {
    ink: '--hot', hull: [[1.2, 0.1], [0.75, 0.3], [0.1, 0.36], [-0.55, 0.36], [-1.05, 0.6], [-1.12, 0.52], [-0.88, 0.2]],
    arms: [...pair(0.5, 0.46, 0.09, 0.14), ...pair(-0.5, 0.48, 0.09, 0.12)], pods: [...pair(0.5, 0.68, 0.27, 0.14), ...pair(-0.45, 0.7, 0.27, 0.14)],
    glass: both([[0.86, 0.08], [0.48, 0.18], [0.3, 0.14]]), lines: [[[0.1, 0.36], [0.02, 0.14], [-0.78, 0.14]], [[0.1, -0.36], [0.02, -0.14], [-0.78, -0.14]]],
    lamps: [tile(-0.12, 0.12, 0.07, 0.1), tile(-0.12, -0.12, 0.07, 0.1)],
  },
  // The ambulance: a rounded hull with a plus on its roof.
  medic: {
    ink: '--hi', hull: [[1.02, 0.16], [0.82, 0.36], [-0.84, 0.4], [-1, 0.28]],
    arms: [...pair(0.55, 0.47, 0.09, 0.1), ...pair(-0.62, 0.48, 0.09, 0.1)], pods: [...pair(0.55, 0.67, 0.25, 0.13), ...pair(-0.62, 0.69, 0.25, 0.13)],
    glass: both([[0.82, 0.12], [0.7, 0.26], [0.42, 0.26]]), lines: [[[0.28, 0.38], [0.28, -0.38]]], sign: plus(-0.35, 0.24, 0.08),
    lamps: [tile(0.12, 0.2, 0.05, 0.1), tile(0.12, -0.2, 0.05, 0.1)],
  },
  // A long car for people who never touch the street.
  board: {
    ink: '--mark', hull: [[1.3, 0.08], [1.05, 0.24], [-1.05, 0.27], [-1.25, 0.16]],
    arms: [], pods: [...pair(0.78, 0.36, 0.22, 0.09), ...pair(-0.8, 0.38, 0.22, 0.09)],
    glass: both([[0.62, 0.1], [0.42, 0.18], [-0.72, 0.18]]), lines: [[[0.1, 0.18], [0.1, -0.18]], [[-0.3, 0.18], [-0.3, -0.18]]],
  },
  // Freight.
  freight: {
    ink: '--text', hull: [[1.15, 0.2], [1.02, 0.32], [0.62, 0.34], [0.56, 0.44], [-1.15, 0.44]],
    arms: pair(-0.3, 0.52, 0.1, 0.08), pods: [...pair(0.78, 0.5, 0.24, 0.13), ...pair(-0.78, 0.6, 0.27, 0.14)],
    glass: both([[1, 0.16], [0.84, 0.24]]), lines: [-0.75, -0.3, 0.15].map((x): P2[] => [[x, 0.44], [x, -0.44]]),
  },
}

/** Draws a flyer flat on the air it is in, its middle at 0, 0: dark panes between lines, as the towers under it are. */
export function drawFlat(g: CanvasRenderingContext2D, v: View, m: Plan, heading: number, of: (name: string) => string, beat: 0 | 1) {
  const [sin, cos] = [Math.sin(v.theta + heading), Math.cos(v.theta + heading)]
  const at = ([x, y]: P2): P2 => [(x * cos - y * sin) * v.scale, (x * sin + y * cos) * v.scale * v.tilt]
  const [bg, ink] = [of('--bg'), of(m.ink)]
  const shape = (q: P2[], fill: string | null, edge: string | null, wide = 1) => {
    g.beginPath()
    q.map(at).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)))
    if (fill) {
      g.closePath()
      g.fillStyle = fill
      g.fill()
    }
    if (!edge) return
    g.strokeStyle = edge
    g.lineWidth = wide
    g.stroke()
  }
  g.lineJoin = 'round'
  const [pane, thin] = [mix(ink, 16, bg), mix(ink, 62, bg)]
  m.arms.forEach((q) => shape(q, pane, thin))
  m.pods.forEach((q) => shape(q, mix(ink, 34, bg), ink))
  shape(both(m.hull), pane, ink, 1.4)
  m.lines.forEach((q) => shape(q, null, thin))
  shape(m.glass, mix(ink, 40, bg), thin)
  if (m.sign) shape(m.sign, ink, null)
  m.lamps?.forEach((q, i) => shape(q, i === beat ? ink : bg, ink))
}

/** What a vehicle is painted with: its colors, the ground it stands on, and what light is mixed with. */
export type Paint = { body: string; trim: string; glass: string; bg: string; core: string }

/** Draws a model with its middle at 0, 0. `heading` is the angle its nose points to on the ground; `beat` picks which light of a
    pair is on. */
export function drawModel(g: CanvasRenderingContext2D, v: View, m: Model, heading: number, ink: Paint) {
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
  const glow: Partial<Record<Ink, string>> = { head: '#fff3cf', tail: '#ff4040' }
  const color = (c: Ink) => glow[c] ?? ink[c as 'body' | 'trim' | 'glass']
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
  // A part that is wholly behind another along the hull is drawn first; the rest lie on each other as they are listed.
  const toward = near(1, 0) > 0 ? 1 : -1
  const left = [...m.blocks]
  while (left.length) {
    const i = left.findIndex((b, n) => left.every((o, k) => k === n || (toward > 0 ? b.x[1] <= o.x[0] : b.x[0] >= o.x[1]) || (n < k && !(toward > 0 ? o.x[1] <= b.x[0] : o.x[0] >= b.x[1])) || b.x[0] < o.x[1] && b.x[1] > o.x[0] && n < k))
    block(left.splice(Math.max(0, i), 1)[0])
  }
  for (const l of m.lamps) {
    const q = l.x > 0 ? [at(l.x, l.y[0], l.z[0]), at(l.x, l.y[1], l.z[0]), at(l.x, l.y[1], l.z[1]), at(l.x, l.y[0], l.z[1])] : [at(l.x, l.y[1], l.z[0]), at(l.x, l.y[0], l.z[0]), at(l.x, l.y[0], l.z[1]), at(l.x, l.y[1], l.z[1])]
    if (area(q) > 0) fill(q, color(l.c))
  }
}
