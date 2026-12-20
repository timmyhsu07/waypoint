// Topographic: the Canvas 2D renderer (no WebGL, so it runs without a GPU and five previews can share a page).
// Port of render_terrain.py's approach: a grid of quads drawn row by row from far to near (painter's
// algorithm), each quad filled with its elevation, slope and light color; contour segments after each row;
// buildings drawn as boxes after the row their front edge stands in. The grid is laid out in the camera's
// frustum (rows evenly spaced on screen, columns spanning the frame), so the land always fills the frame to
// the bottom edge and runs back until it fades into the haze.

import { forward, groundAtScreenY, project, right, screenYAtGround, type Camera, type Rect } from './camera'
import { css, landColor, mix, sunVector, waterColor, type Palette, type RGB, type SunSide } from './palette'
import { frameView, townBuildings, type Building, type View, type WindowState } from './scene'
import { TOWNS, WATER, grain, heightAt, smoothstep } from './world'

export type Grid = {
  key: string
  cam: Camera
  R: number
  C: number
  /** Forward ground distance of each row, far (row 0) to near. */
  S: Float64Array
  wx: Float32Array
  wy: Float32Array
  hz: Float32Array
  sx: Float32Array
  sy: Float32Array
  sFar: number
  farY: number
  shades: Map<string, Shade>
}

/** Per quad: the fill, and for quads the water line crosses, the color of their wet part. */
export type Shade = { fill: string[]; wet: (string | undefined)[] }

/** Grid size: quads across, and rows to aim for (more are added where the ground step gets long). */
export const COLS = 380
export const ROWS = 280

export type GridSpec = {
  view: View
  W: number
  H: number
  safe: Rect
  farFrac: number
  cols?: number
  rows?: number
}

export function gridKey(s: GridSpec): string {
  const v = s.view.kind === 'map' ? 'map' : `town${s.view.town}`
  const r = s.safe
  return `${v}|${s.W}x${s.H}|${r.l},${r.t},${r.r},${r.b}|${s.farFrac}|${s.cols ?? COLS}x${s.rows ?? ROWS}`
}

export function buildGrid(spec: GridSpec): Grid {
  const { W, H } = spec
  const { cam, zRef, maxStep } = frameView(spec.view, W, H, spec.safe)
  const C = spec.cols ?? COLS
  const rowsTarget = spec.rows ?? ROWS
  const yBottom = H * 1.6
  const farY = H * spec.farFrac
  let sFar = groundAtScreenY(cam, farY, zRef)
  if (!Number.isFinite(sFar) || sFar > 160) sFar = 160
  let sNear = groundAtScreenY(cam, yBottom, zRef)
  if (!Number.isFinite(sNear) || sNear < 0.2) sNear = 0.2
  const dY = (yBottom - Math.min(farY, screenYAtGround(cam, sFar, zRef))) / rowsTarget
  // Step from near to far: about dY on screen per row, never more than maxStep on the ground.
  const near: number[] = [sNear]
  let s = sNear
  while (s < sFar && near.length < rowsTarget * 3) {
    const y = screenYAtGround(cam, s, zRef)
    let next = groundAtScreenY(cam, y - dY, zRef)
    if (!Number.isFinite(next) || next - s > maxStep) next = s + maxStep
    s = Math.min(sFar, Math.max(next, s + 0.01))
    near.push(s)
  }
  const S = Float64Array.from(near.reverse())
  const R = S.length - 1
  const n = (R + 1) * (C + 1)
  const wx = new Float32Array(n)
  const wy = new Float32Array(n)
  const hz = new Float32Array(n)
  const sx = new Float32Array(n)
  const sy = new Float32Array(n)
  const [fx, fy] = forward(Math.atan2(cam.syaw, cam.cyaw))
  const [rx, ry] = right(Math.atan2(cam.syaw, cam.cyaw))
  const hc = cam.cz - zRef
  const margin = W * 0.08 + 8
  const p = [0, 0, 0]
  for (let k = 0; k <= R; k++) {
    const sk = S[k]
    const d = sk * cam.cp + hc * cam.sp
    const l0 = (-(cam.ox + margin) / cam.F) * d
    const l1 = ((W - cam.ox + margin) / cam.F) * d
    for (let j = 0; j <= C; j++) {
      const i = k * (C + 1) + j
      const l = l0 + ((l1 - l0) * j) / C
      const x = cam.cx + fx * sk + rx * l
      const y = cam.cy + fy * sk + ry * l
      const h = heightAt(x, y)
      wx[i] = x
      wy[i] = y
      hz[i] = h
      project(cam, x, y, Math.max(h, WATER), p)
      sx[i] = p[0]
      sy[i] = p[1]
    }
  }
  return {
    key: gridKey(spec),
    cam,
    R,
    C,
    S,
    wx,
    wy,
    hz,
    sx,
    sy,
    sFar,
    farY: screenYAtGround(cam, sFar, zRef),
    shades: new Map(),
  }
}

