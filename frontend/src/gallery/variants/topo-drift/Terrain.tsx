// Topo drift: the living ground. A canvas of contour lines built from data sources. The field is rebuilt
// only when the data, the size or the line spacing change (cached), and redrawn when the theme changes.
// When the data changes the heights ease to their new values over 600 ms (a done to do settles, a woken
// window raises its workspace); reduced motion jumps. The drift is a CSS transform on the canvases (under
// 1 px per second, composited, so idle CPU stays near zero), paused when the page is hidden.
// Hover lights the contour at the pointer's elevation and names what made it; `lit` does the same from focus.

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { buildGrid, contours, dominant, levelOf, sample, type Contours, type Grid, type Source } from './field'
import type { Palette } from './palette'
import { mix } from './palette'

export const DRIFT_MARGIN = 14
const CELL = 7

export type Lit = { id: string } | null
export type Calm = { x0: number; x1: number; y0: number; y1: number }

type Built = { grid: Grid; lines: Contours }
const cache = new Map<string, Built>()
function remember(key: string, b: Built) {
  cache.delete(key)
  cache.set(key, b)
  while (cache.size > 12) cache.delete(cache.keys().next().value as string)
}

export type TerrainProps = {
  sources: Source[]
  /** sourcesKey(sources): the field is rebuilt only when this changes. */
  sig: string
  palette: Palette
  /** Field units per contour line. */
  step: number
  /** The ground's own relief, in field units. */
  rough: number
  drift: boolean
  /** Index line labels, from a level's height in field units; none when absent. */
  unit?: (z: number) => string
  /** Flat calm water (free time): filled, and no lines drawn inside. */
  calm?: Calm[]
  /** Rectangles (fractions of the ground) kept clear of lines: a gap cut for each label. */
  gaps?: Calm[]
  /** The readout when the pointer is away: what the page has selected. */
  rest?: { name: string; detail: string; z: number } | null
  /** A source lit from focus elsewhere on the page. */
  lit?: Lit
  /** Draws the land faint (behind reading pages). */
  faint?: boolean
  /** Hover naming off (the page's own controls name things). */
  quiet?: boolean
  className?: string
}

