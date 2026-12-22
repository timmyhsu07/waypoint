// Topo drift: the living ground on a canvas. The field is computed once per data, size and spacing (cached) and
// only repainted when the theme changes. When the data changes the land eases to its new shape over 600 ms (a done
// to do settles, a woken window raises its workspace); reduced motion jumps. The drift is a CSS transform on the
// canvases (under 1 px a second, composited), paused when the page is hidden. Pointing at the ground lights the
// contour at that height and names what made it; `lit` does the same from focus elsewhere on the page.

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { blend, dominant, sample, type Grid, type Link, type Source } from './field'
import { CELL, DRIFT_MARGIN, canvasFrac, makeGrid, paint, paintLit, springs, survey, type Land, type Rect, type Size } from './paint'
import type { Palette } from './palette'

export type Lit = { id: string } | null

const cache = new Map<string, Land>()
function remember(key: string, land: Land) {
  cache.delete(key)
  cache.set(key, land)
  while (cache.size > 12) cache.delete(cache.keys().next().value as string)
}

export type LandStyle = { drift: boolean; relief: boolean; half: boolean }

export type TerrainProps = {
  sources: Source[]
  links?: Link[]
  /** sourcesKey(sources): the field is rebuilt only when this changes. */
  sig: string
  palette: Palette
  look: LandStyle
  /** Field units per contour line. */
  step: number
  /** Height of the open ground's ridges, in field units. */
  rough: number
  /** Ground below this is under water; 0 for none. */
  water?: number
  streams?: boolean
  /** Index line labels, from a height in field units; none when absent. */
  unit?: (z: number) => string
  /** Rectangles (fractions of the ground) kept clear of lines: a gap for each label. */
  gaps?: Rect[]
  /** Rectangles labels stay out of (cards lie there). */
  avoid?: Rect[]
  /** The readout when the pointer is away: what the page has selected. */
  rest?: { name: string; detail: string; z: number } | null
  /** A source lit from focus elsewhere on the page. */
  lit?: Lit
  /** Draws the land faint (behind reading pages). */
  faint?: boolean
  /** Hover naming off (the page's own controls name things). */
  quiet?: boolean
}

const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Hover = { level: number; z: number; source: Source | null; x: number; y: number } | null

