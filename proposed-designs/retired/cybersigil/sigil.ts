// Cybersigil: the frames as geometry. Every frame is a cut-corner hairline box with thorns drawn as thin filled
// spikes that taper to a point: spiked corners, one mirrored sigil centered on the top edge, a small one under
// the bottom edge. Pure functions of the box size, cached per size and density, so a resize redraws once and
// typing never does.

export type Density = 'sparse' | 'dense'
type P = [number, number]

/** How far thorns may reach outside the box; the frame's SVG overflows by this much on each side. */
export const MARGIN = 36
const CUT = 12

const r2 = (n: number) => Math.round(n * 10) / 10
const pt = (p: P) => `${r2(p[0])} ${r2(p[1])}`

/** A straight spike from a base point: base width `wid`, pointing at `deg` (0 is right, -90 is up). */
function spike(b: P, deg: number, len: number, wid: number): string {
  const a = (deg * Math.PI) / 180
  const dx = Math.cos(a)
  const dy = Math.sin(a)
  const tip: P = [b[0] + dx * len, b[1] + dy * len]
  const b1: P = [b[0] - dy * (wid / 2), b[1] + dx * (wid / 2)]
  const b2: P = [b[0] + dy * (wid / 2), b[1] - dx * (wid / 2)]
  return `M${pt(b1)}L${pt(tip)}L${pt(b2)}Z`
}

/** A spike that curves sideways by `bend` px (positive bends clockwise of its direction). */
function hook(b: P, deg: number, len: number, wid: number, bend: number): string {
  const a = (deg * Math.PI) / 180
  const dx = Math.cos(a)
  const dy = Math.sin(a)
  const tip: P = [b[0] + dx * len, b[1] + dy * len]
  const b1: P = [b[0] - dy * (wid / 2), b[1] + dx * (wid / 2)]
  const b2: P = [b[0] + dy * (wid / 2), b[1] - dx * (wid / 2)]
  const c: P = [b[0] + dx * len * 0.55 - dy * bend, b[1] + dy * len * 0.55 + dx * bend]
  return `M${pt(b1)}Q${pt(c)} ${pt(tip)}Q${pt(c)} ${pt(b2)}Z`
}

/** The thorns of one corner, built for the top-left and mirrored by (sx, sy). */
function corner(ox: number, oy: number, sx: number, sy: number, density: Density): string {
  const m = (p: P): P => [ox + sx * p[0], oy + sy * p[1]]
  // Mirror an angle drawn for the top-left corner.
  const ang = (deg: number) => {
    const a = (deg * Math.PI) / 180
    return (Math.atan2(Math.sin(a) * sy, Math.cos(a) * sx) * 180) / Math.PI
  }
  const out: string[] = []
  // The edges run on past the cut and taper to points.
  out.push(spike(m([CUT, 0]), ang(180), CUT + 12, 1.6))
  out.push(spike(m([0, CUT]), ang(-90), CUT + 12, 1.6))
  // A thorn off the cut, with two barbs.
  out.push(spike(m([CUT / 2, CUT / 2]), ang(-135), 24, 3))
  out.push(spike(m([CUT / 2 - 5, CUT / 2 - 5]), ang(-180), 7, 1.3))
  out.push(spike(m([CUT / 2 - 5, CUT / 2 - 5]), ang(-90), 7, 1.3))
  // Veins: hairlines that branch off the corner and run along each edge, just outside it, forking once.
  out.push(spike(m([CUT + 2, -5]), ang(0), 46, 1.4))
  out.push(spike(m([CUT + 14, -5]), ang(-28), 14, 1.1))
  out.push(spike(m([-5, CUT + 2]), ang(90), 46, 1.4))
  out.push(spike(m([-5, CUT + 14]), ang(118), 14, 1.1))
  out.push(spike(m([CUT / 2 - 9, CUT / 2 - 9]), ang(-160), 18, 1.2))
  out.push(spike(m([CUT / 2 - 9, CUT / 2 - 9]), ang(-110), 18, 1.2))
  if (density === 'dense') {
    out.push(hook(m([CUT + 22, 0]), ang(-150), 12, 1.6, 2 * sx * sy))
    out.push(hook(m([0, CUT + 22]), ang(-120), 12, 1.6, -2 * sx * sy))
  }
  return out.join('')
}

/** The mirrored sigil on the top edge's center. */
function head(cx: number, y: number, density: Density): string {
  const out: string[] = [spike([cx, y], -90, 30, 3.6), `M${pt([cx, y - 6])}L${pt([cx + 7, y])}L${pt([cx, y + 4])}L${pt([cx - 7, y])}Z`]
  for (const s of [-1, 1]) {
    out.push(hook([cx + s * 8, y], -90 + s * 38, 24, 3, s * 5))
    out.push(hook([cx + s * 16, y], -90 + s * 62, 18, 2.4, s * 4))
    out.push(spike([cx + s * 8, y], s > 0 ? 0 : 180, 70, 2.4))
    out.push(spike([cx + s * 30, y], -90 + s * 55, 12, 1.6))
    out.push(spike([cx + s * 44, y], -90 + s * 65, 8, 1.3))
    out.push(spike([cx + s * 30, y], 90 - s * 55, 7, 1.3))
    if (density === 'dense') {
      out.push(hook([cx + s * 4, y - 14], -90 + s * 30, 14, 1.8, s * 3))
      out.push(spike([cx + s * 58, y], -90 + s * 70, 7, 1.2))
    }
  }
  return out.join('')
}

