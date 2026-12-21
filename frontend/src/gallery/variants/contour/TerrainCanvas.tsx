// Contour: the map's land, drawn top-down as contour lines on a Canvas 2D. The ground is computed once per size
// and cached; the field and its isolines once per size, summit heights and interval; a redraw only strokes the
// cached segments. Water is lined along the shore and left open in the middle, where Today sits.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { buildGround, buildParts, combine, sampleField, type Field, type Lake, type Summit } from './field'
import { isIndex, isolines, levelRange, type LevelLines } from './isolines'
import { INK, hexRgb, type Look } from './looks'

export type Reading = { px: number; py: number; gb: number; owner: number; w: number; h: number }

type Props = {
  summits: Summit[]
  lake: Lake | null
  /** Contour interval in GB. */
  interval: number
  look: Look
  /** Per summit, its workspace color (Orbital tints each summit's rings); null for one ink. */
  colors: string[] | null
  label: string
  onReading?: (r: Reading | null) => void
  onSize?: (w: number, h: number) => void
}

/** Shore-parallel lines inside the water, densest at the shore. */
const WATER_LEVELS = [-0.02, -0.05, -0.09, -0.14]
/** Elevation at which lines reach full brightness. */
const TOP_GB = 1.3

/** The ground (the slow part) per size, shared by every map on the page; a few sizes at most. */
const GROUND = new Map<string, Float32Array>()
function groundFor(w: number, h: number, cell: number): Float32Array {
  const key = `${w}x${h}@${cell}`
  let g = GROUND.get(key)
  if (!g) {
    if (GROUND.size > 6) GROUND.clear()
    g = buildGround(w, h, cell)
    GROUND.set(key, g)
  }
  return g
}

export function TerrainCanvas({ summits, lake, interval, look, colors, label, onReading, onSize }: Props) {
  const wrap = useRef<HTMLDivElement | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      const w = Math.round(r.width)
      const h = Math.round(r.height)
      if (w > 0 && h > 0) setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (size) onSize?.(size.w, size.h)
  }, [size, onSize])

  const cell = size && size.w * size.h > 500_000 ? 5 : 4
  const layoutKey = summits.map((s) => `${s.x.toFixed(3)},${s.y.toFixed(3)},${s.r.toFixed(3)},${s.seed}`).join('|')
  const heightsKey = summits.map((s) => s.h.toFixed(4)).join(',')

  // Each summit's shape and the lake: once per size and layout (heights only scale them).
  const parts = useMemo(
    () => (size ? buildParts(size.w, size.h, cell, summits.map((s) => ({ ...s, h: 1 })), lake) : null),
    // layoutKey stands for the summits' places (a new array on every render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, cell, layoutKey, lake],
  )

  // The field and its isolines: again only when a height or the interval changes.
  const lines = useMemo(() => {
    if (!size || !parts) return null
    const f = combine(parts, groundFor(size.w, size.h, cell), heightsKey.split(',').map(Number))
    const { start, count } = levelRange(interval * 0.999, f.max, interval)
    const land = isolines(f, start, interval, count)
    const water: LevelLines[] = lake ? WATER_LEVELS.map((L) => isolines(f, L, 1, 1)[0]) : []
    const shore = lake ? isolines(f, 0, 1, 1)[0] : null
    return { land, water, shore, field: f }
  }, [size, cell, parts, heightsKey, lake, interval])

  useEffect(() => {
    const c = canvas.current
    if (!c || !size || !lines) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(size.w * dpr)
    c.height = Math.round(size.h * dpr)
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size.w, size.h)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const ink = INK[look]
    const rgba = (rgb: [number, number, number], a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`
    const tints = colors ? colors.map(hexRgb) : null

    const stroke = (l: LevelLines, alpha: number, width: number, rgb: [number, number, number], dash: number[] = []) => {
      if (l.segs.length === 0) return
      ctx.setLineDash(dash)
      ctx.lineWidth = width
      if (!tints) {
        ctx.strokeStyle = rgba(rgb, alpha)
        ctx.beginPath()
        for (let i = 0; i < l.segs.length; i += 4) {
          ctx.moveTo(l.segs[i], l.segs[i + 1])
          ctx.lineTo(l.segs[i + 2], l.segs[i + 3])
        }
        ctx.stroke()
        return
      }
      // One path per owner: open ground in the frame ink, each summit's slopes in its workspace color.
      const paths = new Map<number, Path2D>()
      for (let s = 0; s < l.owners.length; s++) {
        const o = l.owners[s]
        let p = paths.get(o)
        if (!p) {
          p = new Path2D()
          paths.set(o, p)
        }
        const i = s * 4
        p.moveTo(l.segs[i], l.segs[i + 1])
        p.lineTo(l.segs[i + 2], l.segs[i + 3])
      }
      for (const [o, p] of paths) {
        const tint = o !== 255 && tints[o] ? tints[o] : rgb
        ctx.strokeStyle = rgba(tint, o !== 255 ? Math.min(1, alpha + 0.12) : alpha * 0.8)
        ctx.stroke(p)
      }
    }

    // Water first: fine lines that fade toward the middle, then the shore.
    lines.water.forEach((l, i) => stroke(l, 0.42 - i * 0.08, 0.75, ink.water))
    if (lines.shore) stroke(lines.shore, 0.55, 1, ink.water)
    for (const l of lines.land) {
      const t = Math.min(1, l.level / TOP_GB)
      const index = isIndex(l.level, interval)
      const alpha = ink.alpha[0] + (ink.alpha[1] - ink.alpha[0]) * t + (index ? ink.indexBoost : 0)
      stroke(l, Math.min(1, alpha), index ? ink.indexWidth : ink.width, ink.line)
    }
    ctx.setLineDash([])
  }, [lines, size, look, colors, interval])

  const onMove = (e: ReactPointerEvent) => {
    const f: Field | undefined = lines?.field
    if (!f || !size || !onReading) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const i = Math.max(0, Math.min(f.cols - 1, Math.round(px / f.cell)))
    const j = Math.max(0, Math.min(f.rows - 1, Math.round(py / f.cell)))
    onReading({ px, py, gb: sampleField(f, px, py), owner: f.owner[j * f.cols + i], w: size.w, h: size.h })
  }

  return (
    <div ref={wrap} className="ct-terrain" onPointerMove={onMove} onPointerLeave={() => onReading?.(null)}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  )
}