function TerrainImpl(props: TerrainProps) {
  const { sources, links, sig, palette, step, rough, look, unit, lit, faint, quiet, gaps, avoid, rest, water = 0, streams = false } = props
  const wrap = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const top = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<Size | null>(null)
  const [hover, setHover] = useState<Hover>(null)
  const [hidden, setHidden] = useState(false)
  const built = useRef<Land | null>(null)
  const [ver, setVer] = useState(0)
  const latest = useRef({ sources, links, unit, gaps, avoid })
  useLayoutEffect(() => {
    latest.current = { sources, links, unit, gaps, avoid }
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
  const gapKey = JSON.stringify([gaps ?? [], avoid ?? []])
  const { relief, half } = look

  const show = useCallback(
    (land: Land, moving = false) => {
      const ctx = size && base.current?.getContext('2d')
      if (ctx) paint(ctx, land, palette, { size, dpr, unit: latest.current.unit, gaps: latest.current.gaps, avoid: latest.current.avoid, relief, moving })
    },
    // gapKey stands for the gaps' content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, palette, dpr, gapKey, relief],
  )
  /** What is on the canvas, so the same land in the same style is never painted twice. */
  const painted = useRef<{ land: Land; show: unknown } | null>(null)
  const showRef = useRef(show)
  useLayoutEffect(() => {
    showRef.current = show
  })

  // Rebuild on data, size or spacing; ease the land when only the data changed.
  useEffect(() => {
    if (!size) return
    const key = `${sig}|${size.W}x${size.H}|${step}|${rough}|${water}|${half}|${streams}`
    const spec = { sources: latest.current.sources, links: latest.current.links, rough }
    const from: Grid | null = built.current?.grid ?? null
    const t0 = performance.now()
    let land = cache.get(key)
    if (!land) {
      land = survey(makeGrid(spec, size), step, half, water, streams ? springs(spec.sources, size) : [])
      remember(key, land)
      performance.measure('topo-drift:recompute', { start: t0 })
    }
    const goal = land
    const settle = () => {
      built.current = goal
      const t1 = performance.now()
      showRef.current(goal)
      painted.current = { land: goal, show: showRef.current }
      performance.measure('topo-drift:paint', { start: t1 })
      setVer((n) => n + 1)
    }
    if (!from || from === goal.grid || from.cols !== goal.grid.cols || from.rows !== goal.grid.rows || prefersReduced()) {
      settle()
      return
    }
    let raf = 0
    const begin = performance.now()
    const frame = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - begin) / 600))
      if (k >= 1) return settle()
      const now = survey(blend(from, goal.grid, 1 - (1 - k) ** 3), step, half, water, [])
      now.streams = goal.streams
      built.current = now
      showRef.current(now, true)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [sig, size, step, rough, water, half, streams])

  // Theme, relief or label gaps changed: repaint the same land. Fonts arriving repaint its labels.
  useEffect(() => {
    const land = built.current
    if (land && !(painted.current?.land === land && painted.current.show === show)) {
      show(land)
      painted.current = { land, show }
    }
    let live = true
    void document.fonts?.load('400 12px "IBM Plex Mono"').then((f) => {
      if (live && f.length && built.current) show(built.current)
    })
    return () => {
      live = false
    }
  }, [show])

  // The lit level: hover wins over focus.
  const hoverLevel = hover?.level ?? null
  const litId = lit?.id ?? null
  useEffect(() => {
    const ctx = top.current?.getContext('2d')
    const land = built.current
    if (!ctx || !land || !size) return
    let level = hoverLevel
    let only: [number, number] | undefined
    if (level === null && litId) {
      const s = latest.current.sources.find((x) => x.id === litId)
      if (s && s.h > 0) {
        only = canvasFrac(s.x, s.y, size)
        level = Math.max(1, Math.floor((sample(land.grid, ...only) * 0.72) / step))
      }
    }
    paintLit(ctx, land, palette, level, size, dpr, only)
  }, [hoverLevel, litId, palette, size, dpr, ver, step])

  const raf = useRef(0)
  const onMove = (e: React.PointerEvent) => {
    if (quiet || e.buttons) return
    const cx = e.clientX
    const cy = e.clientY
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      const land = built.current
      const c = base.current
      const w = wrap.current
      if (!land || !c || !w || !size) return
      const r = c.getBoundingClientRect() // follows the drift, the pan and the zoom
      const fx = (cx - r.left) / r.width
      const fy = (cy - r.top) / r.height
      const z = sample(land.grid, fx, fy)
      const vx = (fx * (size.W + 2 * DRIFT_MARGIN) - DRIFT_MARGIN) / size.W
      const vy = (fy * (size.H + 2 * DRIFT_MARGIN) - DRIFT_MARGIN) / size.H
      const wr = w.getBoundingClientRect()
      const k = wr.width / size.W || 1
      setHover(z < step ? null : { level: Math.floor(z / step), z, source: dominant(latest.current.sources, vx, vy), x: (cx - wr.left) / k, y: (cy - wr.top) / k })
    })
  }
  const onLeave = () => {
    cancelAnimationFrame(raf.current)
    setHover(null)
  }

  const CW = size ? size.W + 2 * DRIFT_MARGIN : 0
  const CH = size ? size.H + 2 * DRIFT_MARGIN : 0
  const px = useMemo(() => ({ width: CW, height: CH }), [CW, CH])
  const cls = ['td-terrain', faint ? 'td-faint' : '', look.drift ? 'td-drift' : '', hidden ? 'td-paused' : ''].join(' ')
  const flip = size && hover ? hover.x > size.W - 320 : false
  return (
    <div ref={wrap} className={cls} onPointerMove={onMove} onPointerLeave={onLeave} data-cell={CELL}>
      <div className="td-land" aria-hidden="true">
        <canvas ref={base} width={CW * dpr} height={CH * dpr} style={px} />
        <canvas ref={top} width={CW * dpr} height={CH * dpr} style={px} />
      </div>
      {unit && (
        <div className="td-readout">
          {hover ? (
            <>
              <span>Elev {unit(hover.z)}</span>
              <span>{hover.source ? `${hover.source.name}, ${hover.source.detail}` : hover.z < water ? 'Water' : 'Open ground'}</span>
            </>
          ) : rest ? (
            <>
              <span>Elev {unit(rest.z)}</span>
              <span>
                {rest.name}, {rest.detail}
              </span>
            </>
          ) : null}
        </div>
      )}
      {hover?.source && !unit && (
        <div className={`td-reading${flip ? ' is-left' : ''}`} style={{ left: hover.x, top: hover.y }} role="status">
          <b>{hover.source.name}</b>
          <span>{hover.source.detail}</span>
        </div>
      )}
    </div>
  )
}

/** Re-renders only when the data, theme, options or the lit source change: typing elsewhere never redraws it. */
export default memo(TerrainImpl, (a, b) =>
  a.sig === b.sig &&
  a.palette === b.palette &&
  a.step === b.step &&
  a.rough === b.rough &&
  a.water === b.water &&
  a.look.drift === b.look.drift &&
  a.look.relief === b.look.relief &&
  a.look.half === b.look.half &&
  a.faint === b.faint &&
  a.quiet === b.quiet &&
  (a.lit?.id ?? null) === (b.lit?.id ?? null) &&
  JSON.stringify(a.gaps ?? []) === JSON.stringify(b.gaps ?? []) &&
  JSON.stringify(a.avoid ?? []) === JSON.stringify(b.avoid ?? []) &&
  JSON.stringify(a.rest ?? null) === JSON.stringify(b.rest ?? null),
)
