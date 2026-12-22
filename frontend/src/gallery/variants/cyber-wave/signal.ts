// Cyber wave: the signal, kept pure (tested in helpers.test.ts). A trace is a list of bursts; a burst's height is
// data, and the seeded noise only shapes its outline, so the same data always draws the same trace.

export type Burst = {
  /** Where it starts and ends, 0 to 1 across the screen. */
  from: number
  to: number
  /** Its peak, 0 (flat) to 1. */
  amp: number
  seed: number
  /** 'next' takes the hot color, 'past' is drawn quieter. */
  kind?: 'next' | 'past'
}
export type Tone = 'edge' | 'mid' | 'core' | 'peak'
export type Cell = { x: number; y: number; w: number; tone: Tone; next: boolean; quiet: boolean }
export type Grid = { w: number; h: number; pitch: number; phase?: number; glitch?: number; quietAfter?: number }

const STEP = 3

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

function drift(x: number, seed: number): number {
  const i = Math.floor(x)
  const f = x - i
  const k = f * f * (3 - 2 * f)
  return rand(i, seed) * (1 - k) + rand(i + 1, seed) * k
}

/** The outline at u (0 to 1 along the burst): a quick attack, a few lobes and a slower fall. */
function raw(u: number, seed: number, side: number, lobes: number, phase: number): number {
  if (u <= 0 || u >= 1) return 0
  const body = Math.pow(Math.min(1, u / 0.16, (1 - u) / 0.55), 0.8)
  const slow = drift(u * lobes + phase, seed + side * 5)
  const fast = drift(u * lobes * 4 + phase * 2.3, seed + 31 + side * 7)
  return body * (0.2 + 0.55 * slow + 0.42 * fast)
}

/** The burst's outline in columns, scaled so that its highest point is exactly its amp. */
export function envelope(b: Burst, cols: number, side: 0 | 1, phase = 0): number[] {
  if (b.amp <= 0 || cols < 1) return Array.from({ length: Math.max(0, cols) }, () => 0)
  const lobes = Math.max(3, Math.min(16, cols / 9))
  const v = Array.from({ length: cols }, (_, i) => raw((i + 0.5) / cols, b.seed, side, lobes, phase))
  const top = Math.max(...v)
  return v.map((x) => (top > 0 ? (x / top) * b.amp : 0))
}

/** Cuts the bursts into horizontal scan lines, each a few cells: lip, body, fade and tail. */
export function scan(bursts: Burst[], g: Grid): Cell[] {
  const out: Cell[] = []
  const mid = g.h / 2
  const glitch = g.glitch ?? 1
  for (const b of bursts) {
    const x0 = b.from * g.w
    const cols = Math.floor(((b.to - b.from) * g.w) / STEP)
    if (b.amp <= 0 || cols < 1) continue
    const env = [envelope(b, cols, 0, g.phase), envelope(b, cols, 1, g.phase)]
    for (let n = 0; n * g.pitch < g.h; n++) {
      const y = n * g.pitch
      const off = Math.abs(y + g.pitch / 2 - mid) / mid
      const e = env[y < mid ? 0 : 1]
      // Most lines sit almost still; about one in nine slips sideways, as a worn tape does.
      const r = rand(n, b.seed + 3)
      const slip = (r > 0.89 ? 12 : 2.4) * (rand(n, b.seed + 8) - 0.5) * 2 * glitch
      const put = (from: number, to: number, tone: Tone) => {
        const cut = Math.min(to, Math.max(from, (g.quietAfter ?? Infinity) * g.w))
        const past = b.kind === 'past'
        if (cut > from) out.push({ x: from + slip, y, w: cut - from, tone, next: b.kind === 'next', quiet: past })
        if (to > cut) out.push({ x: cut + slip, y, w: to - cut, tone, next: b.kind === 'next', quiet: true })
      }
      for (let i = 0; i < cols; i++) {
        if (e[i] <= off) continue
        let end = i
        while (end < cols && e[end] > off) end++
        const from = x0 + i * STEP
        // A line lights fast and dies slowly: a short magenta lip on the left, a longer one trailing on the right.
        const len = (end - i) * STEP
        const drag = Math.min(16, len * 0.12) * rand(n, b.seed + 17)
        const to = from + len + drag
        const top = off > b.amp * (0.74 + 0.16 * rand(n, b.seed + 23))
        if (len < 7 || top) put(from, to, 'edge')
        else {
          const lip = Math.min(len * 0.2, 2 + 7 * rand(n, b.seed + 29))
          const tail = len * (0.08 + 0.24 * rand(n, b.seed + 37) * (0.4 + off / b.amp))
          const fade = tail * 0.7
          const flash = rand(n, b.seed + 41)
          put(from, from + lip, 'edge')
          put(from + lip, to - tail - fade, flash > 0.92 ? 'peak' : flash < 0.1 ? 'mid' : 'core')
          put(to - tail - fade, to - tail, 'mid')
          put(to - tail, to, 'edge')
        }
        i = end
      }
    }
  }
  return out
}