/** Haze share for a row at forward distance s: light near, full at the far edge. */
export function hazeAt(p: Palette, s: number, sFar: number): number {
  const t = s / sFar
  const f = 0.05 + 0.95 * Math.pow(smoothstep(0.12, 1, t), 1.35)
  return Math.min(1, Math.max(f * p.hazeStrength, smoothstep(0.82, 1, t)))
}

function lit(c: RGB, p: Palette, lam: number, occl: number): RGB {
  return [c[0] * (p.ambient[0] * occl + p.sun[0] * lam), c[1] * (p.ambient[1] * occl + p.sun[1] * lam), c[2] * (p.ambient[2] * occl + p.sun[2] * lam)]
}

/** Unit normal per vertex from central differences across its neighbors (x, y, z interleaved). */
function vertexNormals(g: Grid): Float32Array {
  const { R, C, wx, wy, hz } = g
  const out = new Float32Array((R + 1) * (C + 1) * 3)
  for (let k = 0; k <= R; k++) {
    const kf = Math.max(0, k - 1)
    const kn = Math.min(R, k + 1)
    for (let j = 0; j <= C; j++) {
      const jl = Math.max(0, j - 1)
      const jr = Math.min(C, j + 1)
      const a = k * (C + 1) + jl
      const b = k * (C + 1) + jr
      const f = kf * (C + 1) + j
      const n = kn * (C + 1) + j
      const ux = wx[b] - wx[a]
      const uy = wy[b] - wy[a]
      const uz = hz[b] - hz[a]
      const vx = wx[f] - wx[n]
      const vy = wy[f] - wy[n]
      const vz = hz[f] - hz[n]
      let nx = uy * vz - uz * vy
      let ny = uz * vx - ux * vz
      let nz = ux * vy - uy * vx
      if (nz < 0) {
        nx = -nx
        ny = -ny
        nz = -nz
      }
      const l = Math.hypot(nx, ny, nz) || 1
      const i = (k * (C + 1) + j) * 3
      out[i] = nx / l
      out[i + 1] = ny / l
      out[i + 2] = nz / l
    }
  }
  return out
}

