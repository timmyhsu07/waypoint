// The buildings of the night city (0.19): thirty designs, each a kit of modules stacked from the street up. A building
// rises by getting more modules under its crown; the ones it already has stay as they are. Which design a window gets
// carries no data and stays with it, on the Map and on Workspaces: no two windows look alike while designs last, and
// after that the same body gets another crown. Height and light carry the data (Tower.tsx).

import { noise } from './cityDetail'

export type Skin = 'glass' | 'fins' | 'cells' | 'plain' | 'light' | 'grill' | 'shop' | 'led'
/** One module, in the building's own ground cells, centered on 0. `n` sides; `top` is how wide it is at its top against its
 *  foot; `slant` is how much lower, in px, its roof is on the left. */
export type Mod = { x: number; y: number; w: number; d: number; n: number; turn: number; z0: number; z1: number; top: number; slant: number; skin: Skin }
/** `w`, `d`: the footprint. `f`: the top of the street floor; `c`: where the crown starts; `u`: a module's usual height. */
type Room = { w: number; d: number; f: number; c: number; u: number; seed: number }

const mod = (r: Room, x: number, y: number, w: number, d: number, z0: number, z1: number, skin: Skin, more?: Partial<Mod>): Mod => {
  const n = more?.n ?? 4
  const s = Math.min(r.w, r.d)
  return { x: x * r.w, y: y * r.d, w: n > 4 || n === 3 ? w * s : w * r.w, d: n > 4 || n === 3 ? w * s : d * r.d, n, turn: 0, z0, z1, top: 1, slant: 0, skin, ...more }
}
/** Modules from `from` up to `to`. The last one is cut to fit, and a sliver joins the one under it. */
function stack(from: number, to: number, high: number | ((i: number) => number), make: (i: number, a: number, b: number) => Mod[]): Mod[] {
  const out: Mod[] = []
  for (let z = from, i = 0; to - z > 0.5; i++) {
    let end = Math.min(to, z + Math.max(5, typeof high === 'number' ? high : high(i)))
    if (to - end < 7) end = to
    out.push(...make(i, z, end))
    z = end
  }
  return out
}
/** A module on a ledge of light. */
const ledged = (r: Room, x: number, y: number, w: number, d: number, a: number, b: number, skin: Skin, more?: Partial<Mod>): Mod[] =>
  b - a < 9 ? [mod(r, x, y, w, d, a, b, skin, more)] : [mod(r, x, y, w + 0.07, d + 0.07, a, a + 2.6, 'light', more && { ...more, top: 1 }), mod(r, x, y, w, d, a + 2.6, b, skin, more)]

type Crown = (r: Room, x: number, y: number, w: number, a: number, b: number) => Mod[]
const mid = (a: number, b: number, k: number) => a + (b - a) * k
const CROWNS: Crown[] = [
  // Scaffolding, a pyramid, two machine rooms, a dome.
  (r, x, y, w, a, b) => [mod(r, x, y, w * 0.82, w * 0.82, a, b, 'grill')],
  (r, x, y, w, a, b) => [mod(r, x, y, w * 0.96, w * 0.96, a, b, 'plain', { top: 0.3 })],
  (r, x, y, w, a, b) => [mod(r, x - w * 0.2, y - w * 0.14, w * 0.42, w * 0.5, a, b, 'plain'), mod(r, x + w * 0.24, y + w * 0.12, w * 0.36, w * 0.46, a, mid(a, b, 0.6), 'grill')],
  (r, x, y, w, a, b) => [mod(r, x, y, w * 0.94, 0, a, mid(a, b, 0.5), 'light', { n: 12, top: 0.82 }), mod(r, x, y, w * 0.77, 0, mid(a, b, 0.5), b, 'plain', { n: 12, top: 0.36 })],
  // A ring on a stem, a landing pad, a sloped roof, three stacks.
  (r, x, y, w, a, b) => [mod(r, x, y, w * 0.4, 0, a, mid(a, b, 0.55), 'plain', { n: 8 }), mod(r, x, y, w * 1.04, 0, mid(a, b, 0.55), b, 'light', { n: 14 })],
  (r, x, y, w, a, b) => [mod(r, x, y, w * 0.6, w * 0.6, a, b - 2.4, 'grill'), mod(r, x, y, w * 1.12, 0, b - 2.4, b, 'plain', { n: 12 })],
  (r, x, y, w, a, b) => [mod(r, x, y, w * 0.9, w * 0.74, a, b, 'fins', { slant: (b - a) * 0.8 })],
  (r, x, y, w, a, b) => [-1, 0, 1].map((i) => mod(r, x + i * w * 0.27, y - i * w * 0.08, w * 0.24, 0, a, mid(a, b, 1 - Math.abs(i) * (i < 0 ? 0.5 : 0.28)), 'plain', { n: 8 })),
]

