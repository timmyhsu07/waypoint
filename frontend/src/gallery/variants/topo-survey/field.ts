// Topo survey: the pure geometry. Each workspace is a hill whose height is the memory of its live windows
// (GB); the plan's contours come from marching squares over the summed hills. The day's cross-section is the
// count of things happening at each minute. Kept pure so tests cover it and the page only draws.

/** A lobe pushes the hill out toward one live window, by that window's share of the memory. */
export type Lobe = { angle: number; weight: number }
export type Hill = { id: string; x: number; y: number; height: number; full: number; sigma: number; lobes: Lobe[] }

/** Plan size in SVG units; the page scales it. */
export const PLAN_W = 1000
export const PLAN_H = 660

/** Fixed survey stations for the five fixed workspaces, as fractions of the plan; extra ones go in a row. */
const STATIONS: Record<string, [number, number]> = {
  research: [0.29, 0.35],
  academic: [0.63, 0.27],
  internships: [0.79, 0.64],
  realtorch: [0.5, 0.7],
  prep: [0.17, 0.74],
}

export function station(id: string, i: number): [number, number] {
  return STATIONS[id] ?? [0.12 + 0.15 * i, 0.12]
}

/**
 * Spread grows with the workspace's full memory and shrinks as more of it is live, so a busy workspace is a
 * tall, steep hill with crowded contours and an idle one is low and broad. Lobes make the outline follow the
 * live windows: a big live window pulls the hill out on its side.
 */
export function hillOf(id: string, i: number, liveGb: number, fullGb: number, lobes: Lobe[] = []): Hill {
  const [fx, fy] = station(id, i)
  const share = fullGb > 0 ? Math.min(1, liveGb / fullGb) : 0
  const sigma = (54 + 30 * Math.min(1, fullGb / 2)) * (1.25 - 0.4 * share)
  return { id, x: fx * PLAN_W, y: fy * PLAN_H, height: liveGb, full: fullGb, sigma, lobes }
}

/** The hill's spread toward bearing `t`: wider toward each lobe, smooth between. */
export function spreadAt(h: Hill, t: number): number {
  let k = 1
  for (const l of h.lobes) {
    const c = (1 + Math.cos(t - l.angle)) / 2
    k += 0.9 * l.weight * c * c * c
  }
  return h.sigma * k
}

export function elevation(hills: Hill[], x: number, y: number): number {
  let e = 0
  for (const h of hills) {
    if (h.height <= 0) continue
    const dx = x - h.x
    const dy = y - h.y
    const sg = h.lobes.length ? spreadAt(h, Math.atan2(dy, dx)) : h.sigma
    e += h.height * Math.exp(-(dx * dx + dy * dy) / (2 * sg * sg))
  }
  return e
}

/** Radius where a lone hill of height `h` falls to `level`; 0 when it never reaches it. */
export function radiusAt(h: number, sigma: number, level: number): number {
  return h > level ? sigma * Math.sqrt(2 * Math.log(h / level)) : 0
}

export type Grid = { cols: number; rows: number; step: number; v: Float32Array }

export function sampleGrid(hills: Hill[], step = 5): Grid {
  const cols = Math.floor(PLAN_W / step) + 1
  const rows = Math.floor(PLAN_H / step) + 1
  const v = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) v[r * cols + c] = elevation(hills, c * step, r * step)
  return { cols, rows, step, v }
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** One SVG path (separate segments) of the isoline at `level`, by marching squares. */
export function isoline(g: Grid, level: number): string {
  const { cols, rows, step, v } = g
  const out: string[] = []
  const lerp = (a: number, b: number) => (level - a) / (b - a)
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = v[r * cols + c]
      const b = v[r * cols + c + 1]
      const d = v[(r + 1) * cols + c]
      const e = v[(r + 1) * cols + c + 1]
      const idx = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (e >= level ? 2 : 0) | (d >= level ? 1 : 0)
      if (idx === 0 || idx === 15) continue
      const x = c * step
      const y = r * step
      const top: [number, number] = [x + step * lerp(a, b), y]
      const right: [number, number] = [x + step, y + step * lerp(b, e)]
      const bottom: [number, number] = [x + step * lerp(d, e), y + step]
      const left: [number, number] = [x, y + step * lerp(a, d)]
      const seg = (p: [number, number], q: [number, number]) => out.push(`M${r1(p[0])} ${r1(p[1])}L${r1(q[0])} ${r1(q[1])}`)
      switch (idx) {
        case 1: case 14: seg(left, bottom); break
        case 2: case 13: seg(bottom, right); break
        case 3: case 12: seg(left, right); break
        case 4: case 11: seg(top, right); break
        case 6: case 9: seg(top, bottom); break
        case 7: case 8: seg(left, top); break
        case 5: seg(left, top); seg(bottom, right); break
        case 10: seg(top, right); seg(left, bottom); break
      }
    }
  }
  return out.join('')
}

