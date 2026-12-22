// Topographic: what stands on the land and how each view frames it. One building per window (height is its
// memory, lit windows when it is live) plus smaller unlit houses for scale; the map camera frames all five
// towns, a town camera frames one.

import { fitCamera, type Camera, type Rect, type Vec3 } from './camera'
import { DESIGNED_TOWNS, TOWNS, hash2, heightAt } from './world'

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

/** The screens that stand somewhere in the land: each has a camera station of its own. */
export type PlaceId = 'today' | 'calendar' | 'prep' | 'inbox' | 'notes' | 'models'

export type View =
  /** `towns`: how many towns stand (the five designed ones at least); the camera frames only those. */
  | { kind: 'map'; towns?: number }
  | { kind: 'town'; town: number }
  /** A page's station. `town` (Notes) turns the camera toward that town; -1 or absent looks over all five. */
  | { kind: 'place'; place: PlaceId; town?: number }

export function viewKey(v: View): string {
  if (v.kind === 'map') return v.towns && v.towns > DESIGNED_TOWNS ? `map-${Math.min(v.towns, TOWNS.length)}` : 'map'
  if (v.kind === 'town') return `town${v.town}`
  return `place-${v.place}${v.town !== undefined && v.town >= 0 ? `-${v.town}` : ''}`
}

type Station = {
  yaw: number
  pitch: number
  target: Vec3
  dist: number
  /** Ground the frame must hold: x0, y0, x1, y1 (world units); heights come from the land. */
  box: [number, number, number, number]
  maxStep: number
}

/**
 * Each page's camera station. Today looks up the river valley from the trailhead; Calendar faces the far
 * ranges; Prep a high ridge; Inbox the lake in the lowland; Models looks out from a high pass; Notes looks at
 * the town the open note belongs to.
 */
const STATIONS: Record<Exclude<PlaceId, 'notes'>, Station> = {
  today: { yaw: 0.06, pitch: 0.17, target: [20.4, 16, 1.4], dist: 30, box: [6, 2, 35, 26], maxStep: 1.6 },
  calendar: { yaw: -0.12, pitch: 0.12, target: [18, 40, 3], dist: 34, box: [2, 22, 38, 50], maxStep: 2 },
  prep: { yaw: 0.42, pitch: 0.14, target: [26, 40, 3.2], dist: 26, box: [14, 28, 40, 48], maxStep: 1.8 },
  inbox: { yaw: -0.16, pitch: 0.2, target: [24.2, 8.4, 0.8], dist: 15, box: [17, 3.2, 31.5, 14], maxStep: 1.2 },
  models: { yaw: 0.55, pitch: 0.1, target: [30, 46, 4], dist: 36, box: [16, 30, 44, 56], maxStep: 2 },
}

function placeFrame(view: Extract<View, { kind: 'place' }>, W: number, H: number, safe: Rect): { cam: Camera; zRef: number; maxStep: number } {
  if (view.place === 'notes') {
    const i = view.town ?? -1
    if (i < 0) {
      const pts: Vec3[] = TOWNS.slice(0, DESIGNED_TOWNS).flatMap((t) => [
        [t.x - 1.5, t.y, t.z],
        [t.x + 1.5, t.y, t.z + 1],
      ] as Vec3[])
      const cam = fitCamera({ W, H, yaw: 0.1, pitch: 0.36, target: [20.4, 15.2, 1.6], dist: 30, points: pts, safe })
      return { cam, zRef: 1.4, maxStep: 1.6 }
    }
    const t = TOWNS[i]
    const pts: Vec3[] = [
      [t.x - 3.4, t.y, t.z],
      [t.x + 3.4, t.y, t.z],
      [t.x, t.y - 2, t.z],
      [t.x, t.y + 2.6, t.z + 1.6],
    ]
    const cam = fitCamera({ W, H, yaw: (TOWN_YAW[i] ?? 0) * 0.6, pitch: 0.4, target: [t.x, t.y, t.z], dist: 13, points: pts, safe })
    return { cam, zRef: t.z, maxStep: 1.4 }
  }
  const st = STATIONS[view.place]
  const [x0, y0, x1, y1] = st.box
  const pts: Vec3[] = []
  for (const [x, y] of [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
    [(x0 + x1) / 2, y1],
  ]) {
    pts.push([x, y, Math.max(heightAt(x, y), 0.8)])
  }
  const cam = fitCamera({ W, H, yaw: st.yaw, pitch: st.pitch, target: st.target, dist: st.dist, points: pts, safe })
  return { cam, zRef: st.target[2], maxStep: st.maxStep }
}

const TOWN_YAW = [-0.22, 0.2, -0.12, 0.26, 0.05]

/**
 * Frames a view inside `safe` (CSS px). Portrait frames turn the map a quarter so the towns' long axis runs
 * up the screen.
 */
export function frameView(view: View, W: number, H: number, safe: Rect): { cam: Camera; zRef: number; maxStep: number } {
  const portrait = W < 600 || W / H < 0.8
  if (view.kind === 'place') return placeFrame(view, W, H, safe)
  if (view.kind === 'map') {
    const pts: Vec3[] = []
    for (const t of TOWNS.slice(0, Math.max(DESIGNED_TOWNS, Math.min(view.towns ?? 0, TOWNS.length)))) {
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