/** One fill color per quad for a palette and sun; cached on the grid. */
export function shadeGrid(g: Grid, p: Palette, sun: SunSide): Shade {
  const key = `${p.id}|${sun}`
  const hit = g.shades.get(key)
  if (hit) return hit
  const L = sunVector(p, sun)
  const { R, C, wx, wy, hz, S } = g
  const vn = vertexNormals(g)
  const out: string[] = new Array(R * C)
  const wet: (string | undefined)[] = new Array(R * C)
  for (let k = 0; k < R; k++) {
    const haze = hazeAt(p, (S[k] + S[k + 1]) / 2, g.sFar)
    for (let j = 0; j < C; j++) {
      const i00 = k * (C + 1) + j
      const i01 = i00 + 1
      const i10 = i00 + C + 1
      const i11 = i10 + 1
      const h00 = hz[i00]
      const h01 = hz[i01]
      const h10 = hz[i10]
      const h11 = hz[i11]
      // Shade with smoothed normals (the average of the four corners'), so the light reads as land, not tiles.
      let nx = vn[i00 * 3] + vn[i01 * 3] + vn[i10 * 3] + vn[i11 * 3]
      let ny = vn[i00 * 3 + 1] + vn[i01 * 3 + 1] + vn[i10 * 3 + 1] + vn[i11 * 3 + 1]
      let nz = vn[i00 * 3 + 2] + vn[i01 * 3 + 2] + vn[i10 * 3 + 2] + vn[i11 * 3 + 2]
      const nl = Math.hypot(nx, ny, nz) || 1
      nx /= nl
      ny /= nl
      nz /= nl
      const slope = Math.hypot(nx, ny) / Math.max(nz, 0.05)
      const hAvg = (h00 + h01 + h10 + h11) / 4
      const hMin = Math.min(h00, h01, h10, h11)
      const hMax = Math.max(h00, h01, h10, h11)
      let c: RGB
      if (hMax < WATER) {
        // Flat water: lit as a level surface, darker with depth, a little sky in it with distance.
        const w = waterColor(p, WATER - hAvg)
        c = lit(w, p, Math.max(0, L[2]) * 0.85, 1)
        c = mix(c, p.skyHorizon, 0.05 + 0.15 * haze)
      } else {
        const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2])
        const occl = 1 - 0.22 * smoothstep(0.4, 1.8, slope)
        let a = landColor(p, Math.max(hAvg, WATER + 0.01), slope)
        const gr = 1 + 0.05 * grain((wx[i00] + wx[i11]) / 2, (wy[i00] + wy[i11]) / 2)
        a = [a[0] * gr, a[1] * gr, a[2] * gr]
        if (hMin < WATER) {
          a = mix(a, p.shore, 0.12)
          const w = mix(lit(waterColor(p, 0.05), p, Math.max(0, L[2]) * 0.85, 1), p.skyHorizon, 0.05 + 0.15 * haze)
          wet[k * C + j] = css(mix(w, p.haze, haze))
        }
        c = lit(a, p, lam, occl)
      }
      out[k * C + j] = css(mix(c, p.haze, haze))
    }
  }
  const shade = { fill: out, wet }
  g.shades.set(key, shade)
  return shade
}

export type DrawOptions = {
  palette: Palette
  sun: SunSide
  contours: boolean
  buildings: Building[]
  dpr: number
}

export type TownPin = {
  town: number
  x: number
  y: number
  gx: number
  gy: number
}
export type BuildingPin = { town: number; index: number; x: number; y: number }
/** Pin positions as fractions of the frame, plus the frame's size (CSS px) and which view drew them. */
export type Pins = {
  towns: TownPin[]
  buildings: BuildingPin[]
  W: number
  H: number
  view: string
}

const CONTOUR_STEP = 0.32