type Design = {
  id: string
  name: string
  /** Its own crown; another copy of the design takes the next one. */
  crown: number
  /** The crown's width against the footprint, and what stands on it. */
  cap: number
  masts: 'pair' | 'spire' | 'crane' | 'none'
  body: (r: Room) => Mod[]
}
const SIDES: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]]

export const DESIGNS: Design[] = [
  {
    id: 'terraces', name: 'Terraces', crown: 0, cap: 0.5, masts: 'pair',
    body: (r) => stack(r.f, r.c, r.u * 1.25, (i, a, b) => ledged(r, 0, 0, Math.max(0.5, 0.9 - i * 0.12), Math.max(0.5, 0.9 - i * 0.12), a, b, 'glass')),
  },
  {
    id: 'twins', name: 'Twins', crown: 2, cap: 0.5, masts: 'pair',
    body: (r) => [
      ...stack(r.f, r.f + (r.c - r.f) * 0.8, r.u * 1.5, (_, a, b) => ledged(r, -0.27, 0, 0.36, 0.74, a, b, 'fins')),
      ...stack(r.f, r.c, r.u * 1.5, (i, a, b) => [
        ...ledged(r, 0.23, 0, 0.4, 0.8, a, b, 'glass'),
        // A bridge from tower to tower, where both still stand.
        ...(i > 0 && a + 5 < r.f + (r.c - r.f) * 0.8 ? [mod(r, -0.03, 0.02, 0.12, 0.3, a, a + 5, 'light')] : []),
      ]),
    ],
  },
  {
    id: 'slab', name: 'Slab', crown: 6, cap: 0.86, masts: 'pair',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 1.7, (_, a, b) => ledged(r, 0, -0.14, 0.88, 0.46, a, b, 'fins')),
      ...stack(r.f, r.f + (r.c - r.f) * 0.5, r.u, (_, a, b) => [mod(r, 0.1, 0.27, 0.56, 0.34, a, b, 'glass')]),
    ],
  },
  {
    id: 'drum', name: 'Drum', crown: 4, cap: 0.62, masts: 'spire',
    body: (r) => stack(r.f, r.c, r.u * 1.1, (i, a, b) => [mod(r, 0, 0, 0.98, 0, a, Math.min(b, a + 3), 'light', { n: 14 }), ...(b - a > 4 ? [mod(r, 0, 0, i % 3 === 2 ? 0.7 : 0.84, 0, a + 3, b, 'glass', { n: 14 })] : [])]),
  },
  {
    id: 'works', name: 'Works', crown: 0, cap: 0.6, masts: 'crane',
    body: (r) =>
      stack(r.f, r.c, r.u, (i, a, b) => [
        mod(r, -0.04, -0.04, 0.8, 0.8, a, b, i % 2 ? 'glass' : 'cells'),
        // Boxes bolted to the walls, on another side at each floor.
        ...(b - a > 14 ? [i % 2 ? mod(r, 0.43, noise(r.seed, i) * 0.3 - 0.15, 0.14, 0.38, a + 4, b - 3, 'plain') : mod(r, noise(r.seed, i) * 0.3 - 0.15, 0.43, 0.42, 0.14, a + 5, b - 4, 'light')] : []),
      ]),
  },
  {
    id: 'pagoda', name: 'Pagoda', crown: 1, cap: 0.6, masts: 'spire',
    body: (r) =>
      stack(r.f, r.c, r.u * 0.8, (i, a, b) => {
        const w = Math.max(0.52, 0.86 - i * 0.05)
        return b - a < 8 ? [mod(r, 0, 0, w, 0, a, b, 'glass', { n: 6 })] : [mod(r, 0, 0, w, 0, a, b - 3.4, 'glass', { n: 6, top: 0.92 }), mod(r, 0, 0, w * 0.94, 0, b - 3.4, b, 'light', { n: 6, top: 1.22 })]
      }),
  },
  {
    id: 'twist', name: 'Twist', crown: 1, cap: 0.56, masts: 'spire',
    body: (r) => stack(r.f, r.c, Math.max(9, r.u * 0.46), (i, a, b) => [mod(r, 0, 0, 0.74, 0.74, a, b, i % 4 === 3 ? 'light' : 'glass', { turn: i * 0.17 })]),
  },
  {
    id: 'capsules', name: 'Capsules', crown: 2, cap: 0.5, masts: 'pair',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 2, (_, a, b) => [mod(r, 0, 0, 0.52, 0.52, a, b, 'fins')]),
      ...stack(r.f + 1, r.c - 2, Math.max(11, r.u * 0.5), (i, a, b) =>
        SIDES.flatMap(([sx, sy], k) => {
          if (b - a < 8 || noise(r.seed + i * 3, k + 1) < 0.3) return []
          const off = (noise(r.seed + i, k + 9) - 0.5) * 0.3
          return [mod(r, sx * 0.37 + (sy ? off : 0), sy * 0.37 + (sx ? off : 0), sx ? 0.22 : 0.32, sy ? 0.22 : 0.32, a + 1, b - 1.5, 'cells')]
        }),
      ),
    ],
  },
  {
    id: 'needle', name: 'Needle', crown: 3, cap: 0.34, masts: 'spire',
    body: (r) => {
      const dish = mid(r.f, r.c, 0.7)
      const h = Math.min(9, (r.c - dish) * 0.5)
      return [
        ...stack(r.f, dish, r.u * 1.4, (_, a, b) => [mod(r, 0, 0, 0.5, 0, a, b, 'fins', { n: 8, top: 0.94 })]),
        mod(r, 0, 0, 0.5, 0, dish, dish + h * 0.6, 'plain', { n: 14, top: 2 }),
        mod(r, 0, 0, 1, 0, dish + h * 0.6, dish + h, 'light', { n: 14 }),
        ...stack(dish + h, r.c, r.u, (_, a, b) => [mod(r, 0, 0, 0.38, 0, a, b, 'glass', { n: 8 })]),
      ]
    },
  },
  {
    id: 'gate', name: 'Gate', crown: 5, cap: 0.6, masts: 'none',
    body: (r) => {
      const span = mid(r.f, r.c, 0.58)
      return [
        ...[-0.33, 0.33].flatMap((x) => stack(r.f, span, r.u * 1.2, (_, a, b) => ledged(r, x, 0, 0.27, 0.76, a, b, 'fins'))),
        ...stack(span, r.c, r.u, (_, a, b) => ledged(r, 0, 0, 0.93, 0.8, a, b, 'glass')),
      ]
    },
  },
  {
    id: 'shelves', name: 'Shelves', crown: 7, cap: 0.64, masts: 'none',
    body: (r) => stack(r.f, r.c, r.u * 0.85, (i, a, b) => [mod(r, i % 2 ? 0.11 : -0.11, [0.08, 0, -0.08, 0][i % 4], 0.72, 0.72, a, b, (['cells', 'glass', 'fins'] as const)[i % 3])]),
  },
  {
    id: 'cross', name: 'Cross', crown: 4, cap: 0.42, masts: 'pair',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 1.4, (_, a, b) => [mod(r, 0, 0, 0.36, 0.36, a, b, 'plain')]),
      ...SIDES.flatMap(([sx, sy], k) => stack(r.f, mid(r.f, r.c, [0.86, 0.96, 0.6, 0.72][(k + r.seed) % 4]), r.u * 1.2, (_, a, b) => ledged(r, sx * 0.32, sy * 0.32, sx ? 0.28 : 0.34, sy ? 0.28 : 0.34, a, b, k % 2 ? 'glass' : 'fins'))),
    ],
  },
  {
    id: 'blade', name: 'Blade', crown: 1, cap: 0.5, masts: 'spire',
    body: (r) => stack(r.f, r.c, r.u * 1.3, (i, a, b) => ledged(r, 0, 0, Math.max(0.66, 1.06 - i * 0.07), 0, a, b, i % 2 ? 'fins' : 'glass', { n: 3, turn: 0.5 })),
  },
  {
    id: 'tanks', name: 'Tanks', crown: 7, cap: 0.5, masts: 'none',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 1.2, (_, a, b) => ledged(r, -0.16, -0.16, 0.56, 0.56, a, b, 'cells')),
      ...stack(r.f, mid(r.f, r.c, 0.72), r.u * 0.9, (_, a, b) => [mod(r, 0.3, -0.06, 0.32, 0, a, b, 'plain', { n: 10 }), mod(r, 0.3, -0.06, 0.36, 0, b - 2, b, 'light', { n: 10 })].slice(0, b - a > 6 ? 1 : 1)),
      ...stack(r.f, mid(r.f, r.c, 0.5), r.u * 0.9, (_, a, b) => [mod(r, -0.08, 0.3, 0.34, 0, a, b, 'plain', { n: 10 })]),
      ...stack(r.f, mid(r.f, r.c, 0.3), r.u * 0.9, (_, a, b) => [mod(r, 0.28, 0.31, 0.26, 0, a, b, 'light', { n: 10 })]),
    ],
  },
  {
    id: 'hourglass', name: 'Hourglass', crown: 5, cap: 0.7, masts: 'pair',
    body: (r) => {
      // Narrow in the middle: every module takes over the width of the one under it.
      const wide = (z: number) => 0.52 + 0.4 * Math.abs((z - r.f) / Math.max(1, r.c - r.f) - 0.5) * 2
      return stack(r.f, r.c, r.u * 0.8, (i, a, b) => [mod(r, 0, 0, wide(a), wide(a), a, b, i % 3 === 1 ? 'fins' : 'glass', { top: wide(b) / wide(a) })])
    },
  },
  {
    id: 'pylons', name: 'Pylons', crown: 0, cap: 0.4, masts: 'none',
    body: (r) => [
      ...stack(r.f, r.f + (r.c - r.f) * 0.84, r.u, (_, a, b) => ledged(r, 0, 0, 0.6, 0.6, a, b, 'glass')),
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([sx, sy], k) => stack(r.f, mid(r.f, r.c, [1, 0.93, 0.97, 0.89][(k + r.seed) % 4]), r.u * 2.2, (_, a, b) => [mod(r, sx * 0.37, sy * 0.37, 0.16, 0.16, a, b, 'plain')])),
    ],
  },
  {
    id: 'dome', name: 'Dome', crown: 3, cap: 0.9, masts: 'none',
    body: (r) => stack(r.f, r.c, r.u * 0.9, (i, a, b) => [mod(r, 0, 0, i ? 0.92 : 1.02, 0, a, b, i % 2 ? 'fins' : 'cells', { n: 10, top: i ? 1 : 0.92 })]),
  },
  {
    id: 'spiral', name: 'Spiral', crown: 0, cap: 0.4, masts: 'pair',
    body: (r) => [[-1, -1, 0.52], [1, -1, 0.68], [-1, 1, 0.34], [1, 1, 0.86]].flatMap(([sx, sy, k], i) => stack(r.f, mid(r.f, r.c, k), r.u, (_, a, b) => ledged(r, sx * 0.23, sy * 0.23, 0.42, 0.42, a, b, i % 2 ? 'glass' : 'fins'))).concat(stack(mid(r.f, r.c, 0.86), r.c, r.u, (_, a, b) => [mod(r, 0.23, 0.23, 0.34, 0.34, a, b, 'glass')])),
  },
  {
    id: 'screen', name: 'Screen', crown: 2, cap: 0.6, masts: 'pair',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 1.5, (_, a, b) => [mod(r, 0, -0.08, 0.82, 0.62, a, b, 'glass')]),
      // A wall of light hung in front, one panel per module.
      ...stack(r.f + 4, mid(r.f, r.c, 0.9), r.u * 0.9, (_, a, b) => (b - a > 7 ? [mod(r, -0.06, 0.28, 0.62, 0.05, a + 1.5, b, 'led')] : [])),
      ...stack(r.f, mid(r.f, r.c, 0.66), r.u, (_, a, b) => [mod(r, 0.45, -0.1, 0.07, 0.3, a, b, 'plain')]),
    ],
  },
  {
    id: 'decks', name: 'Decks', crown: 5, cap: 0.56, masts: 'spire',
    body: (r) => stack(r.f, r.c, Math.max(10, r.u * 0.5), (i, a, b) => (b - a < 7 ? [mod(r, 0, 0, 0.6, 0.6, a, b, 'plain')] : [mod(r, 0, 0, 0.62, 0.62, a, b - 3, i % 2 ? 'cells' : 'glass'), mod(r, 0, 0, i % 4 === 3 ? 0.76 : 0.96, i % 4 === 1 ? 0.76 : 0.96, b - 3, b, i % 3 === 2 ? 'light' : 'plain')])),
  },
  // ---- ten more (2026-12-28), for the skylines and for windows past the first twenty
  {
    id: 'overhang', name: 'Overhang', crown: 5, cap: 0.9, masts: 'pair',
    // Wider the higher it gets.
    body: (r) => stack(r.f, r.c, r.u * 1.15, (_, a, b) => {
      const w = 0.5 + 0.46 * ((a - r.f) / Math.max(1, r.c - r.f))
      return ledged(r, 0, 0, w, w, a, b, 'glass')
    }),
  },
  {
    id: 'monolith', name: 'Monolith', crown: 0, cap: 0.74, masts: 'none',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 3, (_, a, b) => [mod(r, 0, -0.1, 0.84, 0.5, a, b, 'plain')]),
      // One slit of light from the street to the roof.
      ...stack(r.f, r.c - 3, r.u * 1.6, (_, a, b) => [mod(r, 0.14, 0.18, 0.13, 0.06, a, b, 'light')]),
      ...stack(r.f, mid(r.f, r.c, 0.44), r.u, (_, a, b) => [mod(r, -0.25, 0.24, 0.32, 0.22, a, b, 'cells')]),
    ],
  },
  {
    id: 'helix', name: 'Helix', crown: 4, cap: 0.5, masts: 'spire',
    body: (r) => [
      ...stack(r.f, r.c, r.u * 1.8, (_, a, b) => [mod(r, 0, 0, 0.46, 0.46, a, b, 'grill')]),
      // Rooms that wind around the shaft, a quarter turn at each step.
      ...stack(r.f, r.c - 3, Math.max(10, r.u * 0.6), (i, a, b) => {
        const [sx, sy] = SIDES[(i + r.seed) % 4]
        return b - a < 7 ? [] : [mod(r, sx * 0.34, sy * 0.34, sx ? 0.28 : 0.6, sy ? 0.28 : 0.6, a, b - 2, i % 3 ? 'cells' : 'glass')]
      }),
    ],
  },
  {
    id: 'triad', name: 'Triad', crown: 4, cap: 0.44, masts: 'pair',
    body: (r) => {
      const ring = mid(r.f, r.c, 0.62)
      return [
        ...[[0, -0.26, 1], [-0.27, 0.17, 0.9], [0.27, 0.17, 0.78]].flatMap(([x, y, k], i) => stack(r.f, mid(r.f, r.c, k), r.u * 1.3, (_, a, b) => [mod(r, x, y, 0.42, 0, a, b, i % 2 ? 'fins' : 'glass', { n: 10 })])),
        // What holds the three together.
        ...(r.c - r.f > 30 ? [mod(r, 0, 0.02, 0.98, 0, ring, ring + 4, 'light', { n: 14 })] : []),
      ]
    },
  },
  {
    id: 'reactor', name: 'Reactor', crown: 3, cap: 0.62, masts: 'none',
    body: (r) => {
      // A cooling tower: a waist two thirds up, and bands of light around it.
      const wide = (z: number) => 0.62 + 0.42 * Math.abs((z - r.f) / Math.max(1, r.c - r.f) - 0.66) ** 1.4
      return stack(r.f, r.c, r.u * 0.9, (i, a, b) => [mod(r, 0, 0, wide(a), 0, a, b, i % 3 === 2 ? 'light' : i % 2 ? 'fins' : 'plain', { n: 14, top: wide(b) / wide(a) })])
    },
  },
  {
    id: 'hive', name: 'Hive', crown: 7, cap: 0.62, masts: 'pair',
    // Homes piled on homes, no two floors in line.
    body: (r) => stack(r.f, r.c, Math.max(10, r.u * 0.55), (i, a, b) => {
      const [p, q] = [noise(r.seed + i, 3) - 0.5, noise(r.seed + i, 8) - 0.5]
      return b - a < 7
        ? [mod(r, 0, 0, 0.7, 0.7, a, b, 'plain')]
        : [mod(r, -0.2 + p * 0.1, q * 0.14, 0.5, 0.78, a, b, 'cells'), mod(r, 0.25 + q * 0.12, p * 0.16, 0.4, 0.7, a, b - (i % 3 ? 0 : 3), i % 4 === 1 ? 'grill' : 'cells')]
    }),
  },
  {
    id: 'horns', name: 'Horns', crown: 1, cap: 0.24, masts: 'none',
    body: (r) => {
      const deck = mid(r.f, r.c, 0.6)
      return [
        ...stack(r.f, deck, r.u * 1.2, (i, a, b) => ledged(r, 0, 0, 0.9, 0.66, a, b, i % 2 ? 'fins' : 'glass')),
        mod(r, 0, 0, 0.96, 0.72, deck, deck + 2.6, 'light'),
        // Two horns, one a little higher, and the crown's stem between them.
        ...[-0.33, 0.33].flatMap((x, i) => stack(deck + 2.6, mid(deck, r.c, i ? 1 : 0.8), r.u * 1.1, (_, a, b) => [mod(r, x, 0, 0.22, 0.5, a, b, 'fins')])),
        ...stack(deck + 2.6, r.c, r.u * 2, (_, a, b) => [mod(r, 0, 0, 0.12, 0.2, a, b, 'grill')]),
      ]
    },
  },
  {
    id: 'lantern', name: 'Lantern', crown: 0, cap: 0.5, masts: 'spire',
    body: (r) => stack(r.f, r.c, r.u * 0.75, (i, a, b) => (i % 3 === 1 && b - a > 8 ? [mod(r, 0, 0, 0.7, 0.7, a, b, 'led')] : [mod(r, 0, 0, i % 3 ? 0.6 : 0.82, i % 3 ? 0.6 : 0.82, a, b, i % 3 ? 'grill' : 'glass')])),
  },
  {
    id: 'cascade', name: 'Cascade', crown: 6, cap: 0.44, masts: 'pair',
    // Steps down to one side, each roof a garden of light.
    body: (r) => [
      ...stack(r.f, r.c, r.u * 1.6, (_, a, b) => [mod(r, -0.26, 0, 0.4, 0.8, a, b, 'fins')]),
      ...[[0.02, 0.74], [0.2, 0.52], [0.36, 0.3]].flatMap(([x, k]) => stack(r.f, mid(r.f, r.c, k), r.u, (_, a, b) => ledged(r, x, 0, 0.18, 0.8, a, b, 'glass'))),
    ],
  },
  {
    id: 'stilts', name: 'Stilts', crown: 2, cap: 0.6, masts: 'crane',
    body: (r) => {
      const deck = mid(r.f, r.c, 0.34)
      return [
        ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => stack(r.f, deck, r.u * 3, (_, a, b) => [mod(r, x * 0.34, y * 0.34, 0.13, 0.13, a, b, 'plain')])),
        ...stack(r.f, deck, r.u * 3, (_, a, b) => [mod(r, 0, 0, 0.2, 0, a, b, 'light', { n: 8 })]),
        ...stack(deck, r.c, r.u, (i, a, b) => ledged(r, 0, 0, i % 2 ? 0.8 : 0.92, i % 2 ? 0.8 : 0.92, a, b, i % 2 ? 'cells' : 'glass')),
      ]
    },
  },
]

