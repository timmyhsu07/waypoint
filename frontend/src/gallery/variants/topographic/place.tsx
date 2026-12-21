// Topographic: how a page stands in the land. The landscape (from the page's own camera station) fills the
// band at the top; the page's foreground is a silhouette (its data's profile, or a cross-section of the land)
// and everything under it is ground: a plan-view contour map of the same place, solid enough to read on.
// On a phone the band is a static strip and the page scrolls under the top bar.

import { useMemo, type ReactNode } from 'react'
import Landscape from './Landscape'
import { placeFar, placeSafe } from './frames'
import { groundRGB, tintK, useSize } from './ground'
import { planContours, sectionHeights, sectionPath, type Section } from './profiles'
import type { Look } from './spatial'
import { css, landColor, mix, type Palette } from './terrain/palette'
import type { PlaceId } from './terrain/scene'
import { WATER, Z_PEAK } from './terrain/world'

/** World units per CSS px for the ground's plan view (40 px per unit). */
const PLAN_SCALE = 0.025
/** Where each page's ground map starts: its center across, and its far (top) edge. */
const PLAN_AT: Record<PlaceId, [number, number]> = {
  today: [20.4, 3],
  calendar: [17, 24],
  prep: [26, 30],
  inbox: [24.2, 7.5],
  notes: [18, 14],
  models: [30, 36],
}
const topoCache = new Map<string, { minor: string; major: string }>()

function useTopo(place: PlaceId, w: number, h: number) {
  return useMemo(() => {
    if (w <= 0) return null
    const key = `${place}|${w}|${h}`
    const hit = topoCache.get(key)
    if (hit) return hit
    const [cx, top] = PLAN_AT[place]
    const c = planContours(cx - (w * PLAN_SCALE) / 2, top, PLAN_SCALE, w, h, w < 600 ? 10 : 12)
    topoCache.set(key, c)
    if (topoCache.size > 12) topoCache.delete(topoCache.keys().next().value as string)
    return c
  }, [place, w, h])
}

/** The ground's contour lines, drawn from `offset` px down the place's plan. */
function TopoLines({ c, offset }: { c: { minor: string; major: string }; offset: number }) {
  return (
    <g transform={`translate(0 ${-offset})`} className="tp-topo-lines">
      <path d={c.minor} className="tp-topo-minor" />
      <path d={c.major} className="tp-topo-major" />
    </g>
  )
}

/**
 * A hypsometric tint: the land's own elevation colors, mixed into the ground at `k`, as a vertical gradient
 * from `yLow` (elevation e0, 0 to 1) up to `yHigh` (e1). Below `yLow` it returns to the plain ground by
 * `yFade`, so the fill meets the ground without a seam. Text may sit on it (see the contrast checks).
 */
export function Tint({ id, p, yLow, yHigh, e0, e1, k, yFade }: { id: string; p: Palette; yLow: number; yHigh: number; e0: number; e1: number; k: number; yFade?: number }) {
  const ground = groundRGB(p)
  const y1 = Math.max(yFade ?? yLow, yLow)
  const span = Math.max(1, y1 - yHigh)
  const stops: { o: number; c: string }[] = []
  if (y1 > yLow) stops.push({ o: 0, c: css(ground) })
  for (let i = 0; i <= 6; i++) {
    const t = i / 6
    const e = e0 + (e1 - e0) * t
    const y = yLow + (yHigh - yLow) * t
    const c = landColor(p, WATER + 0.02 + e * (Z_PEAK - WATER), 0.15)
    stops.push({ o: Math.max(0, Math.min(1, (y1 - y) / span)), c: css(mix(ground, c, k)) })
  }
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y1} y2={yHigh}>
      {stops.map((s, i) => (
        <stop key={i} offset={s.o} stopColor={s.c} />
      ))}
    </linearGradient>
  )
}

/**
 * A silhouette cut through the real land, from world point a to b: the outline, the elevation tint fading
 * into the ground, the plan's contours inside it, and open water in blue.
 */