/** The wet part of a quad the water line crosses, cut along the line, with a faint shoreline. */
function drawWet(ctx: CanvasRenderingContext2D, idx: number[], hz: Float32Array, sx: Float32Array, sy: Float32Array, color: string, shore: string) {
  const poly: number[] = []
  const line: number[] = []
  for (let e = 0; e < 4; e++) {
    const a = idx[e]
    const b = idx[(e + 1) % 4]
    if (hz[a] < WATER) poly.push(sx[a], sy[a])
    if ((hz[a] - WATER) * (hz[b] - WATER) < 0) {
      const t = (WATER - hz[a]) / (hz[b] - hz[a])
      const x = sx[a] + (sx[b] - sx[a]) * t
      const y = sy[a] + (sy[b] - sy[a]) * t
      poly.push(x, y)
      line.push(x, y)
    }
  }
  if (poly.length < 6) return
  ctx.beginPath()
  ctx.moveTo(poly[0], poly[1])
  for (let i = 2; i < poly.length; i += 2) ctx.lineTo(poly[i], poly[i + 1])
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 0.6
  ctx.stroke()
  if (line.length >= 4) {
    ctx.beginPath()
    ctx.moveTo(line[0], line[1])
    ctx.lineTo(line[2], line[3])
    if (line.length >= 8) {
      ctx.moveTo(line[4], line[5])
      ctx.lineTo(line[6], line[7])
    }
    ctx.strokeStyle = shore
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

function drawSky(ctx: CanvasRenderingContext2D, g: Grid, p: Palette) {
  const { W, H } = g.cam
  const fy = Math.max(1, Math.min(H, g.farY))
  const grad = ctx.createLinearGradient(0, 0, 0, fy)
  grad.addColorStop(0, css(p.skyTop))
  grad.addColorStop(0.75, css(mix(p.skyTop, p.skyHorizon, 0.8)))
  grad.addColorStop(1, css(p.haze))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, fy + 1)
  ctx.fillStyle = css(p.haze)
  ctx.fillRect(0, fy, W, H - fy)
}

function drawContoursForRow(ctx: CanvasRenderingContext2D, g: Grid, k: number, p: Palette, haze: number) {
  const { C, hz, sx, sy } = g
  const minor = new Path2D()
  const major = new Path2D()
  let any = false
  const ex: number[] = [0, 0, 0, 0, 0, 0, 0, 0]
  for (let j = 0; j < C; j++) {
    const i00 = k * (C + 1) + j
    const idx = [i00, i00 + 1, i00 + C + 2, i00 + C + 1]
    const v0 = hz[idx[0]]
    const v1 = hz[idx[1]]
    const v2 = hz[idx[2]]
    const v3 = hz[idx[3]]
    const lo = Math.min(v0, v1, v2, v3)
    const hi = Math.max(v0, v1, v2, v3)
    if (lo < WATER + 0.05) continue
    const l0 = Math.ceil((lo - WATER) / CONTOUR_STEP)
    const l1 = Math.floor((hi - WATER) / CONTOUR_STEP)
    if (sx[idx[0]] < -20 && sx[idx[1]] < -20) continue
    if (sx[idx[0]] > g.cam.W + 20 && sx[idx[1]] > g.cam.W + 20) continue
    const vs = [v0, v1, v2, v3]
    for (let li = l0; li <= l1; li++) {
      const lv = WATER + li * CONTOUR_STEP
      let m = 0
      for (let e = 0; e < 4; e++) {
        const a = vs[e]
        const b = vs[(e + 1) % 4]
        if ((a - lv) * (b - lv) < 0) {
          const t = (lv - a) / (b - a)
          const ia = idx[e]
          const ib = idx[(e + 1) % 4]
          ex[m * 2] = sx[ia] + (sx[ib] - sx[ia]) * t
          ex[m * 2 + 1] = sy[ia] + (sy[ib] - sy[ia]) * t
          m++
        }
      }
      if (m < 2) continue
      const path = li % 5 === 0 ? major : minor
      path.moveTo(ex[0], ex[1])
      path.lineTo(ex[2], ex[3])
      if (m === 4) {
        path.moveTo(ex[4], ex[5])
        path.lineTo(ex[6], ex[7])
      }
      any = true
    }
  }
  if (!any) return
  const a = p.contourAlpha * (1 - haze)
  if (a < 0.02) return
  ctx.strokeStyle = css(p.contour, a)
  ctx.lineWidth = 0.7
  ctx.stroke(minor)
  ctx.strokeStyle = css(p.contour, Math.min(1, a * 1.7))
  ctx.lineWidth = 1.1
  ctx.stroke(major)
}

type Pt = [number, number]

function drawBuilding(ctx: CanvasRenderingContext2D, g: Grid, b: Building, p: Palette, L: number[], haze: number, dpr: number) {
  const cam = g.cam
  const z0 = heightAt(b.x, b.y) - 0.03
  const z1 = z0 + b.h + 0.03
  const hw = b.w / 2
  const hd = b.d / 2
  const xs = [b.x - hw, b.x + hw, b.x + hw, b.x - hw]
  const ys = [b.y - hd, b.y - hd, b.y + hd, b.y + hd]
  const base: Pt[] = []
  const top: Pt[] = []
  const q = [0, 0, 0]
  for (let i = 0; i < 4; i++) {
    project(cam, xs[i], ys[i], z0, q)
    base.push([q[0], q[1]])
    project(cam, xs[i], ys[i], z1, q)
    top.push([q[0], q[1]])
  }
  const albedo = b.index >= 0 ? p.building : p.buildingFill
  const faceColor = (n: [number, number, number]) => {
    const lam = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2])
    return mix(lit(albedo, p, 0.35 + 0.65 * lam, 1.25), p.haze, haze)
  }
  // Side faces: corners (0,1) face -y, (1,2) +x, (2,3) +y, (3,0) -x.
  const faces: {
    a: number
    c: number
    n: [number, number, number]
    dist: number
  }[] = []
  const normals: [number, number, number][] = [
    [0, -1, 0],
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
  ]
  for (let f = 0; f < 4; f++) {
    const a = f
    const c = (f + 1) % 4
    const mx = (xs[a] + xs[c]) / 2
    const my = (ys[a] + ys[c]) / 2
    const n = normals[f]
    if ((cam.cx - mx) * n[0] + (cam.cy - my) * n[1] <= 0) continue
    faces.push({ a, c, n, dist: Math.hypot(cam.cx - mx, cam.cy - my) })
  }
  faces.sort((u, v) => v.dist - u.dist)
  ctx.lineJoin = 'round'
  for (const f of faces) {
    const col = faceColor(f.n)
    ctx.beginPath()
    ctx.moveTo(base[f.a][0], base[f.a][1])
    ctx.lineTo(base[f.c][0], base[f.c][1])
    ctx.lineTo(top[f.c][0], top[f.c][1])
    ctx.lineTo(top[f.a][0], top[f.a][1])
    ctx.closePath()
    ctx.fillStyle = css(col)
    ctx.fill()
    ctx.strokeStyle = css(mix(col, [0, 0, 0], 0.35), 0.7)
    ctx.lineWidth = 0.6
    ctx.stroke()
    if (b.index >= 0) drawWindows(ctx, base[f.a], base[f.c], top[f.c], top[f.a], b, p, haze, dpr)
  }
  const roof = faceColor([0, 0, 1])
  ctx.beginPath()
  ctx.moveTo(top[0][0], top[0][1])
  for (let i = 1; i < 4; i++) ctx.lineTo(top[i][0], top[i][1])
  ctx.closePath()
  ctx.fillStyle = css(roof)
  ctx.fill()
  ctx.strokeStyle = css(mix(roof, [0, 0, 0], 0.3), 0.6)
  ctx.stroke()
}

