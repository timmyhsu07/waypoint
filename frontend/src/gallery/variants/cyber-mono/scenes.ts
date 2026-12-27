// Cyber mono: the moving pictures, as pure functions from a pixel and a time to lit or not. fx.tsx draws them.
// Everything is ordered dither, so a shade is a density and one ink is enough.

import { noise, smooth } from '../../kit/motion'
import { lit } from './helpers'

export type Scene = (x: number, y: number, w: number, h: number, t: number) => boolean

/** A low moon over a dithered swell. */
const sea: Scene = (x, y, w, h, t) => {
  const hz = Math.round(h * 0.46)
  const cx = Math.round(w * 0.68)
  const r = Math.min(20, h * 0.3)
  if (y === hz) return true
  if (y < hz) {
    const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - (hz - r * 0.35))
    if (dist <= r) {
      const up = hz - y
      // Three slits that sink slowly toward the water.
      return (up + Math.floor(t * 1.5)) % 7 > 1 || up > r ? lit(x, y, 1.12 - 0.4 * (dist / r) ** 4) : false
    }
    if (dist < r * 2.6) return lit(x, y, 0.3 - (dist - r) / (r * 6) + 0.05 * Math.sin(t * 1.7 - dist * 0.4))
    // Stars, each on its own slow blink.
    const s = noise(x, y, 3)
    return s > 0.9945 && Math.sin(t * (0.6 + s * 0.9) + x) > -0.55
  }
  const d = (y - hz) / (h - hz)
  const swell = Math.sin(x * (0.13 - 0.07 * d) + t * 1.1 + Math.sin(y * 0.9 + t * 0.5) * 1.6 + y * 1.3)
  const track = Math.abs(x - cx + Math.sin(y * 1.1 + t * 2) * 3) < r * (0.45 + d * 0.8) ? 0.42 : 0
  return lit(x + Math.floor(t * 2), y, 0.05 + 0.2 * Math.max(0, swell) + track * (0.6 + 0.4 * Math.sin(y * 2.2 - t * 3)) + d * 0.05)
}

/** Three ridges going by, the near one fastest. */
const ridges: Scene = (x, y, w, h, t) => {
  for (const [k, speed, top, high, shade] of [[3, 7, 0.74, 0.3, 0.05], [2, 3.5, 0.52, 0.34, 0.13], [1, 1.6, 0.3, 0.3, 0.24]] as const) {
    const at = (x + Math.floor(t * speed)) / (13 + k * 9)
    const line = Math.round(h * (top - high * (smooth(at, k) * 0.75 + smooth(at * 2.7, k + 7) * 0.25 - 0.4)))
    if (y === line) return true
    // Shade falls off down the slope, so each ridge stands in front of mist.
    if (y > line) return lit(x + Math.floor(t * speed), y, shade * 2 - (y - line) / (h * 0.55))
  }
  const s = noise(x, y, 5)
  return s > 0.9955 && Math.sin(t * (0.5 + s) + x * 3) > -0.4 && x < w
}

/** Rain on a wire: streaks, and rings where they land. */
const rain: Scene = (x, y, _w, h, t) => {
  const floor = h - 7
  const lane = Math.floor(x / 3)
  if (y < floor) {
    if (x % 3) return false
    const speed = 16 + noise(lane, 0, 11) * 22
    const len = 3 + Math.floor(noise(lane, 1, 11) * 7)
    const p = (t * speed + noise(lane, 2, 11) * 200) % (h * 1.7)
    return y <= p && y > p - len && (y < p - 1 ? lit(x, y, 0.35 + (y - p + len) / len) : true)
  }
  // A ring opens where a drop fell; its age is how far past the floor the drop would be.
  for (let l = lane - 4; l <= lane + 4; l++) {
    const p = (t * (16 + noise(l, 0, 11) * 22) + noise(l, 2, 11) * 200) % (h * 1.7)
    const age = (p - floor) / 12
    if (age > 0 && age < 1.1) {
      const rx = 1 + age * 9
      const e = Math.hypot((x - l * 3) / rx, (y - floor - 3) / (rx * 0.34))
      if (Math.abs(e - 1) < 0.24) return lit(x, y, 1 - age * 0.7)
    }
  }
  return false
}

/** A sweep over range rings; what it passes glows and fades. */
const radar: Scene = (x, y, w, h, t) => {
  const cx = w / 2
  const cy = h * 0.94
  const r = Math.min(w / 2 - 2, h * 0.9)
  const dx = x + 0.5 - cx
  const dy = cy - y
  const dist = Math.hypot(dx, dy)
  if (dy < 0 || dist > r + 0.5) return false
  if (dy < 1) return true
  for (const k of [0.34, 0.67, 1]) if (Math.abs(dist - r * k) < 0.5) return k === 1 || (x + y) % 2 === 0
  // The beam goes from left to right and back.
  const swing = ((t * 0.16) % 2 + 2) % 2
  const at = Math.PI * (swing < 1 ? 1 - swing : swing - 1)
  const a = Math.atan2(dy, dx)
  const behind = swing < 1 ? a - at : at - a
  if (Math.abs(behind) * dist < 0.8) return true
  const fade = behind > 0 ? Math.max(0, 1 - behind / 0.9) : 0
  const spot = noise(Math.floor(x / 4), Math.floor(y / 4), 21) > 0.965 && x % 4 < 2 && y % 4 < 2
  return lit(x, y, fade * 0.34) || (spot && (fade > 0.05 || (x + y) % 2 === 0))
}

export const SCENES = { sea, ridges, rain, radar }
export type SceneId = keyof typeof SCENES

/** The tape that has played: a wave of dither that runs toward now, deeper where an event was (`busy`, 0 to 1 spans). */
export function tapePixel(x: number, y: number, w: number, h: number, t: number, busy: { from: number; to: number }[]): boolean {
  const at = x / w
  const on = busy.some((b) => at >= b.from && at <= b.to)
  const wave = smooth((x - Math.floor(t * 6)) / 7, 2) * 0.6 + smooth((x - Math.floor(t * 6)) / 2.3, 4) * 0.4
  const tall = h * (on ? 0.3 + 0.62 * wave : 0.06 + 0.26 * wave)
  // The last few pixels before now are the head: they are lit to the top and flicker.
  const head = Math.max(0, 1 - (w - x) / 10)
  return (h - y < tall && lit(x, y, 0.62)) || lit(x, y, 0.09 + head * (0.35 + 0.25 * noise(Math.floor(t * 6), y, 8)))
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