/** Which building: a design, and how many times it has been given out before (its crown changes with that). */
export type Look = { design: number; copy: number }
export type Plan = { mods: Mod[]; body: [number, number]; masts: Design['masts'] }

/** The modules of a building `z` px high on a foot `w` by `d` cells, `px` wide on screen. */
export function raise(look: Look, w: number, d: number, z: number, px: number, seed: number): Plan {
  const design = DESIGNS[look.design % DESIGNS.length]
  const f = Math.min(11, z * 0.15)
  const room: Room = { w, d, f, c: z, u: Math.max(14, Math.min(34, px * 0.42)), seed }
  // A closed window: only the lot.
  if (z < 7) return { mods: [mod(room, 0, 0, 0.94, 0.94, 0, z, 'plain')], body: [0, z], masts: 'none' }
  const c = z - Math.max(3, Math.min(px * 0.34, 22, z * 0.17))
  room.c = c
  const at = design.id === 'spiral' ? 0.23 : design.id === 'cascade' ? -0.26 : 0
  const back = design.id === 'slab' ? -0.14 : design.id === 'monolith' ? -0.1 : design.id === 'tanks' ? -0.16 : 0
  const mods = [mod(room, 0, 0, 0.98, 0.98, 0, f, 'shop'), ...design.body(room), ...CROWNS[(design.crown + look.copy) % CROWNS.length](room, design.id === 'tanks' ? -0.16 : at, design.id === 'cascade' ? 0 : back || at, design.cap, design.id === 'pylons' ? mid(f, c, 0.84) : c, z)]
  return { mods, body: [f, c], masts: z < 30 ? 'none' : look.copy % 2 && design.masts === 'none' ? 'pair' : design.masts }
}