/** The smaller sigil under the bottom edge's center. */
function foot(cx: number, y: number): string {
  const out = [spike([cx, y], 90, 16, 2.8)]
  for (const s of [-1, 1]) {
    out.push(hook([cx + s * 5, y], 90 - s * 40, 13, 2, -s * 3))
    out.push(spike([cx + s * 4, y], s > 0 ? 0 : 180, 34, 1.8))
  }
  return out.join('')
}

/** A barb pair on a side's midpoint (dense only). */
function side(x: number, cy: number, dir: 1 | -1): string {
  const base = dir > 0 ? 0 : 180
  return spike([x, cy], base, 10, 2) + spike([x + dir * 4, cy], base - 40 * dir, 6, 1.2) + spike([x + dir * 4, cy], base + 40 * dir, 6, 1.2)
}

export type FrameGeometry = { outline: string; thorns: string; w: number; h: number }

const cache = new Map<string, FrameGeometry>()

/** The frame for a box of w x h px, in the overflowing SVG's coordinates (the box starts at MARGIN, MARGIN). */
export function frameGeometry(w: number, h: number, density: Density, withHead: boolean): FrameGeometry {
  const key = `${w}x${h}:${density}:${withHead}`
  const hit = cache.get(key)
  if (hit) return hit
  const x0 = MARGIN
  const y0 = MARGIN
  const x1 = MARGIN + w
  const y1 = MARGIN + h
  const outline = `M${x0 + CUT} ${y0}H${x1 - CUT}L${x1} ${y0 + CUT}V${y1 - CUT}L${x1 - CUT} ${y1}H${x0 + CUT}L${x0} ${y1 - CUT}V${y0 + CUT}Z`
  const parts = [corner(x0, y0, 1, 1, density), corner(x1, y0, -1, 1, density), corner(x0, y1, 1, -1, density), corner(x1, y1, -1, -1, density)]
  const cx = MARGIN + w / 2
  if (withHead && w > 140) parts.push(head(cx, y0, density))
  if (w > 120) parts.push(foot(cx, y1))
  if (density === 'dense' && h > 120) parts.push(side(x0, MARGIN + h / 2, -1), side(x1, MARGIN + h / 2, 1))
  const g = { outline, thorns: parts.join(''), w: w + 2 * MARGIN, h: h + 2 * MARGIN }
  if (cache.size > 96) cache.clear()
  cache.set(key, g)
  return g
}

/** A divider's barb cluster, centered on (cx, cy): the hairline itself is CSS. */
export function dividerThorns(cx: number, cy: number): string {
  const out = [`M${pt([cx, cy - 4])}L${pt([cx + 5, cy])}L${pt([cx, cy + 4])}L${pt([cx - 5, cy])}Z`]
  for (const s of [-1, 1]) {
    out.push(spike([cx + s * 5, cy], s > 0 ? 0 : 180, 30, 1.8))
    out.push(spike([cx + s * 8, cy], -90 + s * 50, 7, 1.3))
    out.push(spike([cx + s * 8, cy], 90 - s * 50, 7, 1.3))
  }
  return out.join('')
}

/** The wordmark's flanking sigil: mirrored spikes left and right of a word `textW` px wide, in a box of w x h. */
export function wordmarkThorns(w: number, h: number, textW: number): string {
  const cy = h / 2
  const cx = w / 2
  const out: string[] = [spike([cx, 4], -90, 4, 2), spike([cx, h - 4], 90, 4, 2)]
  for (const s of [-1, 1]) {
    const x = cx + s * (textW / 2 + 8)
    out.push(spike([x, cy], s > 0 ? 0 : 180, w / 2 - textW / 2 - 10, 2.2))
    out.push(hook([x + s * 6, cy], s > 0 ? -35 : -145, 11, 1.6, s * -2))
    out.push(hook([x + s * 6, cy], s > 0 ? 35 : 145, 11, 1.6, s * 2))
    out.push(spike([x + s * 18, cy], s > 0 ? -60 : -120, 6, 1.2))
    out.push(spike([x + s * 18, cy], s > 0 ? 60 : 120, 6, 1.2))
  }
  return out.join('')
}

/** A symmetric barb notch across a vertical spine at (cx, cy), `half` px each side. */
export function spineNotch(cx: number, cy: number, half: number): string {
  const out = [`M${pt([cx, cy - 4])}L${pt([cx + 4, cy])}L${pt([cx, cy + 4])}L${pt([cx - 4, cy])}Z`]
  for (const s of [-1, 1]) {
    out.push(spike([cx + s * 3, cy], s > 0 ? 0 : 180, half, 2))
    out.push(spike([cx + s * 6, cy], s > 0 ? -40 : -140, half * 0.4, 1.3))
    out.push(spike([cx + s * 6, cy], s > 0 ? 40 : 140, half * 0.4, 1.3))
  }
  return out.join('')
}

/** A sigil cap on the end of a vertical spine at (cx, y): `dir` -1 points up, 1 down. */
export function spineCap(cx: number, y: number, dir: 1 | -1): string {
  const out = [spike([cx, y], 90 * dir, 22, 3)]
  for (const s of [-1, 1]) {
    out.push(hook([cx + s * 3, y], 90 * dir + s * 40 * -dir, 16, 2.2, s * 3 * -dir))
    out.push(spike([cx + s * 3, y], s > 0 ? 0 : 180, 14, 1.6))
  }
  return out.join('')
}
