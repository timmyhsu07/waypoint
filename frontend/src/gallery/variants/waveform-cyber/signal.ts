// Waveform Cyber: the signal, kept pure (tested in signal.test.ts). A wave is a list of cells on horizontal scan
// lines. Each cell has a tone from 0 (outer magenta fringe) to 1 (cyan core). The outline comes from the data;
// the seeded noise only roughens it, so the same data always draws the same wave.

export type Burst = {
  /** Where it starts and ends, 0 to 1 across the trace. */
  from: number
  to: number
  /** How loud, 0 (flat) to 1. */
  amp: number
  seed: number
}
export type Tone = 'low' | 'fringe' | 'core' | 'peak'
export type Cell = { x: number; y: number; w: number; tone: Tone; alpha: number }
export type Grid = { w: number; h: number; pitch: number; smear: number }

export const STEP = 7
export const pitchOf = (lines: string) => (lines === 'fine' ? 4 : 7)

export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0) % 9973
}

/** Repeatable noise, 0 to 1. */
export function rand(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Smooth noise along x, 0 to 1. */
export function drift(x: number, seed: number): number {
  const i = Math.floor(x)
  const f = x - i
  const k = f * f * (3 - 2 * f)
  return rand(i, seed) * (1 - k) + rand(i + 1, seed) * k
}

/** One burst's outline at u (0 to 1 along it) for the upper (side 0) or lower (side 1) half. Peaks at 1. */
export function outline(u: number, seed: number, side: 0 | 1): number {
  if (u <= 0 || u >= 1) return 0
  const attack = Math.min(1, u / 0.3)
  const decay = Math.min(1, (1 - u) / 0.42)
  const body = Math.pow(Math.min(attack, decay), 0.8)
  const lobes = 0.66 + 0.4 * drift(u * 5 + side * 17, seed)
  return Math.max(0, Math.min(1, body * lobes * 1.12))
}

function toneOf(margin: number, fringe: number, x: number, line: number, seed: number): { tone: Tone; alpha: number } {
  const patch = drift(x / 90 + line * 0.13, seed + 3) - 0.5
  const t = margin / fringe + patch * 1.1 + (rand(line, seed + 9) - 0.5) * 0.7
  if (t < 0.35) return { tone: 'low', alpha: 0.75 }
  if (t < 1) return { tone: 'fringe', alpha: 0.72 + 0.28 * rand(line, seed) }
  return { tone: rand(line, seed + 21) > 0.86 ? 'peak' : 'core', alpha: 0.8 + 0.2 * rand(line, seed + 5) }
}

/** Joins neighbours on a line that look the same, so a wave paints in few rectangles. */
function push(cells: Cell[], c: Cell) {
  const last = cells[cells.length - 1]
  if (last && last.y === c.y && last.tone === c.tone && last.alpha === c.alpha && Math.abs(last.x + last.w - c.x) < 0.5) last.w += c.w
  else cells.push(c)
}

/** A horizontal trace: bursts above and below a middle line. */
export function traceCells(bursts: Burst[], g: Grid): Cell[] {
  const cells: Cell[] = []
  const mid = g.h / 2
  for (let line = 0; line * g.pitch < g.h; line++) {
    const y = line * g.pitch
    const off = Math.abs(y + g.pitch / 2 - mid) / mid
    const side = y < mid ? 0 : 1
    for (const b of bursts) {
      if (b.amp <= 0) continue
      const x0 = b.from * g.w
      const bw = (b.to - b.from) * g.w
      const jitter = (rand(line, b.seed) - 0.5) * STEP * 3
      // The tail: a line's right end drags on, longer near the middle of the wave, as on a worn tape.
      const reach = rand(line, b.seed + 40)
      const near = Math.max(0, 1 - off / b.amp)
      const tail = g.smear * bw * (0.05 + 0.13 * reach + (reach > 0.88 ? 0.3 : 0)) * near
      // Where this line leaves the outline on the right; the tail runs on from there.
      let left = -1
      for (let x = 0; x < bw + tail; x += STEP) {
        const u = (x + jitter) / bw
        const a = outline(u, b.seed, side) * b.amp
        const margin = a - off
        if (margin > 0) left = x
        if (margin > 0) push(cells, { x: x0 + x, y, w: STEP, ...toneOf(margin, 0.12 + 0.3 * b.amp * (0.35 + u), x0 + x, line, b.seed) })
        else if (u > 0.5 && left >= 0 && x - left <= tail) push(cells, { x: x0 + x, y, w: STEP, tone: reach > 0.7 ? 'fringe' : 'low', alpha: 0.8 })
      }
    }
  }
  return cells
}

export type Line = { top: number; height: number; share: number }

/** A wave down the side of a listing: each scan line is as long as the text line beside it. */
export function listingCells(lines: Line[], g: Grid): Cell[] {
  const cells: Cell[] = []
  for (let n = 0; n * g.pitch < g.h; n++) {
    const y = n * g.pitch
    const c = y + g.pitch / 2
    const i = lines.findIndex((l) => c >= l.top && c < l.top + l.height)
    if (i < 0) continue
    const l = lines[i]
    // Lean toward the neighbour near a border, so the outline steps instead of forming bars.
    const v = (c - l.top) / l.height - 0.5
    const near = lines[v < 0 ? i - 1 : i + 1]
    const share = near ? l.share + (near.share - l.share) * Math.abs(v) * 0.55 : l.share
    if (share <= 0.005) continue
    const end = Math.max(STEP, share * g.w * (0.93 + 0.07 * rand(n, 5)))
    for (let x = 0; x < end; x += STEP) push(cells, { x, y, w: STEP, ...toneOf((end - x) / g.w, 0.1 + 0.3 * share, x, n, 7 + i) })
  }
  return cells
}
