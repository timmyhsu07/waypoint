// Topographic: the landscape canvas. Renders at the element's size x devicePixelRatio (capped at 2), again
// after a resize settles and when the palette, a control or a window's state changes. Finished frames are
// cached, so going back to a view is instant. Overlays get the projected pin positions as fractions of the
// frame, so they stay on their towns at any size.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Rect } from './terrain/camera'
import type { Palette, SunSide } from './terrain/palette'
import { ROWS, allBuildings, buildGrid, drawScene, gridKey, type Grid, type GridSpec, type Pins } from './terrain/render'
import { viewKey as keyOf, type View, type WindowState } from './terrain/scene'

type Frame = {
  canvas: HTMLCanvasElement
  pins: Pins
  ms: number
  gridMs: number
}

const grids = new Map<string, Grid>()
const frames = new Map<string, Frame>()

function remember<T>(cache: Map<string, T>, key: string, value: T, max: number) {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > max) cache.delete(cache.keys().next().value as string)
}

function gridFor(spec: GridSpec): Grid {
  const key = gridKey(spec)
  const hit = grids.get(key)
  if (hit) {
    remember(grids, key, hit, 8)
    return hit
  }
  const g = buildGrid(spec)
  remember(grids, key, g, 8)
  return g
}

export type LandscapeProps = {
  view: View
  palette: Palette
  sun: SunSide
  contours: boolean
  states: WindowState[][]
  /** Where the towns should land, from the element's size (CSS px). */
  safe: (W: number, H: number) => Rect
  /** Screen row (fraction of the height) where the land fades into the sky. */
  farFrac: (W: number, H: number) => number
  className?: string
  children?: (pins: Pins | null) => ReactNode
}

export default function Landscape(props: LandscapeProps) {
  const { view, palette, sun, contours, states, safe, farFrac, className, children } = props
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<{ W: number; H: number } | null>(null)
  const [pins, setPins] = useState<Pins | null>(null)
  const [ms, setMs] = useState<string | null>(null)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      const W = Math.round(el.clientWidth || r.width)
      const H = Math.round(el.clientHeight || r.height)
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

  const statesKey = states.map((w) => w.map((x) => `${x.live ? 1 : 0}:${x.memGb}`).join(',')).join('|')
  const viewKey = keyOf(view)

  useEffect(() => {
    if (!size) return
    const cv = canvas.current
    if (!cv) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const { W, H } = size
    const spec: GridSpec = {
      view,
      W,
      H,
      safe: safe(W, H),
      farFrac: farFrac(W, H),
      ...(view.kind === 'town' ? { cols: 320, rows: 240 } : {}),
      // A page's band is shorter than the frame: fewer rows keep the same density on screen.
      ...(view.kind === 'place' ? { rows: Math.max(110, Math.round((ROWS * H) / 820)) } : {}),
    }
    const key = `${gridKey(spec)}|${dpr}|${palette.id}|${sun}|${contours ? 1 : 0}|${statesKey}`
    let cancelled = false
    const paint = (f: Frame) => {
      if (cv.width !== f.canvas.width || cv.height !== f.canvas.height) {
        cv.width = f.canvas.width
        cv.height = f.canvas.height
      }
      const ctx = cv.getContext('2d')
      if (!ctx) return
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(f.canvas, 0, 0)
      setPins(f.pins)
      setMs(`${f.ms} (grid ${f.gridMs})`)
    }
    const hit = frames.get(key)
    if (hit) {
      paint(hit)
      return
    }
    const id = window.setTimeout(() => {
      if (cancelled) return
      const t0 = performance.now()
      const g = gridFor(spec)
      const tGrid = performance.now() - t0
      const off = document.createElement('canvas')
      off.width = Math.round(W * dpr)
      off.height = Math.round(H * dpr)
      const ctx = off.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const buildings = allBuildings(states)
      const all = drawScene(ctx, g, { palette, sun, contours, buildings, dpr })
      const only = view.kind === 'town' ? view.town : -1
      const p: Pins = {
        ...all,
        buildings: all.buildings.filter((b) => b.town === only),
        view: viewKey,
      }
      const f: Frame = {
        canvas: off,
        pins: p,
        ms: Math.round(performance.now() - t0),
        gridMs: Math.round(tGrid),
      }
      remember(frames, key, f, 8)
      paint(f)
    }, 16)
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
    // statesKey and viewKey stand in for states and view (new arrays every render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, viewKey, palette, sun, contours, statesKey, safe, farFrac])

  return (
    <div ref={wrap} className={`tp-land ${className ?? ''}`} data-render-ms={ms ?? ''}>
      <canvas ref={canvas} className="tp-canvas" aria-hidden="true" />
      {children?.(pins && pins.view === viewKey ? pins : null)}
    </div>
  )
}
