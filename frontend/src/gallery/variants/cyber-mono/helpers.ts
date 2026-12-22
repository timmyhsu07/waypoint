// Cyber mono: pure helpers (tested in helpers.test.ts).
import type { NoteBlock } from '../../sample'

type Win = { memGb: number; mode: 'live' | 'asleep' }

/** The hours the day tape and the sun run over. */
export const DAY_FROM = 8
export const DAY_TO = 23

/** Memory of live windows, in GB, rounded to 0.1. */
export function liveMem(windows: Win[]): number {
  return Math.round(windows.filter((w) => w.mode === 'live').reduce((n, w) => n + w.memGb, 0) * 10) / 10
}

/** 17.5 -> "5:30 PM". */
export function clock12(h: number): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60)
  const ap = hh >= 12 && hh < 24 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(total % 60).padStart(2, '0')} ${ap}`
}

/** Position of an hour on a strip that runs from `from` to `to`, 0 to 1, clamped. */
export function along(h: number, from: number, to: number): number {
  return Math.max(0, Math.min(1, (h - from) / (to - from)))
}

/** "2026-12-14" and 13 days back -> "1 Dec". */
export function dayBefore(iso: string, back: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() - back)
  return `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}`
}

/** A note's blocks as the markdown source the file holds. */
export function toMarkdown(title: string, blocks: NoteBlock[]): string {
  const lines = [`# ${title}`, '']
  for (const b of blocks) {
    if (b.kind === 'h') lines.push('', `## ${b.text}`)
    else if (b.kind === 'check') lines.push(`- [${b.done ? 'x' : ' '}] ${b.text}`)
    else lines.push(b.text, '')
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Splits text on [[links]] so a page can draw them as buttons. */
export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((p) => (p.startsWith('[[') ? { text: p.slice(2, -2), link: true } : { text: p, link: false }))
}

// ---- dither

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Ordered dither: is this pixel lit for a light level of 0 to 1? */
export function lit(x: number, y: number, level: number): boolean {
  return level > (B4[(y % 4) * 4 + (x % 4)] + 0.5) / 16
}

export const SUN = { cols: 90, rows: 62, horizon: 46, r: 25 }

/** One pixel of the sun over its horizon; `gone` is the share of the day that has passed (it sets at 1). */
export function sunPixel(x: number, y: number, gone: number): boolean {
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
    return Math.abs(x + 0.5 - cx) < half && lit(x, depth >> 1, 0.8 - depth / 26)
  }
  const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
  if (dist <= r) {
    const up = horizon - y
    if (up === 2 || up === 3 || up === 6 || up === 7 || up === 11 || up === 17) return false
    return lit(x, y, 1.3 - 0.34 * (dist / r) ** 4 - 0.016 * (x - cx))
  }
  return lit(x, y, 0.27 - (dist - r) / 55)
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

/** SVG paths for a word: its solid face and the dithered depth behind it, `cell` fine pixels per letter pixel. */
export function wordPaths(word: string, cell = 3, depth = 4): { w: number; h: number; face: string; back: string } {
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
  let back = ''
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (face.has(y * w + x)) continue
      for (let k = 1; k <= depth; k++)
        if (x >= k && y >= k && face.has((y - k) * w + x - k)) {
          if (k === 1 || (x + y) % 2 === 0) back += `M${x} ${y}h1v1h-1z`
          break
        }
    }
  let front = ''
  for (const p of face) front += `M${p % w} ${Math.floor(p / w)}h1v1h-1z`
  return { w, h, face: front, back }
}

// ---- the Map: boxes on both sides of one trunk line that starts at the Today panel

export type Rect = { x: number; y: number; w: number; h: number }
export type Places = Record<string, [number, number]>

export const HEAD_H = 32
const PAD_H = 22
const GUTTER = 34
const GAP = 20
const DROP = 26

/** The default board: three columns, the first three boxes above the trunk, the rest below. `lines` is each box's row count. */
export function layout(W: number, H: number, lines: number[]): { trunk: number; rowH: number; rects: Rect[] } {
  const top = Math.max(1, ...lines.slice(0, 3))
  const low = Math.max(1, ...lines.slice(3))
  const rowH = Math.max(24, Math.min(34, Math.floor((H - 2 * (DROP + HEAD_H + PAD_H)) / (top + low))))
  const tall = (n: number) => HEAD_H + PAD_H + n * rowH
  const spare = Math.max(0, H - tall(top) - tall(low) - 2 * DROP)
  const trunk = Math.round(spare / 2 + tall(top) + DROP)
  const w = Math.floor((W - GUTTER - 2 * GAP) / 3)
  const rects = lines.map((n, i) => {
    const h = tall(n)
    return { x: GUTTER + (i % 3) * (w + GAP), y: i < 3 ? trunk - DROP - h : trunk + DROP, w, h }
  })
  return { trunk, rowH, rects }
}

/** Moves a box, kept inside the board. */
export function moved(r: Rect, by: [number, number] | undefined, W: number, H: number): Rect {
  if (!by) return r
  const clamp = (v: number, max: number) => Math.max(0, Math.min(Math.max(0, max), v))
  return { ...r, x: clamp(r.x + by[0], W - r.w), y: clamp(r.y + by[1], H - r.h) }
}

/** The right-angle wire from the trunk's start to a box, and where it lands. */
export function wire(r: Rect, trunk: number): { d: string; x: number; y: number } {
  const cx = Math.round(r.x + r.w / 2)
  if (trunk >= r.y && trunk <= r.y + r.h) return { d: `M0 ${trunk}H${r.x}`, x: r.x, y: trunk }
  const y = trunk < r.y ? r.y : r.y + r.h
  return { d: `M0 ${trunk}H${cx}V${y}`, x: cx, y }
}

/** Saved places, or none when the text is not what this draft wrote. */
export function readPlaces(text: string): Places {
  try {
    const p = JSON.parse(text || '{}') as unknown
    if (!p || typeof p !== 'object') return {}
    return Object.fromEntries(
      Object.entries(p).filter(([, v]) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isFinite(n))),
    ) as Places
  } catch {
    return {}
  }
}