const hash = (s: string) => [...s].reduce((n, ch) => (n * 33 + ch.charCodeAt(0)) >>> 0, 5381)
/** A look for every key. A key keeps the one it holds; a new one takes the free design nearest its own number. */
export function assign(keys: string[], held: Map<string, Look>): Map<string, Look> {
  const now = new Map<string, Look>()
  const used = new Set<string>()
  const id = (l: Look) => `${l.design}:${l.copy}`
  for (const k of keys) {
    const l = held.get(k)
    if (l && !used.has(id(l))) used.add(id(l)), now.set(k, l)
  }
  for (const k of keys) {
    if (now.has(k)) continue
    const start = hash(k) % DESIGNS.length
    for (let i = 0; !now.has(k); i++) {
      const l = { design: (start + i) % DESIGNS.length, copy: Math.floor(i / DESIGNS.length) }
      if (!used.has(id(l))) used.add(id(l)), now.set(k, l)
    }
  }
  return now
}

let held = new Map<string, Look>()
/** The looks of every window, the same on every page while Waypoint is open. */
export function looksOf(list: { windows: { key: string }[] }[]): Map<string, Look> {
  held = assign([...new Set(list.flatMap((ws) => ws.windows.map((w) => w.key)))], held)
  return held
}
export const seedOf = (key: string) => hash(key) % 997
