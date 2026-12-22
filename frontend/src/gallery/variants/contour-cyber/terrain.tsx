// Contour-cyber: the land as contour lines on a Canvas 2D, white on black (Contour's line work, one ink). The
// ground is built once per size; the field and isolines once per size, summit heights and interval. Nothing
// animates: a redraw only happens when a height, the interval or the size changes. Hover reports the height under
// the pointer, which the page shows as a glowing readout (the only accent on the map).

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { buildGround, buildParts, combine, sampleField, type Field, type Lake, type Summit } from './field'
import { isIndex, isolines, levelRange, type LevelLines } from './isolines'

export type Reading = { px: number; py: number; gb: number; owner: number }

type Props = {
  summits: Summit[]
  lake: Lake
  interval: number
  label: string
  onReading: (r: Reading | null) => void
}

const WATER_LEVELS = [-0.02, -0.05, -0.09, -0.14]
const TOP_GB = 1.3
const LINE: [number, number, number] = [238, 240, 242]
const WATER: [number, number, number] = [170, 174, 180]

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

function TerrainImpl({ summits, lake, interval, label, onReading }: Props) {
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

  const cell = size && size.w * size.h > 500_000 ? 5 : 4
  const layoutKey = summits.map((s) => `${s.x},${s.y},${s.r.toFixed(3)},${s.seed}`).join('|')
  const heightsKey = summits.map((s) => s.h.toFixed(4)).join(',')

  const parts = useMemo(
    () => (size ? buildParts(size.w, size.h, cell, summits.map((s) => ({ ...s, h: 1 })), lake) : null),
    // layoutKey stands for the summits' places (a new array on every render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, cell, layoutKey, lake],
  )

  const lines = useMemo(() => {
    if (!size || !parts) return null
    const f = combine(parts, groundFor(size.w, size.h, cell), heightsKey.split(',').map(Number))
    const { start, count } = levelRange(interval * 0.999, f.max, interval)
    const land = isolines(f, start, interval, count)
    const water: LevelLines[] = WATER_LEVELS.map((L) => isolines(f, L, 1, 1)[0])
    const shore = isolines(f, 0, 1, 1)[0]
    return { land, water, shore, field: f }
  }, [size, cell, parts, heightsKey, interval])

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
    const stroke = (l: LevelLines, alpha: number, width: number, rgb: [number, number, number]) => {
      if (l.segs.length === 0) return
      ctx.lineWidth = width
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`
      ctx.beginPath()
      for (let i = 0; i < l.segs.length; i += 4) {
        ctx.moveTo(l.segs[i], l.segs[i + 1])
        ctx.lineTo(l.segs[i + 2], l.segs[i + 3])
      }
      ctx.stroke()
    }
    lines.water.forEach((l, i) => stroke(l, 0.3 - i * 0.06, 0.7, WATER))
    stroke(lines.shore, 0.45, 1, WATER)
    for (const l of lines.land) {
      const t = Math.min(1, l.level / TOP_GB)
      const index = isIndex(l.level, interval)
      stroke(l, Math.min(1, 0.2 + 0.5 * t + (index ? 0.18 : 0)), index ? 1.25 : 0.75, LINE)
    }
  }, [lines, size, interval])

  const onMove = (e: ReactPointerEvent) => {
    const f: Field | undefined = lines?.field
    if (!f) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const i = Math.max(0, Math.min(f.cols - 1, Math.round(px / f.cell)))
    const j = Math.max(0, Math.min(f.rows - 1, Math.round(py / f.cell)))
    onReading({ px, py, gb: sampleField(f, px, py), owner: f.owner[j * f.cols + i] })
  }

  return (
    <div ref={wrap} className="cc-terrain" onPointerMove={onMove} onPointerLeave={() => onReading(null)}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  )
}

export const Terrain = memo(TerrainImpl)
