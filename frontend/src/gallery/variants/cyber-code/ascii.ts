// Cyber code: the moving pictures in characters, as pure functions of a size and a time. fx.tsx draws them. A frame is a
// few layers of text, one per color, with spaces where another color draws; none of it carries data.
// Never "≈" in them: on these pages that means a guessed number.

import { noise, smooth } from '../../kit/motion'

/** `ink` names one of the theme's colors. */
export type Layer = { ink: 'sunTop' | 'sunLow' | 'dusk' | 'corona' | 'sea' | 'com' | 'line' | 'osd' | 'key' | 'hi' | 'hot' | 'internships' | 'academic'; rows: string[]; dim?: number }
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
  return build(cols, rows, ['sunTop', 'dusk', 'com', 'corona', 'sea'], (x, y) => {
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
      if (off < 5 && Math.sin(off * 1.6 - t * 2.2) + noise(x, y) * 0.7 > 0.7) return [3, off < 2 ? '*' : '·']
      const s = noise(x, y, 4)
      return s > 0.982 ? [2, Math.sin(t * (0.5 + s) + x) > 0.3 ? '+' : '.'] : null
    }
    const d = y - hz
    const wave = Math.sin(x * (0.52 - Math.min(0.3, d * 0.04)) + t * (1 + d * 0.12) + d * 2.1) + Math.sin(x * 0.17 - t * 0.7 + d) * 0.6
    if (Math.abs(dx + Math.sin(d * 1.3 + t * 1.8) * 2) < r * (0.55 + d * 0.07) && wave > -0.5) return [1, wave > 0.7 ? '=' : wave > 0 ? '~' : '-']
    return wave > 0.75 ? [4, '~'] : wave > 0.15 ? [4, '-'] : wave > -0.25 ? [4, '.'] : null
  })
}

type Car = { rows: string[]; wheels: number[]; glass: [number, number] }
const CAR: Car = {
  rows: [
    '        _.-""""""-._        ',
    '   ___.\'  /   |   \\ `.______ ',
    ' [`      /____|____\\        `-.',
    ' [___.--.____________.--.____)',
    '     (  )            (  )   ',
  ].map((r) => r.padEnd(31)),
  wheels: [6, 22],
  glass: [9, 20],
}
const SMALL: Car = {
  rows: ['     _______', '  __/_|__\\__\\____', ' [__.-.____.-.___)', '    (  )  (  )'].map((r) => r.padEnd(19)),
  wheels: [5, 11],
  glass: [5, 13],
}
const SIGNS = ['RAMEN', 'HOTEL', '24H', 'BAR', 'ARCADE', 'NOODLE', 'CLUB', 'TAXI']
const NEAR_W = 17
const FAR_W = 9

/** A car driving through a night city, seen from the side: far towers, near ones with lit windows and signs, a wet
    street. The city goes by; the car only drifts. */
