// Topographic: the landscape as a pure function of world position. Seeded value noise, ridged fBm, a river
// valley with a lake, and a small plateau under each of the five towns. Same seed, same landscape, so every
// preview draws the same place. World units: x across (0 to 40), y away from the viewer (0 to 32 holds the
// towns; the land runs on into the distance), z up.

export const WATER = 0.8
/** Heights normalize against this for the color ramp (the tallest far peaks reach about here). */
export const Z_PEAK = 7.4

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Smooth value noise in [0, 1): seeded lattice values, smoothstep-interpolated. */
export function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  let fx = x - x0
  let fy = y - y0
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const a = hash2(x0, y0, seed)
  const b = hash2(x0 + 1, y0, seed)
  const c = hash2(x0, y0 + 1, seed)
  const d = hash2(x0 + 1, y0 + 1, seed)
  const top = a + (b - a) * fx
  return top + (c + (d - c) * fx - top) * fy
}

/** Ridged fBm in [0, 1]: sharp crests where the noise crosses its middle. */
export function ridged(x: number, y: number, seed: number, octaves = 6): number {
  let sum = 0
  let norm = 0
  let amp = 1
  let f = 1
  for (let o = 0; o < octaves; o++) {
    const n = valueNoise(x * f, y * f, seed + o * 17)
    const r = 1 - Math.abs(n * 2 - 1)
    sum += amp * r * r
    norm += amp
    amp *= 0.5
    f *= 2.1
  }
  return sum / norm
}

export function riverX(y: number): number {
  return 20.5 + 4.2 * Math.sin(0.17 * y + 0.35)
}

export const LAKE = { x: 24.2, y: 6.6, rx: 3.6, ry: 2.3 }

/** The land before the towns are leveled. */
export function rawHeight(x: number, y: number): number {
  const n = ridged(x / 9, y / 9, 11)
  // Dry ground everywhere (only the river and the lake go below the water line); low and gentle in front,
  // ranges rising with distance.
  let h = WATER + 0.3 + n * 4.4 * (0.55 + 1.1 * smoothstep(6, 52, y))
  // A broad valley follows the river; its floor stays dry ground (plains) a little above the water.
  const dx = x - riverX(y)
  const v = Math.exp(-((dx / 6.5) ** 2))
  const floor = WATER + 0.3 + 0.35 * valueNoise(x / 3, y / 3, 3)
  h = h * (1 - v) + Math.min(h, floor) * v
  // The river channel, fading out where it reaches the far ranges.
  h -= 1.2 * Math.exp(-((dx / 0.9) ** 2)) * (1 - smoothstep(30, 46, y))
  // A lake in a low basin.
  const lk = Math.exp(-(((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2) * 1.6)
  h = h * (1 - lk) + (WATER - 0.9) * lk
  // Gentle texture so flat ground never reads as a flat fill.
  h += 0.04 * (valueNoise(x * 1.9, y * 1.9, 5) - 0.5)
  return h
}

export type TownSpot = {
  id: string
  x: number
  y: number
  r: number
  z: number
}

const DESIGNED_SPOTS: Omit<TownSpot, 'z'>[] = [
  { id: 'research', x: 12.6, y: 19.6, r: 2.5 },
  { id: 'academic', x: 28.4, y: 20.4, r: 2.4 },
  { id: 'internships', x: 8.6, y: 10.6, r: 2.3 },
  { id: 'realtorch', x: 32.2, y: 10.8, r: 2.4 },
  { id: 'prep', x: 18.4, y: 12.3, r: 2.1 },
]

/** The five towns the land was designed with. */
export const DESIGNED_TOWNS = DESIGNED_SPOTS.length

/**
 * Build 0.10 (DEC3): a fixed ring of slots for workspaces added later, in the order they fill: first the dry
 * land around the lake, then outward. Each is on free land (never in water, clear of every other town).
 */
const ADDED_SPOTS: Omit<TownSpot, 'z'>[] = [
  { id: 'added1', x: 15.0, y: 5.5, r: 2.0 },
  { id: 'added2', x: 32.0, y: 4.0, r: 2.0 },
  { id: 'added3', x: 25.6, y: 14.8, r: 2.0 },
  { id: 'added4', x: 10.0, y: 3.5, r: 2.0 },
  { id: 'added5', x: 37.0, y: 5.0, r: 2.0 },
  { id: 'added6', x: 37.0, y: 15.0, r: 2.0 },
  { id: 'added7', x: 24.0, y: 24.0, r: 2.0 },
  { id: 'added8', x: 5.0, y: 15.5, r: 2.0 },
  { id: 'added9', x: 36.0, y: 25.0, r: 2.0 },
  { id: 'added10', x: 4.0, y: 23.0, r: 2.0 },
]

const SPOTS = [...DESIGNED_SPOTS, ...ADDED_SPOTS]

/** Each town's plateau: the ground at its center, kept clear of the water. */
export const TOWNS: TownSpot[] = SPOTS.map((t) => ({
  ...t,
  z: Math.max(rawHeight(t.x, t.y), WATER + 0.75),
}))

/** The town for the n-th workspace added beyond the designed ones (0 is the first), or null when the ring is full. */
export function addedTown(n: number): TownSpot | null {
  return Number.isInteger(n) && n >= 0 ? (TOWNS[DESIGNED_TOWNS + n] ?? null) : null
}

/** Workspace indices by town. API order can differ from the order the terrain was drawn in. */
export function townSlots(workspaces: readonly { id: string }[]): number[] {
  const slots: number[] = []
  let next = DESIGNED_TOWNS
  workspaces.forEach(({ id }, i) => {
    const designed = DESIGNED_SPOTS.findIndex((spot) => spot.id === id)
    const town = designed >= 0 ? designed : next++
    if (town < TOWNS.length) slots[town] = i
  })
  return slots
}

export function heightAt(x: number, y: number): number {
  let h = rawHeight(x, y)
  for (const t of TOWNS) {
    const dist = Math.hypot(x - t.x, y - t.y)
    if (dist >= t.r * 1.6) continue
    const m = 1 - smoothstep(t.r * 0.55, t.r * 1.6, dist)
    h = h * (1 - m) + t.z * m
  }
  return h
}

/** A second, fine noise for color texture (plus or minus a few percent). */
export function grain(x: number, y: number): number {
  return valueNoise(x * 2.3, y * 2.3, 29) - 0.5
}
