// Cyber mono: pure helpers (tested in helpers.test.ts), and the two every page's live parts share.

import { openUrl } from '../../../shell'
import type { Group } from '../../../live/actions'
import { loadOf } from '../../kit/hubLive'
import type { Demo } from '../../useDemo'

/** The hours the day tape and the sun run over. */
export const DAY_FROM = 8
export const DAY_TO = 23

/** Memory of the open windows, in GB, rounded to 0.1. */
export function liveMem(windows: { memGb: number; status: string }[]): number {
  return Math.round(windows.filter((w) => w.status === 'open').reduce((n, w) => n + w.memGb, 0) * 10) / 10
}

/** 17.5 -> "5:30 PM". */
export function clock12(h: number): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60)
  const ap = hh >= 12 && hh < 24 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(total % 60).padStart(2, '0')} ${ap}`
}

/** 17.5 -> "5:30 PM", 9 -> "9 AM". */
export const hour12 = (h: number) => clock12(h).replace(':00', '')

/** Minutes as "45m", "1h", "1h 40m". */
export function span(min: number): string {
  const m = Math.round(min)
  if (m < 60) return `${m}m`
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`
}

/** Position of an hour on a strip that runs from `from` to `to`, 0 to 1, clamped. */
export function along(h: number, from: number, to: number): number {
  return Math.max(0, Math.min(1, (h - from) / (to - from)))
}

// ---- dither

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Ordered dither: is this pixel lit for a light level of 0 to 1? */
export function lit(x: number, y: number, level: number): boolean {
  return level > (B4[(y % 4) * 4 + (x % 4)] + 0.5) / 16
}

export const SUN = { cols: 90, rows: 62, horizon: 46, r: 25 }

/** The dark slits across the sun while it moves: each starts high and thin, and sinks and widens to the horizon. */
function slit(up: number, t: number): boolean {
  const from = 1 - ((t * 0.3) % 1)
  for (let q = from; q < 6; q++) {
    const at = 1.1 * q ** 1.75
    if (up >= at && up < at + (q < 3.2 ? 1.9 : 1)) return true
  }
  return false
}

/** One pixel of the sun over its horizon; `gone` is the share of the day that has passed (it sets at 1). With `t`
    seconds its light breathes, its slits sink and its reflection ripples; where it stands never changes. */
export function sunPixel(x: number, y: number, gone: number, t = 0): boolean {
  const { cols, horizon, r } = SUN
  const cx = cols / 2
  const cy = r + 2 + gone * (horizon - 1)
  if (y === horizon) return true
  if (y > horizon) {
    // The reflection: broken rows, narrower and fainter further down.
    const depth = y - horizon
    if (depth % 2 === 0) return false
    const up = Math.max(0, r * r - (horizon - cy) ** 2)
    const half = Math.sqrt(up) * (1 - depth / 22)
    const drift = t && Math.round(Math.sin(depth * 0.9 + t * 1.7) * (0.8 + depth / 7))
    const glint = t && 0.22 * Math.sin(depth * 1.9 - t * 2.6)
    return Math.abs(x + 0.5 - cx - drift) < half && lit(x, depth >> 1, 0.8 - depth / 26 + glint)
  }
  const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
  if (dist <= r) {
    const up = horizon - y
    if (t ? slit(up, t) : up === 2 || up === 3 || up === 6 || up === 7 || up === 11 || up === 17) return false
    return lit(x, y, 1.3 - 0.34 * (dist / r) ** 4 - 0.016 * (x - cx))
  }
  return lit(x, y, 0.27 - (dist - r) / 55 + (t && 0.06 * Math.sin(dist * 0.55 - t * 2.1)))
}

// ---- wordmark: 5 x 7 letters, extruded in dither

const GLYPHS: Record<string, string[]> = {
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
}

/** The pixels of a word (y * w + x): its solid face and the dithered depth behind it, `cell` fine pixels per letter pixel. */
export function wordPixels(word: string, cell = 3, depth = 4): { w: number; h: number; face: Set<number>; back: Set<number> } {
  const w = (word.length * 6 - 1) * cell + depth
  const h = 7 * cell + depth
  const face = new Set<number>()
  ;[...word].forEach((ch, i) =>
    GLYPHS[ch].forEach((row, gy) =>
      [...row].forEach((on, gx) => {
        if (on !== '#') return
        for (let a = 0; a < cell; a++) for (let b = 0; b < cell; b++) face.add((gy * cell + b) * w + (i * 6 + gx) * cell + a)
      }),
    ),
  )
  const back = new Set<number>()
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (face.has(y * w + x)) continue
      for (let k = 1; k <= depth; k++)
        if (x >= k && y >= k && face.has((y - k) * w + x - k)) {
          if (k === 1 || (x + y) % 2 === 0) back.add(y * w + x)
          break
        }
    }
  return { w, h, face, back }
}

// ---- live

const WITH_SCHEME = /^(https?:\/\/|mailto:)/i
/** A website link in the browser; an address with no scheme gets https://. */
export const visit = (url: string) => openUrl(WITH_SCHEME.test(url) ? url : `https://${url}`)

/** `empty` once the group has loaded; until then, or when it could not, a line that says so. */
export function orWait(d: Demo, group: Group, what: string, empty: string): string {
  const s = loadOf(d, group)
  return s === 'ready' ? empty : s === 'loading' ? `Loading ${what}` : `Could not load ${what}`
}