function prefersReduced(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Sources in canvas fractions (the canvas is larger than the visible ground by the drift margin). */
function toCanvas(sources: Source[], W: number, H: number): Source[] {
  const CW = W + 2 * DRIFT_MARGIN
  const CH = H + 2 * DRIFT_MARGIN
  return sources.map((s) => ({
    ...s,
    x: (s.x * W + DRIFT_MARGIN) / CW,
    y: (s.y * H + DRIFT_MARGIN) / CH,
    sx: (s.sx * W) / CW,
    sy: (s.sy * H) / CH,
  }))
}

function build(sources: Source[], W: number, H: number, step: number, rough: number): Built {
  const cols = Math.ceil((W + 2 * DRIFT_MARGIN) / CELL) + 1
  const rows = Math.ceil((H + 2 * DRIFT_MARGIN) / CELL) + 1
  const grid = buildGrid(toCanvas(sources, W, H), cols, rows, rough)
  return { grid, lines: contours(grid, step) }
}

function draw(
  ctx: CanvasRenderingContext2D,
  b: Built,
  p: Palette,
  W: number,
  H: number,
  dpr: number,
  unit: ((z: number) => string) | undefined,
  calm: Calm[] | undefined,
  gaps: Calm[] | undefined,
) {
  const CW = W + 2 * DRIFT_MARGIN
  const CH = H + 2 * DRIFT_MARGIN
  const { grid, lines } = b
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = p.ground
  ctx.fillRect(0, 0, CW, CH)

  // Elevation shading: the ground steps toward the raised color, one small step per 4 lines.
  const img = new ImageData(grid.cols, grid.rows)
  for (let k = 0; k < grid.z.length; k++) {
    const band = Math.floor(grid.z[k] / (lines.step * 4))
    const [r, g, bl] = mix(p.ground, p.raised, Math.min(1, band * 0.22))
    img.data[k * 4] = r
    img.data[k * 4 + 1] = g
    img.data[k * 4 + 2] = bl
    img.data[k * 4 + 3] = 255
  }
  const off = document.createElement('canvas')
  off.width = grid.cols
  off.height = grid.rows
  off.getContext('2d')?.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(off, 0, 0, CW, CH)

  const sx = CW / (grid.cols - 1)
  const sy = CH / (grid.rows - 1)
  const calmPx = (calm ?? []).map((c) => ({
    x: c.x0 * W + DRIFT_MARGIN,
    y: c.y0 * H + DRIFT_MARGIN,
    w: (c.x1 - c.x0) * W,
    h: (c.y1 - c.y0) * H,
  }))
  const holes = [
    ...calmPx,
    ...(gaps ?? []).map((c) => ({ x: c.x0 * W + DRIFT_MARGIN - 6, y: c.y0 * H + DRIFT_MARGIN - 4, w: (c.x1 - c.x0) * W + 12, h: (c.y1 - c.y0) * H + 8 })),
  ]
  ctx.save()
  if (holes.length) {
    // Lines stay out of calm water and out of the gaps cut for labels (the drift is under 14 px, so the
    // gaps are padded and the canvas keeps them in place relative to the land).
    ctx.beginPath()
    ctx.rect(0, 0, CW, CH)
    for (const c of holes) ctx.rect(c.x + c.w, c.y, -c.w, c.h)
    ctx.clip('evenodd')
  }
  for (const lv of lines.levels) {
    ctx.beginPath()
    const s = lv.segs
    for (let i = 0; i < s.length; i += 4) {
      ctx.moveTo(s[i] * sx, s[i + 1] * sy)
      ctx.lineTo(s[i + 2] * sx, s[i + 3] * sy)
    }
    ctx.strokeStyle = lv.index ? p.index : p.line
    ctx.lineWidth = lv.index ? 1.25 : 0.9
    ctx.stroke()
  }
  ctx.restore()

  for (const c of calmPx) {
    // Still water: a soft wash, deepest at the middle, and one waterline.
    const g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.5, p.water)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.globalAlpha = 0.09
    ctx.fillRect(c.x, c.y, c.w, c.h)
    ctx.fillStyle = p.water
    ctx.globalAlpha = 0.5
    ctx.fillRect(c.x, c.y + c.h / 2 - 0.5, c.w, 1)
    ctx.globalAlpha = 1
  }

  if (!unit) return
  // Index labels set into a gap in their line, two per level at most, kept away from the edges.
  ctx.font = '400 11px "IBM Plex Mono", monospace'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const placed: { x: number; y: number; level: number }[] = []
  for (const lv of lines.levels) {
    if (!lv.index) continue
    const s = lv.segs
    const n = s.length / 4
    if (n < 12) continue
    const text = unit(lv.level * lines.step)
    for (const at of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const i = Math.floor(n * at) * 4
      const x = ((s[i] + s[i + 2]) / 2) * sx
      const y = ((s[i + 1] + s[i + 3]) / 2) * sy
      if (x < 60 || y < 40 || x > CW - 60 || y > CH - 40) continue
      if (placed.some((q) => Math.abs(q.x - x) < 70 && Math.abs(q.y - y) < 22)) continue
      const same = placed.filter((q) => q.level === lv.level)
      if (same.length >= 3 || same.some((q) => Math.hypot(q.x - x, q.y - y) < 260)) continue
      placed.push({ x, y, level: lv.level })
      const w = ctx.measureText(text).width + 8
      ctx.fillStyle = p.ground
      ctx.fillRect(x - w / 2, y - 7, w, 14)
      ctx.fillStyle = p.text3
      ctx.fillText(text, x, y + 0.5)
    }
  }
}

function drawLit(ctx: CanvasRenderingContext2D, b: Built, p: Palette, level: number | null, W: number, H: number, dpr: number) {
  const CW = W + 2 * DRIFT_MARGIN
  const CH = H + 2 * DRIFT_MARGIN
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, CW, CH)
  const lv = level === null ? undefined : b.lines.levels.find((l) => l.level === level)
  if (!lv) return
  const sx = CW / (b.grid.cols - 1)
  const sy = CH / (b.grid.rows - 1)
  ctx.beginPath()
  const s = lv.segs
  for (let i = 0; i < s.length; i += 4) {
    ctx.moveTo(s[i] * sx, s[i + 1] * sy)
    ctx.lineTo(s[i + 2] * sx, s[i + 3] * sy)
  }
  ctx.strokeStyle = p.accent
  ctx.lineWidth = 1.6
  ctx.stroke()
}