export function LandSil({
  id,
  p,
  a,
  b,
  w,
  h,
  topo,
  top = 10,
  maxPx = 26,
  children,
}: {
  id: string
  p: Palette
  a: [number, number]
  b: [number, number]
  w: number
  h: number
  topo: ReactNode
  top?: number
  maxPx?: number
  children?: (s: Section) => ReactNode
}) {
  const n = Math.max(40, Math.round(w / 9))
  const [ax, ay] = a
  const [bx, by] = b
  const s = useMemo(() => sectionPath(sectionHeights([ax, ay], [bx, by], n), w, top, h - 12, h + 2, maxPx), [ax, ay, bx, by, n, w, h, top, maxPx])
  const water = css(mix(groundRGB(p), p.waterShallow, p.id === 'night' ? 0.85 : 0.72))
  return (
    <>
      <defs>
        <Tint id={`${id}-tint`} p={p} yLow={s.yOf(WATER)} yHigh={s.yOf(Z_PEAK)} e0={0} e1={1} k={tintK(p, true)} yFade={h} />
        <clipPath id={`${id}-clip`}>
          <path d={s.fill} />
        </clipPath>
      </defs>
      <path d={s.fill} fill={`url(#${id}-tint)`} />
      <g clipPath={`url(#${id}-clip)`}>{topo}</g>
      {s.water && <path d={s.water} fill={water} />}
      {s.water && <path d={s.water} className="tp-water-line" />}
      <path d={s.line} className="tp-sil-edge" />
      <path d={s.line} className="tp-sil-line" />
      {children?.(s)}
    </>
  )
}

/** Ground height for the plan below the silhouette (enough for the longest page on each width). */
const PLAN_H = (w: number) => (w < 600 ? 3200 : 1500)

export type PlaceProps = {
  id: PlaceId
  /** The page's title block, on a veiled plate over the band. */
  plate: ReactNode
  /** Optional second plate, top right (a page's own tools). */
  tools?: ReactNode
  /** From the page top to the ground line, in px (desktop). */
  band: number
  /** The silhouette's height; it ends where the ground begins. */
  silH: number
  /** The silhouette's SVG content for a width; draw the fill with `ground` and clip the plan with `clip`. */
  sil: (w: number, topo: ReactNode) => ReactNode
  /** HTML laid over the silhouette (labels that wrap), for a width. */
  over?: (w: number) => ReactNode
  compact: boolean
  look: Look
  /** The town the band looks at (Notes). */
  town?: number
  children: ReactNode
}

/** The page frame every screen but the Map and Workspaces uses. */
export function Place({ id, plate, tools, band, silH, sil, over, compact, look, town, children }: PlaceProps) {
  const [ref, size] = useSize<HTMLDivElement>()
  const w = size.w
  const c = useTopo(id, w, PLAN_H(w))
  const topoInSil = c ? <TopoLines c={c} offset={0} /> : null
  return (
    <div className={`tp-screen tp-place${compact ? ' is-compact' : ''}`} data-place={id}>
      <div className="tp-place-scroll" ref={ref}>
        {compact ? (
          <>
            <header className="tp-plate tp-plate-m">{plate}</header>
            <div className="tp-strip">
              <Landscape view={{ kind: 'place', place: id, town }} {...look} safe={placeSafe} farFrac={placeFar} className="tp-strip-land" />
            </div>
          </>
        ) : (
          <div className="tp-band" style={{ height: Math.max(0, band - silH) }}>
            <header className="tp-plate">{plate}</header>
            {tools && <div className="tp-plate tp-plate-tools">{tools}</div>}
          </div>
        )}
        <div className="tp-sil" style={{ height: silH, marginTop: compact ? -Math.round(silH * 0.62) : undefined }}>
          {w > 0 && (
            <svg width={w} height={silH} className="tp-sil-svg">
              {sil(w, topoInSil)}
            </svg>
          )}
          {w > 0 && over?.(w)}
        </div>
        <div className="tp-ground">
          {c && (
            <svg className="tp-topo" width={w} height="100%" aria-hidden="true">
              <TopoLines c={c} offset={silH} />
            </svg>
          )}
          <div className="tp-ground-in">{children}</div>
        </div>
      </div>
    </div>
  )
}

/** A page's title block: the title, then one plain line. */
export function PlateHead({ title, sub, children }: { title: string; sub: ReactNode; children?: ReactNode }) {
  return (
    <>
      <h1 className="tp-plate-title">{title}</h1>
      <p className="tp-plate-sub">{sub}</p>
      {children}
    </>
  )
}
