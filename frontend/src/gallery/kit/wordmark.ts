// The pixel wordmark that Cyber + Mono and Cyber + code share: 5 x 7 letters, extruded in dither, and the light that
// passes over them. Word.tsx draws it.

import { noise } from './motion'

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Ordered dither: is this pixel lit for a light level of 0 to 1? */
export function lit(x: number, y: number, level: number): boolean {
  return level > (B4[(y % 4) * 4 + (x % 4)] + 0.5) / 16
}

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

export type WordShape = { w: number; h: number; face: Set<number>; back: Set<number> }

/** The pixels of a word (y * w + x): its solid face and the dithered depth behind it, `cell` fine pixels per letter pixel. */
export function wordPixels(word: string, cell = 3, depth = 4): WordShape {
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

/** The wordmark's letters with light passing over them: which pixels go dark, and how far a row slips sideways. */
export function wordShade(x: number, y: number, w: number, t: number): boolean {
  const p = (t * 34) % (w + 260)
  const d = x + y * 0.8 - p
  return d > -11 && d < 0 && lit(x, y, 0.75 - Math.abs(d + 5.5) / 9)
}
/** Nothing passes over a word `w` x `h` just now, and no row slips. */
export const wordRests = (w: number, h: number, t: number) => (t * 34) % (w + 260) > w + h + 12 && t % 11 < 10.5
export function wordSlip(y: number, t: number): number {
  const beat = t % 11
  if (beat < 10.55 || t < 1) return 0
  const n = noise(Math.floor(y / 4), Math.floor(t * 9), 31)
  return n > 0.5 ? Math.round((n - 0.75) * 16) : 0
}

export const WORDS = { full: wordPixels('WAYPOINT'), w: wordPixels('W') }
