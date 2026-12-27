// Cyber code: the moving pictures in characters, as pure functions of a size and a time. fx.tsx draws them. A frame is a
// few layers of text, one per color, with spaces where another color draws; none of it carries data.
// Never "≈" in them: on these pages that means a guessed number.

import { noise, smooth } from '../../kit/motion'

/** `ink` names one of the theme's colors. */
export type Layer = { ink: 'sunTop' | 'sunLow' | 'com' | 'line' | 'osd' | 'key'; rows: string[] }
export type Scene = (cols: number, rows: number, t: number) => Layer[]

const SLAT = ' ▂▃▄▅▆▇█'
/** A character is about this much taller than wide. */
const TALL = 14 / 7.8

/** Fills layers cell by cell: `at` says which layer and character a cell gets, or nothing. */
function build(cols: number, rows: number, inks: Layer['ink'][], at: (x: number, y: number) => [number, string] | null): Layer[] {
  const out = inks.map((ink) => ({ ink, rows: [] as string[] }))
  for (let y = 0; y < rows; y++) {
    const line = inks.map(() => '')
    for (let x = 0; x < cols; x++) {
      const c = at(x, y)
      for (let i = 0; i < line.length; i++) line[i] += c && c[0] === i ? c[1] : ' '
    }
    line.forEach((l, i) => out[i].rows.push(l))
  }
  return out
}

/** The Map's sun, gone down to half over open water. */
export const tide: Scene = (cols, rows, t) => {
  const hz = Math.max(3, Math.floor(rows * 0.5))
  const cx = Math.round(cols * 0.64)
  const r = Math.min(hz * TALL * 0.92, cols * 0.2)
  return build(cols, rows, ['sunTop', 'sunLow', 'com'], (x, y) => {
    const dx = x + 0.5 - cx
    if (y < hz) {
      const up = (hz - y - 0.5) * TALL
      const half = Math.sqrt(Math.max(0, r * r - up * up))
      if (Math.abs(dx) < half) {
        // Slats thin toward the water and sink as they go.
        const thick = Math.max(1, Math.min(7, Math.round(2.2 + (hz - y) * 1.15 + Math.sin(t * 1.3 + y * 1.4) * 1.1)))
        const light = Math.sin(x * 0.32 + y * 0.9 - t * 1.7)
        return [y < hz * 0.55 ? 0 : 1, thick >= 7 ? (light > 0.55 ? '▓' : light < -0.8 ? '▒' : '█') : SLAT[thick]]
      }
      const off = Math.hypot(dx, up) - r
      if (off < 5 && Math.sin(off * 1.6 - t * 2.2) + noise(x, y) * 0.7 > 0.7) return [1, off < 2 ? '*' : '·']
      const s = noise(x, y, 4)
      return s > 0.982 ? [2, Math.sin(t * (0.5 + s) + x) > 0.3 ? '+' : '.'] : null
    }
    const d = y - hz
    const wave = Math.sin(x * (0.52 - Math.min(0.3, d * 0.04)) + t * (1 + d * 0.12) + d * 2.1) + Math.sin(x * 0.17 - t * 0.7 + d) * 0.6
    if (Math.abs(dx + Math.sin(d * 1.3 + t * 1.8) * 2) < r * (0.55 + d * 0.07) && wave > -0.5) return [1, wave > 0.7 ? '=' : wave > 0 ? '~' : '-']
    return wave > 0.75 ? [2, '~'] : wave > 0.15 ? [2, '-'] : wave > -0.25 ? [2, '.'] : null
  })
}

/** A plain drawn in slashes that runs toward you, with hills behind it. */
export const plain: Scene = (cols, rows, t) => {
  const hz = Math.max(3, Math.floor(rows * 0.4))
  const cx = cols / 2
  const hill = (x: number, seed: number, high: number) => hz - high * smooth(x / 6.5, seed)
  const row = (y: number) => Math.floor(7 / (y - hz + 0.6) + t * 1.1)
  return build(cols, rows, ['sunLow', 'com', 'osd', 'line'], (x, y) => {
    if (y < hz) {
      const now = hill(x, 6, hz * 0.8)
      const next = hill(x + 1, 6, hz * 0.8)
      if (Math.floor(now) === y) return [1, next < now - 0.28 ? '/' : next > now + 0.28 ? '\\' : now % 1 > 0.5 ? '_' : '-']
      if (y > now) return noise(x, y, 9) > 0.86 ? [3, noise(x + Math.floor(t * 0.8), y, 2) > 0.5 ? ':' : '.'] : null
      const s = noise(x, y, 5)
      return s > 0.985 ? [1, Math.sin(t * (0.6 + s) + x * 2) > 0 ? '+' : '·'] : null
    }
    if (y === hz) return [0, '─']
    const d = y - hz
    // Rows of the ground come nearer: where the count changes between two lines, one is drawn.
    if (row(y) !== row(y + 1) && d > 0) return [0, d < 3 ? '-' : '_']
    const k = (x + 0.5 - cx) / (1.6 + d * 1.75)
    const near = Math.abs(k - Math.round(k)) * (1.6 + d * 1.75)
    return near < 0.5 && Math.abs(k) < 40 ? [1, Math.round(k) === 0 ? '|' : k < 0 ? '/' : '\\'] : null
  })
}