function lerp2(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

function drawWindows(ctx: CanvasRenderingContext2D, b0: Pt, b1: Pt, t1: Pt, t0: Pt, b: Building, p: Palette, haze: number, dpr: number) {
  const faceH = Math.hypot(t0[0] - b0[0], t0[1] - b0[1])
  const faceW = Math.hypot(b1[0] - b0[0], b1[1] - b0[1])
  if (faceH < 8 || faceW < 4) return
  const floors = Math.max(1, Math.round(b.h / 0.17))
  const cols = 2
  const at = (u: number, v: number) => lerp2(lerp2(b0, b1, u), lerp2(t0, t1, u), v)
  const col = b.live ? p.window : p.windowOff
  ctx.fillStyle = css(mix(col, p.haze, haze * 0.6))
  if (b.live && p.glow > 0) {
    ctx.shadowColor = css(p.window, 0.85)
    ctx.shadowBlur = p.glow * dpr
  }
  ctx.beginPath()
  for (let f = 0; f < floors; f++) {
    const v0 = (f + 0.32) / (floors + 0.15)
    const v1 = (f + 0.78) / (floors + 0.15)
    for (let c = 0; c < cols; c++) {
      const u0 = (c + 0.28) / cols
      const u1 = (c + 0.72) / cols
      const a = at(u0, v0)
      const bb = at(u1, v0)
      const cc = at(u1, v1)
      const d = at(u0, v1)
      ctx.moveTo(a[0], a[1])
      ctx.lineTo(bb[0], bb[1])
      ctx.lineTo(cc[0], cc[1])
      ctx.lineTo(d[0], d[1])
      ctx.closePath()
    }
  }
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.shadowColor = 'transparent'
}

/** Draws the whole scene into ctx (already scaled to CSS px) and returns where the pins go. */
export function drawScene(ctx: CanvasRenderingContext2D, g: Grid, o: DrawOptions): Pins {
  const p = o.palette
  const { fill: fills, wet } = shadeGrid(g, p, o.sun)
  const shore = css(p.shore, 0.55)
  const { hz } = g
  const L = sunVector(p, o.sun)
  const { R, C, sx, sy, S } = g
  const { W, H } = g.cam
  drawSky(ctx, g, p)

  // Buildings by the row their front edge stands in.
  const [fx, fy] = [g.cam.syaw, g.cam.cyaw]
  const byRow = new Map<number, Building[]>()
  for (const b of o.buildings) {
    let sFront = Infinity
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const s = (b.x + (dx * b.w) / 2 - g.cam.cx) * fx + (b.y + (dy * b.d) / 2 - g.cam.cy) * fy
      sFront = Math.min(sFront, s)
    }
    if (sFront > S[0] || sFront < S[R]) continue
    let k = 0
    while (k < R - 1 && S[k + 1] >= sFront) k++
    const list = byRow.get(k) ?? []
    list.push(b)
    byRow.set(k, list)
  }

  const e = 0.6
  for (let k = 0; k < R; k++) {
    for (let j = 0; j < C; j++) {
      const i00 = k * (C + 1) + j
      const i01 = i00 + 1
      const i10 = i00 + C + 1
      const i11 = i10 + 1
      const x0 = sx[i00]
      const x1 = sx[i01]
      const x2 = sx[i11]
      const x3 = sx[i10]
      const y0 = sy[i00]
      const y1 = sy[i01]
      const y2 = sy[i11]
      const y3 = sy[i10]
      if (Math.max(x0, x1, x2, x3) < -2 || Math.min(x0, x1, x2, x3) > W + 2) continue
      if (Math.min(y0, y1, y2, y3) > H + 2 || Math.max(y0, y1, y2, y3) < -2) continue
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x1 + e, y1)
      ctx.lineTo(x2 + e, y2 + e)
      ctx.lineTo(x3, y3 + e)
      ctx.closePath()
      ctx.fillStyle = fills[k * C + j]
      ctx.fill()
      const wc = wet[k * C + j]
      if (wc) drawWet(ctx, [i00, i01, i11, i10], hz, sx, sy, wc, shore)
    }
    const haze = hazeAt(p, (S[k] + S[k + 1]) / 2, g.sFar)
    if (o.contours) drawContoursForRow(ctx, g, k, p, haze)
    const bs = byRow.get(k)
    if (bs) {
      bs.sort((a, b) => (b.x - g.cam.cx) * fx + (b.y - g.cam.cy) * fy - ((a.x - g.cam.cx) * fx + (a.y - g.cam.cy) * fy))
      for (const b of bs) drawBuilding(ctx, g, b, p, L, haze * 0.8, o.dpr)
    }
  }
  return pinsFor(g, o.buildings)
}

export function pinsFor(g: Grid, buildings: Building[]): Pins {
  const { W, H } = g.cam
  const q = [0, 0, 0]
  const towns: TownPin[] = TOWNS.map((t, i) => {
    const tall = buildings.filter((b) => b.town === i).reduce((m, b) => Math.max(m, b.h), 0.6)
    project(g.cam, t.x, t.y, t.z + tall + 0.12, q)
    const x = q[0] / W
    const y = q[1] / H
    project(g.cam, t.x, t.y, t.z, q)
    return { town: i, x, y, gx: q[0] / W, gy: q[1] / H }
  })
  const bp: BuildingPin[] = buildings
    .filter((b) => b.index >= 0)
    .map((b) => {
      project(g.cam, b.x, b.y, heightAt(b.x, b.y) + b.h, q)
      return { town: b.town, index: b.index, x: q[0] / W, y: q[1] / H }
    })
  return { towns, buildings: bp, W, H, view: '' }
}

/** All five towns' buildings for the given window states. */
export function allBuildings(states: WindowState[][], only?: number): Building[] {
  const out: Building[] = []
  states.forEach((wins, i) => {
    if (only === undefined || only === i) out.push(...townBuildings(i, wins))
  })
  return out
}
