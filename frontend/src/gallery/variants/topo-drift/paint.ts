// Topo drift: builds a land (field, lines, water) and paints it. Terrain.tsx decides when; nothing here keeps state.

import { contours, levelLines, streams, type Contours, type Line, type Stream } from './contour'
import { buildGrid, type FieldSpec, type Grid, type Source } from './field'
import { hex, mix, rampAt, rgb, type Palette } from './palette'

export const DRIFT_MARGIN = 14
/** Grid spacing in px. */
export const CELL = 5
/** The tint reaches its top this many lines up. */
const TINT_LINES = 34

export type Rect = { x0: number; x1: number; y0: number; y1: number }
export type Size = { W: number; H: number }
export type Land = { grid: Grid; lines: Contours; shore: Line[]; streams: Stream[]; water: number }

/** Page fractions to canvas fractions (the canvas is larger than the visible ground by the drift margin). */
export function canvasFrac(x: number, y: number, { W, H }: Size): [number, number] {
  return [(x * W + DRIFT_MARGIN) / (W + 2 * DRIFT_MARGIN), (y * H + DRIFT_MARGIN) / (H + 2 * DRIFT_MARGIN)]
}

function toCanvas(s: Source, size: Size): Source {
  const [x, y] = canvasFrac(s.x, s.y, size)
  return { ...s, x, y, sx: (s.sx * size.W) / (size.W + 2 * DRIFT_MARGIN), sy: (s.sy * size.H) / (size.H + 2 * DRIFT_MARGIN) }
}

export function makeGrid(spec: FieldSpec, size: Size): Grid {
  const CW = size.W + 2 * DRIFT_MARGIN
  const CH = size.H + 2 * DRIFT_MARGIN
  return buildGrid({ ...spec, sources: spec.sources.map((s) => toCanvas(s, size)) }, Math.ceil(CW / CELL) + 1, Math.ceil(CH / CELL) + 1, CW / CH)
}

/** Everything drawn from a grid. `starts` are where streams rise. */
export function survey(grid: Grid, step: number, half: boolean, water: number, starts: { x: number; y: number }[]): Land {
  let shore: Line[] = []
  if (water > 0) {
    // The edge counts as land, so a lake that runs off the sheet still closes.
    const z = grid.z.slice()
    const { cols, rows } = grid
    const wall = water * 1.2
    for (let i = 0; i < cols; i++) {
      z[i] = Math.max(z[i], wall)
      z[(rows - 1) * cols + i] = Math.max(z[(rows - 1) * cols + i], wall)
    }
    for (let j = 0; j < rows; j++) {
      z[j * cols] = Math.max(z[j * cols], wall)
      z[j * cols + cols - 1] = Math.max(z[j * cols + cols - 1], wall)
    }
    shore = levelLines({ ...grid, z }, water).filter((l) => l.pts.length > 40)
  }
  return { grid, lines: contours(grid, step, half), shore, streams: starts.length ? streams(grid, water, starts) : [], water }
}

/** Streams rise in the gullies around each mountain, out where its flanks ease. */
export function springs(sources: Source[], size: Size): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []
  for (const s of sources) {
    if ((s.shape && s.shape !== 'peak') || s.h <= 0) continue
    const c = toCanvas(s, size)
    for (let a = 0; a < 7; a++) {
      const t = (a / 7) * Math.PI * 2 + s.x * 9
      const x = c.x + Math.cos(t) * c.sx * 1.35
      const y = c.y + Math.sin(t) * c.sy * 1.35
      if (x > 0.03 && x < 0.97 && y > 0.03 && y < 0.97) out.push({ x, y })
    }
  }
  return out
}

function trace(ctx: CanvasRenderingContext2D, pts: Float32Array, sx: number, sy: number) {
  // Curves through the midpoints: hairlines stay smooth at every size.
  const n = pts.length
  ctx.moveTo(pts[0] * sx, pts[1] * sy)
  for (let i = 2; i < n - 2; i += 2) {
    ctx.quadraticCurveTo(pts[i] * sx, pts[i + 1] * sy, ((pts[i] + pts[i + 2]) / 2) * sx, ((pts[i + 1] + pts[i + 3]) / 2) * sy)
  }
  ctx.lineTo(pts[n - 2] * sx, pts[n - 1] * sy)
}

type Label = { x: number; y: number; a: number; w: number; text: string }