export type Contour = { level: number; index: boolean; d: string }

/** Every contour from `interval` up to the highest point; every 5th is an index contour. */
export function contours(hills: Hill[], interval: number): Contour[] {
  const top = Math.max(0, ...hills.map((h) => elevation(hills, h.x, h.y)))
  const g = sampleGrid(hills)
  const list: Contour[] = []
  for (let k = 1; k * interval < top; k++) {
    const level = Math.round(k * interval * 100) / 100
    list.push({ level, index: isIndex(level), d: isoline(g, level) })
  }
  return list
}

export const isIndex = (level: number) => Math.abs(level * 2 - Math.round(level * 2)) < 1e-6

/** Where an index label sits on a hill: walk out from the summit at a fixed bearing until the ground drops to the level. */
export function labelPoint(hills: Hill[], hill: Hill, level: number, bearing = -0.6): [number, number] | null {
  const dx = Math.cos(bearing)
  const dy = Math.sin(bearing)
  for (let r = 4; r < 260; r += 1.5) {
    const x = hill.x + dx * r
    const y = hill.y + dy * r
    if (elevation(hills, x, y) <= level) return [x, y]
  }
  return null
}

// ---- the day as a cross-section

export type Span = { start: number; end: number }

/** Things happening at hour `h`: events plus to dos placed on the day. */
export function loadAt(spans: Span[], h: number): number {
  return spans.reduce((n, s) => n + (h >= s.start && h < s.end ? 1 : 0), 0)
}

/** Profile points for the section, with short ramps at each change so it reads as ground, not bars. */
export function sectionPath(spans: Span[], from: number, to: number, x: (h: number) => number, y: (load: number) => number, ramp = 0.12): string {
  const edges = new Set<number>([from, to])
  for (const s of spans) {
    if (s.start > from && s.start < to) edges.add(s.start)
    if (s.end > from && s.end < to) edges.add(s.end)
  }
  const hs = [...edges].sort((a, b) => a - b)
  const pts: string[] = [`M${r1(x(from))} ${r1(y(loadAt(spans, from)))}`]
  for (let i = 1; i < hs.length; i++) {
    const h = hs[i]
    const before = loadAt(spans, hs[i - 1])
    const after = h >= to ? before : loadAt(spans, h)
    if (after === before) continue
    pts.push(`L${r1(x(h - ramp / 2))} ${r1(y(before))}`, `L${r1(x(h + ramp / 2))} ${r1(y(after))}`)
  }
  pts.push(`L${r1(x(to))} ${r1(y(loadAt(spans, to - 1e-6)))}`)
  return pts.join('')
}

/** Free stretches between `from` and `to` that no span covers. */
export function gaps(spans: Span[], from: number, to: number): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start)
  const out: Span[] = []
  let t = from
  for (const s of sorted) {
    if (s.start > t) out.push({ start: t, end: Math.min(s.start, to) })
    t = Math.max(t, s.end)
    if (t >= to) break
  }
  if (t < to) out.push({ start: t, end: to })
  return out.filter((g) => g.end - g.start > 1e-6)
}

/** Place to dos of the given minutes one after another in the free time after `now`. */
export function placeTodos(events: Span[], minutes: number[], now: number, end: number): (Span | null)[] {
  const taken: Span[] = [...events]
  return minutes.map((m) => {
    const len = Math.max(m, 10) / 60
    for (const g of gaps(taken, now, end)) {
      if (g.end - g.start >= len - 1e-6) {
        const s = { start: g.start, end: g.start + len }
        taken.push(s)
        return s
      }
    }
    return null
  })
}

export function minutesOf(length: string): number {
  if (length.endsWith('h')) return Math.round(parseFloat(length) * 60) || 0
  if (length.endsWith('m')) return parseFloat(length) || 0
  return 0
}

/** 12-hour label for a decimal hour: 17.5 -> "5:30 PM"; compact drops ":00". */
export function hour12(h: number, compact = false): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  const ap = hh < 12 ? 'AM' : 'PM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return compact && mm === 0 ? `${h12} ${ap}` : `${h12}:${String(mm).padStart(2, '0')} ${ap}`
}

export function duration(hours: number): string {
  const m = Math.round(hours * 60)
  const h = Math.floor(m / 60)
  return h > 0 ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`
}

/** "40.5008° N, 74.4474° W" -> signed degrees. */
export function parseCoords(text: string): { lat: number; lon: number } | null {
  const m = /([\d.]+)°\s*([NS]),\s*([\d.]+)°\s*([EW])/.exec(text)
  if (!m) return null
  return { lat: Number(m[1]) * (m[2] === 'S' ? -1 : 1), lon: Number(m[3]) * (m[4] === 'W' ? -1 : 1) }
}