export const drive: Scene = (cols, rows, t) => {
  const car = cols < 56 || rows < 15 ? SMALL : CAR
  const [carW, carH] = [car.rows[0].length, car.rows.length]
  const ground = rows - carH - 2
  const [near, far] = [Math.floor(t * 3.2), Math.floor(t * 0.9)]
  const carX = Math.round((cols - carW) * (0.42 + 0.26 * Math.sin(t * 0.13)))
  const carY = rows - carH - 1
  const roll = Math.floor(t * 5) % 2 ? '/\\' : '\\/'
  const moon = { x: Math.round(cols * 0.8), y: Math.max(1, Math.floor(ground * 0.2)), r: Math.min(2.6, ground * 0.2) }
  // One building of the near row: its left edge, width and top, in world columns.
  const tower = (i: number) => ({ left: Math.floor(noise(i, 1, 31) * 3), w: 11 + Math.floor(noise(i, 2, 31) * 4), top: Math.round(ground * (0.72 - 0.56 * noise(i, 3, 31))) })
  const layers: Layer['ink'][] = ['line', 'com', 'sunLow', 'sunTop', 'osd', 'key', 'internships', 'hot', 'hi', 'academic', 'academic']
  const [LINE, COM, LOW, TOP, OSD, KEY, PINK, HOT, HI, BLUE, HAZE] = layers.keys()
  const out = build(cols, rows, layers, (x, y) => {
    // ---- the car and its lights, in front of everything
    const [cx, cy] = [x - carX, y - carY]
    const low = carH - 2
    if (cy >= 0 && cy < carH && cx >= 0 && cx < carW) {
      const row = car.rows[cy]
      const c = row[cx]
      const wheel = cy === carH - 1 && car.wheels.findIndex((v) => cx === v || cx === v + 1)
      if (wheel !== false && wheel >= 0) return [OSD, roll[cx - car.wheels[wheel]]]
      if (c === '[') return [HOT, '█']
      if (c === ')' && cy === low) return [TOP, '█']
      if (c !== ' ') return [cy > 0 && cy < low && cx >= car.glass[0] && cx <= car.glass[1] ? KEY : HI, c]
      // The city does not show through it.
      if (cx > row.search(/\S/) && cx < row.trimEnd().length) return [HI, ' ']
    }
    if (cy === low && cx >= carW - 1 && cx < carW + 14) return [TOP, cx < carW + 4 ? '=' : cx < carW + 9 ? '-' : '.']
    if (cy === low && cx < 1 && cx > -9 && noise(cx + Math.floor(t * 9), 0, 8) > 0.35) return [HOT, cx > -4 ? '=' : '-']
    // ---- the street
    if (y === ground) return [PINK, '▁']
    if (y > ground) {
      if (y === rows - 1) return [LINE, '▔']
      if (y === rows - 2) return (x + Math.floor(t * 13)) % 11 < 5 ? [COM, '_'] : null
      // What the signs leave on the wet road.
      const i = Math.floor((x + near) / NEAR_W)
      const b = tower(i)
      const at = x + near - i * NEAR_W - b.left
      return at > 1 && at < b.w - 2 && noise(x + near, y, Math.floor(t * 2)) > 0.88 ? [noise(i, 5, 31) > 0.5 ? KEY : PINK, '-'] : null
    }
    // ---- the near row
    const i = Math.floor((x + near) / NEAR_W)
    const b = tower(i)
    const at = x + near - i * NEAR_W - b.left
    const hue = noise(i, 5, 31) > 0.66 ? KEY : noise(i, 5, 31) > 0.33 ? PINK : BLUE
    if (at === Math.floor(b.w / 2) && y < b.top && y >= b.top - 2 && noise(i, 6, 31) > 0.45) return y === b.top - 2 ? [HOT, Math.sin(t * 3 + i) > 0 ? '*' : ' '] : [COM, '|']
    if (at >= 0 && at < b.w && y >= b.top) {
      if (y === b.top) return at === 0 || at === b.w - 1 ? [COM, '.'] : [COM, '_']
      if (at === 0 || at === b.w - 1) return [COM, '|']
      const word = SIGNS[Math.floor(noise(i, 7, 31) * SIGNS.length)]
      const row = y - b.top - 2
      if (noise(i, 8, 31) > 0.2 && ground - b.top > word.length + 3 && at >= b.w - 5 && at <= b.w - 3 && row >= -1 && row <= word.length) {
        // A sign now and then loses a letter for a moment.
        if (at !== b.w - 4) return [hue, row === -1 || row === word.length ? '+' : ':']
        return row === -1 || row === word.length ? [hue, '-'] : [hue, noise(i, row, Math.floor(t * 1.5)) > 0.96 ? ' ' : word[row]]
      }
      if ((y - b.top) % 2 === 0 && at % 3 && at < b.w - 1) {
        const light = noise(i * 40 + Math.floor(at / 3), y - b.top, 33)
        return light > 0.62 ? [light > 0.9 ? KEY : TOP, '■'] : light > 0.34 ? [LOW, '▪'] : [LINE, '·']
      }
      return [LINE, ' ']
    }
    // ---- the far row, a shade with a few lights
    const f = Math.floor((x + far) / FAR_W)
    const high = Math.round(ground * (0.74 - 0.5 * noise(f, 1, 41)))
    if (y >= high) return noise(x + far, y, 42) > 0.93 ? [LOW, '.'] : [HAZE, y === high ? '▒' : '░']
    // ---- the sky
    const off = Math.hypot((x + 0.5 - moon.x) / TALL, y + 0.5 - moon.y - 0.5)
    if (off < moon.r) return [PINK, off > moon.r - 1 ? '▒' : '█']
    const lane = Math.max(1, Math.floor(ground * 0.12))
    const flyer = (x - Math.floor(t * 7)) % 53
    if (y === lane && (flyer === 0 || flyer === -53)) return [HI, '>']
    if (y === lane && (flyer === 52 || flyer === 51 || flyer === -1 || flyer === -2)) return [PINK, '-']
    const s = noise(x, y, 5)
    return s > 0.985 ? [COM, Math.sin(t * (0.6 + s) + x * 2) > 0 ? '+' : '·'] : null
  })
  out[HAZE].dim = 0.4
  return out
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

export const SCENES = { tide, drive, code, scope, flow }
export type SceneId = keyof typeof SCENES