/** Labels sit where an index line runs straightest, turned along it, spread over the sheet. */
function placeLabels(ctx: CanvasRenderingContext2D, land: Land, sx: number, sy: number, CW: number, CH: number, unit: (z: number) => string, keep: { x: number; y: number; w: number; h: number }[]): Label[] {
  const placed: Label[] = []
  const lines = land.lines.lines.filter((l) => l.index && l.z > land.water && l.pts.length > 60).sort((a, b) => b.pts.length - a.pts.length)
  for (const l of lines) {
    const text = unit(l.z)
    const w = ctx.measureText(text).width + 9
    const n = l.pts.length / 2
    const span = Math.ceil(w / CELL / 2) + 1
    let mine = 0
    const tries: { i: number; bend: number }[] = []
    for (let i = span; i < n - span; i += 5) {
      const ax = l.pts[(i - span) * 2] * sx
      const ay = l.pts[(i - span) * 2 + 1] * sy
      const bx = l.pts[(i + span) * 2] * sx
      const by = l.pts[(i + span) * 2 + 1] * sy
      const mx = l.pts[i * 2] * sx
      const my = l.pts[i * 2 + 1] * sy
      const len = Math.hypot(bx - ax, by - ay) || 1
      if (len < w * 0.75) continue
      tries.push({ i, bend: Math.abs((bx - ax) * (ay - my) - (ax - mx) * (by - ay)) / len })
    }
    tries.sort((a, b) => a.bend - b.bend)
    for (const { i, bend } of tries) {
      if (bend > 5 || mine >= 2 || placed.length >= 22) break
      const x = l.pts[i * 2] * sx
      const y = l.pts[i * 2 + 1] * sy
      if (x < 44 || y < 34 || x > CW - 44 || y > CH - 34) continue
      if (keep.some((k) => x > k.x - w / 2 - 4 && x < k.x + k.w + w / 2 + 4 && y > k.y - 12 && y < k.y + k.h + 12)) continue
      if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < (q.text === text ? 220 : 74))) continue
      let a = Math.atan2((l.pts[(i + span) * 2 + 1] - l.pts[(i - span) * 2 + 1]) * sy, (l.pts[(i + span) * 2] - l.pts[(i - span) * 2]) * sx)
      if (a > Math.PI / 2) a -= Math.PI
      if (a < -Math.PI / 2) a += Math.PI
      placed.push({ x, y, a, w, text })
      mine++
    }
  }
  return placed
}

export type PaintOpts = {
  size: Size
  dpr: number
  unit?: (z: number) => string
  /** Rectangles (fractions of the ground) kept clear of lines. */
  gaps?: Rect[]
  /** Rectangles labels stay out of (cards lie there); lines run on beneath. */
  avoid?: Rect[]
  /** Slope light and tint. */
  relief: boolean
  /** Skips labels while the land is moving. */
  moving?: boolean
}