type Hover = { level: number; z: number; source: Source | null; x: number; y: number } | null

function TerrainImpl(props: TerrainProps) {
  const { sources, sig, palette, step, rough, drift, unit, calm, lit, faint, quiet, className, gaps, rest } = props
  const wrap = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const top = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<{ W: number; H: number } | null>(null)
  const [hover, setHover] = useState<Hover>(null)
  const [hidden, setHidden] = useState(false)
  const built = useRef<Built | null>(null)
  const shown = useRef<Source[]>([])
  const [ver, setVer] = useState(0)
  const sourcesRef = useRef(sources)
  const unitRef = useRef(unit)
  const calmRef = useRef(calm)
  const gapsRef = useRef(gaps)
  useLayoutEffect(() => {
    sourcesRef.current = sources
    unitRef.current = unit
    calmRef.current = calm
    gapsRef.current = gaps
  })

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => {
      const W = Math.round(el.clientWidth)
      const H = Math.round(el.clientHeight)
      if (W > 0 && H > 0) setSize((s) => (s && s.W === W && s.H === H ? s : { W, H }))
    }
    measure()
    let t = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t)
      t = window.setTimeout(measure, 140)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    const on = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1)
  const calmKey = JSON.stringify([calm ?? [], gaps ?? []])

  const paint = useCallback(
    (b: Built) => {
      if (!size) return
      const ctx = base.current?.getContext('2d')
      if (ctx) draw(ctx, b, palette, size.W, size.H, dpr, unitRef.current, calmRef.current, gapsRef.current)
    },
    // calmKey stands for calm's content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, palette, dpr, calmKey],
  )

  // Rebuild on data, size or spacing; ease the heights when only the data changed.
  useEffect(() => {
    if (!size) return
    const target = sourcesRef.current
    const key = `${sig}|${size.W}x${size.H}|${step}|${rough}`
    const from = shown.current
    const done = () => {
      shown.current = target
      const hit = cache.get(key)
      const b = hit ?? build(target, size.W, size.H, step, rough)
      if (!hit) remember(key, b)
      built.current = b
      paint(b)
      setVer((n) => n + 1)
    }
    const sameSize = built.current && built.current.grid.cols === Math.ceil((size.W + 2 * DRIFT_MARGIN) / CELL) + 1
    if (!from.length || !sameSize || prefersReduced() || cache.has(key)) {
      done()
      return
    }
    // Sources that left ease to zero; new ones grow from zero.
    const byId = new Map(from.map((s) => [s.id, s]))
    const ids = new Set(target.map((s) => s.id))
    const pairs = [
      ...target.map((s) => ({ s, h0: byId.get(s.id)?.h ?? 0, h1: s.h })),
      ...from.filter((s) => !ids.has(s.id)).map((s) => ({ s, h0: s.h, h1: 0 })),
    ]
    if (pairs.every((p) => p.h0 === p.h1)) {
      done()
      return
    }
    let raf = 0
    const t0 = performance.now()
    const frame = (t: number) => {
      const k = Math.min(1, (t - t0) / 600)
      const e = 1 - (1 - k) ** 3
      if (k >= 1) return done()
      const now = pairs.map((p) => ({ ...p.s, h: p.h0 + (p.h1 - p.h0) * e }))
      const b = build(now, size.W, size.H, step, rough)
      built.current = b
      paint(b)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      shown.current = target
    }
  }, [sig, size, step, rough, paint])

  // Theme or calm change: repaint the cached field.
  useEffect(() => {
    if (built.current) paint(built.current)
  }, [paint])

  // The lit level: hover wins over focus.
  const hoverLevel = hover?.level ?? null
  const litId = lit?.id ?? null
  useEffect(() => {
    const ctx = top.current?.getContext('2d')
    const b = built.current
    if (!ctx || !b || !size) return
    let level = hoverLevel
    if (level === null && litId) {
      const s = sourcesRef.current.find((x) => x.id === litId)
      if (s && s.h > 0) level = levelOf(sample(b.grid, ...canvasFrac(s.x, s.y, size)) * 0.82, step)
    }
    drawLit(ctx, b, palette, level, size.W, size.H, dpr)
  }, [hoverLevel, litId, palette, size, dpr, ver, step])

  const raf = useRef(0)
  const onMove = (e: React.PointerEvent) => {
    if (quiet) return
    const cx = e.clientX
    const cy = e.clientY
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      const b = built.current
      const c = base.current
      const w = wrap.current
      if (!b || !c || !w || !size) return
      const r = c.getBoundingClientRect() // follows the drift
      const fx = (cx - r.left) / r.width
      const fy = (cy - r.top) / r.height
      const z = sample(b.grid, fx, fy)
      const level = z >= step ? levelOf(z, step) : null
      const vx = (fx * (size.W + 2 * DRIFT_MARGIN) - DRIFT_MARGIN) / size.W
      const vy = (fy * (size.H + 2 * DRIFT_MARGIN) - DRIFT_MARGIN) / size.H
      const src = dominant(sourcesRef.current, vx, vy, step)
      const wr = w.getBoundingClientRect()
      setHover(level === null ? null : { level, z, source: src, x: cx - wr.left, y: cy - wr.top })
    })
  }
  const onLeave = () => {
    cancelAnimationFrame(raf.current)
    setHover(null)
  }

  const CW = size ? size.W + 2 * DRIFT_MARGIN : 0
  const CH = size ? size.H + 2 * DRIFT_MARGIN : 0
  const cls = ['td-terrain', faint ? 'td-faint' : '', drift ? 'td-drift' : '', hidden ? 'td-paused' : '', className ?? ''].join(' ')
  return (
    <div ref={wrap} className={cls} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="td-land" aria-hidden="true">
        <canvas ref={base} width={CW * dpr} height={CH * dpr} style={{ width: CW, height: CH }} />
        <canvas ref={top} width={CW * dpr} height={CH * dpr} style={{ width: CW, height: CH }} />
      </div>
      <div className="td-readout" aria-live="polite">
        {hover ? (
          <>
            <span>Elev {unit ? unit(hover.z) : `line ${hover.level}`}</span>
            <span>{hover.source ? `${hover.source.name}, ${hover.source.detail}` : 'Open ground'}</span>
          </>
        ) : rest ? (
          <>
            <span>Elev {unit ? unit(rest.z) : `line ${levelOf(rest.z, step)}`}</span>
            <span>
              {rest.name}, {rest.detail}
            </span>
          </>
        ) : null}
      </div>
      {hover && hover.source && (
        <div className="td-reading" style={{ left: hover.x, top: hover.y }} role="status">
          <b>{hover.source.name}</b>
          <span>{hover.source.detail}</span>
        </div>
      )}
    </div>
  )
}

function canvasFrac(x: number, y: number, size: { W: number; H: number } | null): [number, number] {
  if (!size) return [x, y]
  return [(x * size.W + DRIFT_MARGIN) / (size.W + 2 * DRIFT_MARGIN), (y * size.H + DRIFT_MARGIN) / (size.H + 2 * DRIFT_MARGIN)]
}

/** Re-renders only when the data, theme, options or the lit source change: typing elsewhere never redraws it. */
export default memo(TerrainImpl, (a, b) =>
  a.sig === b.sig &&
  a.palette === b.palette &&
  a.step === b.step &&
  a.rough === b.rough &&
  a.drift === b.drift &&
  a.faint === b.faint &&
  a.quiet === b.quiet &&
  (a.lit?.id ?? null) === (b.lit?.id ?? null) &&
  JSON.stringify(a.calm ?? []) === JSON.stringify(b.calm ?? []) &&
  JSON.stringify(a.gaps ?? []) === JSON.stringify(b.gaps ?? []) &&
  JSON.stringify(a.rest ?? null) === JSON.stringify(b.rest ?? null),
)

