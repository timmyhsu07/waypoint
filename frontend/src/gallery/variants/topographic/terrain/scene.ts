// Topographic: what stands on the land and how each view frames it. One building per window (height is its
// memory, lit windows when it is live) plus smaller unlit houses for scale; the map camera frames all five
// towns, a town camera frames one.

import { fitCamera, type Camera, type Rect, type Vec3 } from './camera'
import { TOWNS, hash2, heightAt } from './world'

export type Building = {
  x: number
  y: number
  w: number
  d: number
  h: number
  /** Window index inside its workspace, or -1 for a house that only gives the town its scale. */
  index: number
  town: number
  live: boolean
}

export type WindowState = { memGb: number; live: boolean }

/** Key building spots around a town's center (a loose diamond), rotated per town. */
const KEY_SPOTS: [number, number][] = [
  [-0.66, -0.08],
  [0.06, 0.52],
  [0.66, 0.02],
  [-0.04, -0.6],
]

export function townBuildings(town: number, windows: WindowState[]): Building[] {
  const t = TOWNS[town]
  const rot = hash2(town, 3, 41) * Math.PI * 2
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const out: Building[] = []
  windows.forEach((win, i) => {
    const [ox, oy] = KEY_SPOTS[i % KEY_SPOTS.length]
    out.push({
      x: t.x + ox * cr - oy * sr,
      y: t.y + ox * sr + oy * cr,
      w: 0.34,
      d: 0.34,
      h: 0.28 + win.memGb * 1.75,
      index: i,
      town,
      live: win.live,
    })
  })
  // Houses on a ring around the key buildings, kept clear of them.
  for (let k = 0; k < 40 && out.length < windows.length + 15; k++) {
    const a = hash2(town, k, 7) * Math.PI * 2
    const r = 0.5 + hash2(town, k, 8) * 1.05
    const x = t.x + Math.cos(a) * r
    const y = t.y + Math.sin(a) * r * 0.9
    const w = 0.15 + hash2(town, k, 9) * 0.12
    if (out.some((b) => Math.hypot(b.x - x, b.y - y) < (b.w + w) * 0.5 + 0.12)) continue
    out.push({
      x,
      y,
      w,
      d: w * (0.8 + hash2(town, k, 10) * 0.4),
      h: 0.1 + hash2(town, k, 11) * 0.26,
      index: -1,
      town,
      live: false,
    })
  }
  return out
}

export type View = { kind: 'map' } | { kind: 'town'; town: number }

const TOWN_YAW = [-0.22, 0.2, -0.12, 0.26, 0.05]

/**
 * Frames a view inside `safe` (CSS px). Portrait frames turn the map a quarter so the towns' long axis runs
 * up the screen.
 */
export function frameView(view: View, W: number, H: number, safe: Rect): { cam: Camera; zRef: number; maxStep: number } {
  const portrait = W < 600 || W / H < 0.8
  if (view.kind === 'map') {
    const pts: Vec3[] = []
    for (const t of TOWNS) {
      pts.push([t.x - 1.9, t.y, t.z], [t.x + 1.9, t.y, t.z], [t.x, t.y - 1.6, t.z], [t.x, t.y + 1.6, t.z + 1.4])
    }
    const cam = portrait
      ? fitCamera({
          W,
          H,
          yaw: Math.PI / 2,
          pitch: 0.9,
          target: [20.4, 15.2, 1.6],
          dist: 25,
          points: pts,
          safe,
        })
      : fitCamera({
          W,
          H,
          yaw: 0,
          pitch: 0.6,
          target: [20.4, 15.2, 1.6],
          dist: 31,
          points: pts,
          safe,
        })
    return { cam, zRef: 1.4, maxStep: 1.6 }
  }
  const t = TOWNS[view.town]
  const pts: Vec3[] = [
    [t.x - 2.7, t.y, t.z],
    [t.x + 2.7, t.y, t.z],
    [t.x, t.y - 1.5, t.z],
    [t.x, t.y + 2.4, t.z + 1.5],
  ]
  const cam = fitCamera({
    W,
    H,
    yaw: TOWN_YAW[view.town] ?? 0,
    pitch: portrait ? 0.66 : 0.56,
    target: [t.x, t.y, t.z],
    dist: portrait ? 9 : 10,
    points: pts,
    safe,
  })
  return { cam, zRef: t.z, maxStep: 1.4 }
}

/** Ground under a point, for anchoring a pin. */
export function groundZ(x: number, y: number): number {
  return heightAt(x, y)
}
