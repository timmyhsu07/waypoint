// Topographic: a perspective camera (position, yaw, downward pitch, focal length, screen center) and a fit
// that frames a set of world points inside a safe rectangle of the canvas. Ported from render_terrain.py.

export type Vec3 = [number, number, number]

export type Camera = {
  cx: number
  cy: number
  cz: number
  cp: number
  sp: number
  cyaw: number
  syaw: number
  pitch: number
  F: number
  ox: number
  oy: number
  W: number
  H: number
}

export type Rect = { l: number; t: number; r: number; b: number }

/** Screen x, y (CSS px) and depth along the view direction. Depth is clamped just in front of the camera. */
export function project(cam: Camera, x: number, y: number, z: number, out: number[] = [0, 0, 0]): number[] {
  const px0 = x - cam.cx
  const py0 = y - cam.cy
  const pz = z - cam.cz
  const px = px0 * cam.cyaw - py0 * cam.syaw
  const py = px0 * cam.syaw + py0 * cam.cyaw
  let d = py * cam.cp - pz * cam.sp
  const up = py * cam.sp + pz * cam.cp
  if (d < 0.05) d = 0.05
  out[0] = cam.ox + (px / d) * cam.F
  out[1] = cam.oy - (up / d) * cam.F
  out[2] = d
  return out
}

/** Forward direction on the ground for a yaw (0 looks along +y). */
export function forward(yaw: number): [number, number] {
  return [Math.sin(yaw), Math.cos(yaw)]
}

/** Lateral direction (screen right) on the ground. */
export function right(yaw: number): [number, number] {
  return [Math.cos(yaw), -Math.sin(yaw)]
}

export type FitOptions = {
  W: number
  H: number
  yaw: number
  pitch: number
  /** World point the camera looks at, and how far back it stands. */
  target: Vec3
  dist: number
  /** Points that must land inside `safe`. */
  points: Vec3[]
  safe: Rect
}

/** Places the camera `dist` behind `target`, then scales and centers so `points` fill `safe`. */
export function fitCamera(o: FitOptions): Camera {
  const cp = Math.cos(o.pitch)
  const sp = Math.sin(o.pitch)
  const [fx, fy] = forward(o.yaw)
  const cam: Camera = {
    cx: o.target[0] - fx * cp * o.dist,
    cy: o.target[1] - fy * cp * o.dist,
    cz: o.target[2] + sp * o.dist,
    cp,
    sp,
    cyaw: Math.cos(o.yaw),
    syaw: Math.sin(o.yaw),
    pitch: o.pitch,
    F: 1,
    ox: 0,
    oy: 0,
    W: o.W,
    H: o.H,
  }
  let u0 = Infinity
  let u1 = -Infinity
  let v0 = Infinity
  let v1 = -Infinity
  const p = [0, 0, 0]
  for (const [x, y, z] of o.points) {
    project(cam, x, y, z, p)
    u0 = Math.min(u0, p[0])
    u1 = Math.max(u1, p[0])
    v0 = Math.min(v0, p[1])
    v1 = Math.max(v1, p[1])
  }
  const sw = Math.max(1, o.safe.r - o.safe.l)
  const sh = Math.max(1, o.safe.b - o.safe.t)
  const F = Math.min(sw / Math.max(1e-6, u1 - u0), sh / Math.max(1e-6, v1 - v0))
  cam.F = F
  cam.ox = (o.safe.l + o.safe.r) / 2 - ((u0 + u1) / 2) * F
  cam.oy = (o.safe.t + o.safe.b) / 2 - ((v0 + v1) / 2) * F
  return cam
}

/**
 * Forward ground distance (from the camera's foot) at which the plane z = zRef crosses screen row Y on the
 * center line; Infinity at or above the horizon.
 */
export function groundAtScreenY(cam: Camera, Y: number, zRef: number): number {
  const hc = cam.cz - zRef
  const q = (cam.oy - Y) / cam.F
  const den = cam.sp - q * cam.cp
  if (den <= 1e-6) return Infinity
  return (hc * (cam.cp + q * cam.sp)) / den
}

/** Screen row of the plane z = zRef at forward ground distance s. */
export function screenYAtGround(cam: Camera, s: number, zRef: number): number {
  const hc = cam.cz - zRef
  const d = s * cam.cp + hc * cam.sp
  const up = s * cam.sp - hc * cam.cp
  return cam.oy - (up / d) * cam.F
}

/** The row where infinitely distant flat ground would meet the sky. */
export function horizonY(cam: Camera): number {
  return cam.oy - (cam.sp / cam.cp) * cam.F
}