const GLYPHS = '01{}[]()<>/\\|;:=+*#$_-'
/** Lines of code coming down like rain. */
export const code: Scene = (cols, rows, t) =>
  build(cols, rows, ['osd', 'sunLow', 'line'], (x, y) => {
    if (x % 2 || noise(x, 7, 13) < 0.28) return null
    const speed = 2.2 + noise(x, 1, 13) * 5
    const len = 4 + Math.floor(noise(x, 2, 13) * rows * 0.7)
    const head = (t * speed + noise(x, 3, 13) * 90 + 6) % (rows + len + 4)
    const back = Math.floor(head) - y
    if (back < 0 || back > len) return null
    const glyph = GLYPHS[Math.floor(noise(x, y, Math.floor(t * 0.7 + noise(x, y) * 5)) * GLYPHS.length)]
    return [back === 0 ? 0 : back < len * 0.45 ? 1 : 2, glyph]
  })

/** A signal scrolling by, in block characters. */
export const scope: Scene = (cols, rows, t) => {
  const at = (x: number) => {
    const u = x + Math.floor(t * 6)
    const burst = Math.max(0, smooth(u / 13, 3) - 0.35) * 1.5
    return 0.05 + Math.min(0.92, burst * (0.45 + 0.55 * Math.abs(Math.sin(u * 0.9) * Math.sin(u * 0.23 + 1))))
  }
  return build(cols, rows, ['osd', 'sunLow', 'line'], (x, y) => {
    const high = at(x) * (rows - 1) * 8
    const fill = Math.round(high - (rows - 1 - y) * 8)
    if (fill >= 8) return [x > cols - 4 ? 0 : 1, '█']
    if (fill > 0) return [x > cols - 4 ? 0 : 1, ' ▁▂▃▄▅▆▇'[fill]]
    return y === rows - 1 ? [2, '─'] : y % 3 === 0 && x % 6 === 0 ? [2, '·'] : null
  })
}

/** Two rows of what has passed, running toward now: marks get denser near it. */
export const flow: Scene = (cols, rows, t) =>
  build(cols, rows, ['line', 'com', 'osd'], (x, y) => {
    const u = x - Math.floor(t * 5)
    const v = smooth(u / 5, y + 2) * 0.7 + noise(u, y, 6) * 0.45
    if (x > cols - 3) return [2, noise(x + Math.floor(t * 5), y, 4) > 0.4 ? '▓' : '▒']
    return v > 0.86 ? [1, '#'] : v > 0.7 ? [1, '='] : v > 0.52 ? [0, '-'] : v > 0.34 ? [0, ':'] : [0, '.']
  })

/** Bars of a playing track; a flat line while it is paused. */
export const levels = (playing: boolean): Scene => (cols, rows, t) =>
  build(cols, rows, ['osd', 'sunLow'], (x, y) => {
    if (x % 3 === 2) return null
    const i = Math.floor(x / 3)
    const beat = playing ? 0.12 + 0.8 * Math.abs(Math.sin(t * (2 + noise(i, 1, 3) * 3) + i * 1.3)) * (0.45 + 0.55 * noise(i, Math.floor(t * 3), 5)) * (1 - i / (cols / 2)) : 0.06
    const fill = Math.round(beat * rows * 8 - (rows - 1 - y) * 8)
    return fill > 0 ? [y === 0 ? 0 : 1, ' ▁▂▃▄▅▆▇█'[Math.min(8, fill)]] : null
  })

export const SCENES = { tide, plain, code, scope, flow }
export type SceneId = keyof typeof SCENES