export function paint(ctx: CanvasRenderingContext2D, land: Land, p: Palette, { size, dpr, unit, gaps = [], avoid = [], relief, moving }: PaintOpts) {
  const { W, H } = size
  const CW = W + 2 * DRIFT_MARGIN
  const CH = H + 2 * DRIFT_MARGIN
  const { grid, lines } = land
  const { cols, rows, z } = grid
  const L = p.land
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = p.ground
  ctx.fillRect(0, 0, CW, CH)

  if (relief && L.ramp.some((c) => c !== p.ground)) {
    const lut: number[][] = []
    for (let i = 0; i <= 80; i++) lut.push(rampAt(p, i / 80))
    const [lr, lg, lb] = hex(L.lightColor)
    const img = new ImageData(cols, rows)
    const out = img.data
    const top = lines.step * TINT_LINES
    const slope = 0.55 / lines.step
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i
        const c = lut[Math.max(0, Math.min(80, Math.floor((z[k] / top) * 80)))]
        const gx = z[i < cols - 1 ? k + 1 : k] - z[i > 0 ? k - 1 : k]
        const gy = z[j < rows - 1 ? k + cols : k] - z[j > 0 ? k - cols : k]
        // Light from the upper left.
        let s = (gx + gy) * slope
        s /= 1 + Math.abs(s)
        const o = k * 4
        if (s > 0) {
          const m = s * L.light
          out[o] = c[0] + (lr - c[0]) * m
          out[o + 1] = c[1] + (lg - c[1]) * m
          out[o + 2] = c[2] + (lb - c[2]) * m
        } else {
          const m = 1 + s * L.shade
          out[o] = c[0] * m
          out[o + 1] = c[1] * m
          out[o + 2] = c[2] * m
        }
        out[o + 3] = 255
      }
    }
    const off = document.createElement('canvas')
    off.width = cols
    off.height = rows
    off.getContext('2d')?.putImageData(img, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(off, 0, 0, CW, CH)
  }

  const sx = CW / (cols - 1)
  const sy = CH / (rows - 1)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  if (land.shore.length) {
    ctx.beginPath()
    for (const l of land.shore) trace(ctx, l.pts, sx, sy)
    ctx.fillStyle = L.water
    ctx.fill('evenodd')
  }

  const px = (c: Rect) => ({ x: c.x0 * W + DRIFT_MARGIN - 5, y: c.y0 * H + DRIFT_MARGIN - 1, w: (c.x1 - c.x0) * W + 10, h: (c.y1 - c.y0) * H + 2 })
  const holes = gaps.map(px)
  ctx.font = '400 12px "IBM Plex Mono", monospace'
  const labels = unit && !moving ? placeLabels(ctx, land, sx, sy, CW, CH, unit, [...holes, ...avoid.map(px)]) : []

  ctx.save()
  if (holes.length || labels.length) {
    // Lines break for every label, as on a printed sheet.
    // One clip each: overlapping rectangles in a single even-odd path would fill back in.
    for (const c of holes) {
      ctx.beginPath()
      ctx.rect(0, 0, CW, CH)
      ctx.rect(c.x, c.y, c.w, c.h)
      ctx.clip('evenodd')
    }
    for (const l of labels) {
      const c = Math.cos(l.a)
      const s = Math.sin(l.a)
      const hw = l.w / 2
      const hh = 7
      ctx.beginPath()
      ctx.rect(0, 0, CW, CH)
      ctx.moveTo(l.x - hw * c + hh * s, l.y - hw * s - hh * c)
      ctx.lineTo(l.x + hw * c + hh * s, l.y + hw * s - hh * c)
      ctx.lineTo(l.x + hw * c - hh * s, l.y + hw * s + hh * c)
      ctx.lineTo(l.x - hw * c - hh * s, l.y - hw * s + hh * c)
      ctx.closePath()
      ctx.clip('evenodd')
    }
  }

  // Streams, under the lines.
  ctx.strokeStyle = L.waterLine
  for (const s of land.streams) {
    ctx.beginPath()
    trace(ctx, s.pts, sx, sy)
    ctx.lineWidth = Math.min(2.2, 0.7 + s.size * 0.22)
    ctx.stroke()
  }

  // Contours, one style per height: low ground quiet, high ground stronger.
  const byLevel = new Map<string, Line[]>()
  for (const l of lines.lines) {
    const key = `${l.half ? 'h' : l.index ? 'i' : 'm'}${l.n}`
    const list = byLevel.get(key)
    if (list) list.push(l)
    else byLevel.set(key, [l])
  }
  for (const list of byLevel.values()) {
    const l0 = list[0]
    const wet = l0.z < land.water
    if (wet && l0.half) continue
    const t = Math.max(0, Math.min(1, l0.n / TINT_LINES))
    ctx.beginPath()
    for (const l of list) trace(ctx, l.pts, sx, sy)
    ctx.strokeStyle = wet ? L.waterLine : rgb(mix(...(l0.index ? L.index : L.line), t))
    ctx.globalAlpha = wet ? 0.38 : l0.half ? 0.75 : 1
    ctx.lineWidth = l0.index && !wet ? 1.15 : 0.7
    ctx.setLineDash(l0.half ? [5, 4] : [])
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.globalAlpha = 1

  // Hachures: short ticks down into a closed basin.
  ctx.beginPath()
  for (const l of lines.lines) {
    if (!l.basin || l.half || l.z <= land.water || l.pts.length < 44) continue
    let run = 0
    for (let i = 2; i < l.pts.length; i += 2) {
      const x0 = l.pts[i - 2] * sx
      const y0 = l.pts[i - 1] * sy
      const x = l.pts[i] * sx
      const y = l.pts[i + 1] * sy
      const d = Math.hypot(x - x0, y - y0)
      run += d
      if (run < 10 || d < 0.01) continue
      run = 0
      ctx.moveTo(x, y)
      ctx.lineTo(x - ((y - y0) / d) * 4, y + ((x - x0) / d) * 4)
    }
  }
  ctx.strokeStyle = rgb(mix(...L.line, 0.5))
  ctx.lineWidth = 0.8
  ctx.stroke()

  if (land.shore.length) {
    ctx.beginPath()
    for (const l of land.shore) trace(ctx, l.pts, sx, sy)
    ctx.strokeStyle = L.waterLine
    ctx.lineWidth = 1.3
    ctx.stroke()
  }
  ctx.restore()

  ctx.fillStyle = L.label
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const l of labels) {
    ctx.save()
    ctx.translate(l.x, l.y)
    ctx.rotate(l.a)
    ctx.fillText(l.text, 0, 0.5)
    ctx.restore()
  }
}

/** Whether a closed line runs around a place (grid units). */
function around(pts: Float32Array, x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    if (pts[i + 1] > y !== pts[j + 1] > y && x < ((pts[j] - pts[i]) * (y - pts[i + 1])) / (pts[j + 1] - pts[i + 1]) + pts[i]) inside = !inside
  }
  return inside
}

/** Lights one contour level: every line of it, or only those around one place (canvas fractions). */
export function paintLit(ctx: CanvasRenderingContext2D, land: Land, p: Palette, level: number | null, size: Size, dpr: number, only?: [number, number]) {
  const CW = size.W + 2 * DRIFT_MARGIN
  const CH = size.H + 2 * DRIFT_MARGIN
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, CW, CH)
  if (level === null) return
  ctx.beginPath()
  const { cols, rows } = land.grid
  const at = land.lines.lines.filter((l) => !l.half && l.n === level)
  const mine = only ? at.filter((l) => l.closed && around(l.pts, only[0] * (cols - 1), only[1] * (rows - 1))) : at
  for (const l of mine) trace(ctx, l.pts, CW / (cols - 1), CH / (rows - 1))
  ctx.strokeStyle = p.accent
  ctx.lineWidth = 1.8
  ctx.stroke()
}
