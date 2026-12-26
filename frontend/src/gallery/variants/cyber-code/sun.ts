// The day as a setting sun, in characters: a row per hour, 8 AM to 10 PM. Solid once the hour has passed, dots until
// then, an event's part of its row brighter. The motion carries nothing: light runs down the solid rows, the slats
// below the middle sink, the dots and the corona flicker, and the water under it ripples.

import { sunRows } from './helpers'

export const FROM = 8
export const TO = 22
const DISC = 24
const EDGE = 3
/** Characters a row is wide: the disc and the corona on both sides. */
export const WIDE = DISC + 2 * EDGE
/** Rows of water. Never "≈" in them: on this page that means a guessed number. */
export const WATER = 4

export type Event = { start: number; end: number }
/** One frame: the same rows once per color, spaces where another color draws. `now` is the cell the hour has reached. */
export type Frame = { ahead: string[]; past: string[]; event: string[]; corona: string[]; water: string[]; now: { row: number; cell: number } | null }

const noise = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const SLAT = '▂▃▄▅▆▇█'
const LIGHT = '▒▓██'

/** `t` in seconds; 0 is also the still picture. */
export function sunFrame(t: number, now: number, events: Event[]): Frame {
  const rows = sunRows(TO - FROM, DISC)
  const out: Frame = { ahead: [], past: [], event: [], corona: [], water: [], now: null }
  const mid = (rows.length - 1) / 2
  rows.forEach((cells, i) => {
    const h = FROM + i
    const left = EDGE + (DISC - cells) / 2
    const reached = Math.round(Math.max(0, Math.min(1, now - h)) * cells)
    if (now >= h && now < h + 1) out.now = { row: i, cell: left + Math.min(cells - 1, reached) }
    let ahead = ''
    let past = ''
    let event = ''
    let corona = ''
    for (let x = 0; x < WIDE; x++) {
      const at = (x - left + 0.5) / cells
      const inside = x >= left && x < left + cells
      const busy = inside && events.some((e) => h + at >= e.start && h + at < e.end)
      const gone = inside && !busy && x - left < reached
      // Below the middle the slats thin, and sink a little as they go.
      const thick = i <= mid ? 6 : Math.max(0, Math.min(6, Math.round(6 - (i - mid) * 0.62 + Math.sin(t * 1.3 - i * 1.1) * 0.9)))
      const light = Math.sin(x * 0.32 + i * 0.75 - t * 1.7)
      event += busy ? (thick < 6 ? SLAT[Math.max(2, thick)] : Math.sin(x * 0.5 - t * 3 + i) > 0.96 ? '▓' : '█') : ' '
      past += gone ? (thick < 6 ? SLAT[thick] : LIGHT[Math.min(3, Math.floor((light + 1) * 2))]) : ' '
      const wink = noise(x + Math.floor(t * 1.6 + noise(x, i) * 9), i)
      ahead += inside && !busy && !gone ? (wink > 0.9 ? '+' : wink > 0.5 ? ':' : '·') : ' '
      // Rays leave the edge one after another.
      const off = x < left ? left - x : x - left - cells + 1
      const ray = Math.sin(off * 2.1 - t * 2.4 + i * 0.9) + noise(x, i) * 0.6
      corona += !inside && off <= EDGE && ray > 0.55 ? (off === 1 ? '*' : off === 2 ? '·' : '.') : ' '
    }
    out.ahead.push(ahead)
    out.past.push(past)
    out.event.push(event)
    out.corona.push(corona)
  })
  for (let k = 0; k < WATER; k++) {
    const cells = [22, 17, 12, 6][k]
    const drift = Math.round(Math.sin(t * 0.9 + k * 1.4) * 1.4)
    const left = Math.round((WIDE - cells) / 2) + drift
    let line = ''
    for (let x = 0; x < WIDE; x++) {
      const wave = Math.sin(x * 0.9 + k * 2 + t * (1.6 + k * 0.3))
      line += x >= left && x < left + cells ? (wave > 0.35 ? '=' : wave > -0.5 ? '~' : '-') : ' '
    }
    out.water.push(line)
  }
  return out
}
