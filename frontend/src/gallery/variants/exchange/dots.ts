// Terminal: its pictures. Everything is drawn in dots, and nearly every dot is data: the day as a sun, the week as a ridge,
// tokens a day, and Earth with the Moon and the Sun where they really are. Only the stars are there to be looked at.

import type { Draw } from '../../kit/motion'
import { LAND } from './land'

const R = Math.PI / 180
const wrap = (a: number) => ((a % 360) + 360) % 360
export const noise = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}
type G = CanvasRenderingContext2D
const dot = (g: G, x: number, y: number, s: number) => g.fillRect(x - s / 2, y - s / 2, s, s)

/** A picture as its colors and its dots: each color is read once a frame, not once a dot. */
const paint =
  (f: (g: G, w: number, h: number, t: number, of: (name: string) => string) => void): Draw =>
  (g, w, h, t, _ink, read) => {
    const known = new Map<string, string>()
    f(g, w, h, t, (name) => {
      let c = known.get(name)
      if (c === undefined) known.set(name, (c = read(`--${name}`)))
      return c
    })
    g.globalAlpha = 1
  }

export const FROM = 8
export const TO = 22
type Ev = { start: number; end: number }

/** The day, 8 AM at the top and 10 PM at the water. What is over is lit, and an event is a bright band. */
export const sun = (events: Ev[], now: number): Draw =>
  paint((g, w, h, t, of) => {
    const r = Math.min((h * 0.8) / 1.86, w * 0.36)
    if (r < 20) return
    const cx = w * 0.56
    const top = 3
    const foot = top + r * 1.8
    const step = r / 30
    const yOf = (hour: number) => top + ((hour - FROM) / (TO - FROM)) * (foot - top)
    g.font = "11px 'B612 Mono', monospace"
    g.textBaseline = 'middle'
    g.textAlign = 'right'
    const ny = yOf(Math.max(FROM, Math.min(TO, now)))
    for (const [hour, say] of [[8, '8 AM'], [12, 'noon'], [22, '10 PM']] as const) {
      const y = Math.max(7, yOf(hour))
      if (Math.abs(y - ny) < 13) continue
      g.fillStyle = of('dim')
      g.fillText(say, 44, y)
      g.fillStyle = of('line2')
      for (let x = 52; x < cx - r - 4; x += 5) dot(g, x, y, 1)
    }
    for (let j = 0, y = top + step; y < foot; y += step, j++) {
      const half = Math.sqrt(Math.max(0, r * r - (y - (top + r)) ** 2))
      const hour = FROM + ((y - top) / (foot - top)) * (TO - FROM)
      const past = hour <= now
      const ev = events.some((e) => hour >= e.start && hour < e.end)
      // Under the middle, gaps open between the bands, wider toward the water.
      if (hour > 15 && ((hour - 15) % 1.4) / 1.4 < 0.12 + (hour - 15) * 0.055) continue
      for (let x = cx - half + ((j % 2) * step) / 2; x < cx + half; x += step) {
        const edge = 1 - Math.abs(x - cx) / half
        if (!ev && noise(Math.round(x * 3), j) > (past ? 0.5 + edge * 0.5 : 0.36)) continue
        g.globalAlpha = ev ? 1 : past ? 0.5 + 0.4 * Math.sin(j * 0.2 + x * 0.03 + t * 0.5) ** 2 : 0.75
        g.fillStyle = of(ev ? (past ? 'hi' : 'go') : past ? 'am' : 'line2')
        dot(g, x, y, past || ev ? step * 0.66 : step * 0.42)
      }
    }
    g.globalAlpha = 1
    g.fillStyle = of('hi')
    g.fillRect(52, ny, w - 52, 1)
    g.fillText('now', 44, Math.max(7, ny))
    // Water: rows of dots that drift, lit under the sun.
    for (let i = 0, y = foot + 5; y < h - 2; y += 4 + i * 0.35, i++)
      for (let x = (i % 2) * 3; x < w; x += 6) {
        const wave = Math.sin(x * 0.045 + i * 1.9 + t * (0.5 + i * 0.05)) + Math.sin(x * 0.11 - t * 0.7 + i)
        if (wave < -0.1) continue
        const lit = Math.abs(x - cx) < r * (0.9 - i * 0.05)
        g.fillStyle = of(lit ? 'am' : 'key')
        g.globalAlpha = Math.max(0.1, (lit ? 1 : 0.7) * (1 - i * 0.05))
        dot(g, x, y + wave, 2)
      }
  })

/** The week: each day is a peak as high as its hours. In front the calendar, behind it the to dos due that day. */
export const ridge = (days: { events: number; todos: number }[]): Draw =>
  paint((g, w, h, _t, of) => {
    const most = Math.max(1, ...days.map((d) => d.events + d.todos))
    const foot = h - 2
    const high = h - 16
    const step = 3.2
    const at = (x: number, all: boolean) =>
      (days.reduce((n, d, i) => {
        const c = ((i + 0.5) / 7) * w
        const s = (w / 7) * 0.27
        return Math.max(n, (all ? d.events + d.todos : d.events) * Math.exp(-(((x - c) / s) ** 2) / 2))
      }, 0) / most) * high
    g.fillStyle = of('line2')
    g.globalAlpha = 0.8
    const lines = most > 10 ? 2 : 1
    for (let k = lines; k <= most; k += lines) for (let x = 0; x < w; x += 7) dot(g, x, foot - (k / most) * high, 1)
    for (let x = 1, i = 0; x < w; x += step, i++) {
      const rough = 0.93 + 0.11 * noise(i, 4) + 0.05 * Math.sin(i * 0.8)
      const all = at(x, true) * rough
      const front = at(x, false) * rough
      for (let y = 0; y < all; y += step) {
        const cal = y < front
        const near = 1 - ((cal ? front : all) - y) / Math.max(20, cal ? front : all)
        if (noise(i, Math.round(y)) > (cal ? 0.62 : 0.3) + near * 0.5) continue
        g.globalAlpha = 0.35 + 0.65 * near ** 2
        g.fillStyle = of(cal ? 'am' : 'hi')
        dot(g, x + (noise(i, y + 9) - 0.5) * 1.6, foot - y, cal ? 2 : 1.5)
      }
    }
  })

/** Tokens a day as columns of dots, the picked day bright. */
export const columns = (values: number[], picked: number): Draw =>
  paint((g, w, h, _t, of) => {
    const cw = w / Math.max(1, values.length)
    const most = Math.max(...values, 0.1)
    values.forEach((v, i) => {
      g.fillStyle = of(i === picked ? 'go' : 'am')
      for (let y = 0; y < Math.max(4, (v / most) * (h - 3)); y += 4)
        for (let x = 0; x < Math.max(3, cw - 5); x += 4) {
          g.globalAlpha = i === picked ? 1 : 0.4 + 0.5 * (y / h)
          dot(g, i * cw + x + 2, h - 2 - y, 2.2)
        }
    })
  })

export const stars: Draw = paint((g, w, h, t, of) => {
  for (let i = 0; i < (w * h) / 4200; i++) {
    const [x, y, s] = [noise(i, 1) * w, noise(i, 2) * h, noise(i, 3)]
    const on = Math.sin(t * (0.5 + s * 1.7) + i * 2.1)
    g.globalAlpha = 0.28 + 0.72 * Math.max(0, on) ** 2 * (0.45 + s * 0.65)
    g.fillStyle = of(s > 0.86 ? 'am' : s > 0.78 ? 'key' : 'hi')
    dot(g, x, y, s > 0.9 ? 2.8 : 1.9)
    if (s > 0.93 && on > 0.4) {
      g.globalAlpha *= 0.55
      g.fillRect(x - 6, y - 0.5, 12, 1)
      g.fillRect(x - 0.5, y - 6, 1, 12)
    }
  }
})

// ---- where the Sun and the Moon are. `d` counts days from noon UTC on 1 January 2000; both are good to about half a degree.

export const daysSince2000 = (ms: number) => (ms - Date.UTC(2000, 0, 1, 12)) / 864e5
/** The Sun's longitude, in degrees along the ecliptic. */
export function sunLon(d: number): number {
  const m = wrap(357.529 + 0.98560028 * d) * R
  return wrap(280.459 + 0.98564736 * d + 1.915 * Math.sin(m) + 0.02 * Math.sin(2 * m))
}
export function moonAt(d: number): { lon: number; lat: number } {
  const [m, f, e, s] = [134.963 + 13.064993 * d, 93.272 + 13.22935 * d, 297.85 + 12.190749 * d, 357.529 + 0.98560028 * d].map((x) => x * R)
  const lon = 218.316 + 13.176396 * d + 6.289 * Math.sin(m) + 1.274 * Math.sin(2 * e - m) + 0.658 * Math.sin(2 * e) + 0.214 * Math.sin(2 * m) - 0.186 * Math.sin(s)
  return { lon: wrap(lon), lat: 5.128 * Math.sin(f) }
}

/** Earth turns once a day, the Moon goes round in 27 days and the Sun in a year, from where they are now. A day takes 8 seconds. */
export const earth = (now: number): Draw => {
  const d0 = daysSince2000(now)
  return paint((g, w, h, t, of) => {
    const d = d0 + t / 8
    const [cx, cy, tilt] = [w / 2, h / 2 - 2, 0.32]
    const r = Math.min(h * 0.33, w * 0.2)
    if (r < 12) return
    const rs = Math.min(w / 2 - 14, (h / 2 - 12) / tilt)
    const rm = Math.max(r * 1.45, rs * 0.66)
    const from = (sunLon(d0) + 52) * R
    const up = Math.asin(tilt)
    // Ecliptic to screen: right, up, and toward the eye.
    const cam = (x: number, y: number, z: number): [number, number, number] => {
      const [a, b] = [-x * Math.sin(from) + y * Math.cos(from), x * Math.cos(from) + y * Math.sin(from)]
      return [a, z * Math.cos(up) - b * Math.sin(up), z * Math.sin(up) + b * Math.cos(up)]
    }
    const ls = sunLon(d) * R
    const m = moonAt(d)
    const s = cam(Math.cos(ls), Math.sin(ls), 0)
    const mo = cam(Math.cos(m.lon * R) * Math.cos(m.lat * R), Math.sin(m.lon * R) * Math.cos(m.lat * R), Math.sin(m.lat * R))
    g.fillStyle = of('line2')
    for (const [q, n] of [[rs, 150], [rm, 90]] as const)
      for (let k = 0; k < n; k++) {
        const p = cam(Math.cos((k / n) * 2 * Math.PI), Math.sin((k / n) * 2 * Math.PI), 0)
        if (p[2] >= 0 || Math.hypot(p[0] * q, p[1] * q) >= r) dot(g, cx + p[0] * q, cy - p[1] * q, 1.2)
      }
    const ball = (x0: number, y0: number, q: number, step: number, f: (x: number, y: number, z: number) => [color: string, alpha: number, size: number]) => {
      for (let y = -q, j = 0; y <= q; y += step, j++)
        for (let x = -q + ((j % 2) * step) / 2; x <= q; x += step) {
          const [u, v] = [x / q, -y / q]
          const k = u * u + v * v
          if (k > 1) continue
          const [color, alpha, size] = f(u, v, Math.sqrt(1 - k))
          g.fillStyle = of(color)
          g.globalAlpha = alpha
          dot(g, x0 + x, y0 + y, step * size)
        }
      g.globalAlpha = 1
    }
    const drawSun = () => ball(cx + s[0] * rs, cy - s[1] * rs, r * 0.27, 2.6, () => ['am', 1, 0.8])
    const drawMoon = () => {
      const [x0, y0] = [cx + mo[0] * rm, cy - mo[1] * rm]
      g.fillStyle = of('bg')
      g.beginPath()
      g.arc(x0, y0, r * 0.24 + 1, 0, 7)
      g.fill()
      ball(x0, y0, r * 0.24, 2.3, (x, y, z) => (x * s[0] + y * s[1] + z * s[2] > 0 ? ['hi', 0.95, 0.78] : ['dim', 0.6, 0.4]))
    }
    if (s[2] < 0) drawSun()
    if (mo[2] < 0) drawMoon()
    const eps = 23.4393 * R
    const spin = wrap(280.46061837 + 360.98564736629 * d)
    ball(cx, cy, r, 3, (x, y, z) => {
      // Back from the screen to the ecliptic, then to the equator, then to a place on Earth.
      const [b, ez] = [-y * Math.sin(up) + z * Math.cos(up), y * Math.cos(up) + z * Math.sin(up)]
      const [ex, ey] = [-x * Math.sin(from) + b * Math.cos(from), x * Math.cos(from) + b * Math.sin(from)]
      const [qy, qz] = [ey * Math.cos(eps) - ez * Math.sin(eps), ey * Math.sin(eps) + ez * Math.cos(eps)]
      const lat = Math.asin(Math.max(-1, Math.min(1, qz))) / R
      const lon = wrap(Math.atan2(qy, ex) / R - spin)
      const col = Math.floor(wrap(lon + 180) / 3) % 120
      const row = Math.min(59, Math.floor((90 - lat) / 3))
      const land = (parseInt(LAND[row][col >> 2], 16) >> (3 - (col & 3))) & 1
      const day = Math.max(0, Math.min(1, (x * s[0] + y * s[1] + z * s[2]) * 3 + 0.25))
      return land ? [day > 0.05 ? 'hi' : 'dim', 0.3 + 0.7 * day, day > 0.05 ? 0.78 : 0.45] : ['key', 0.16 + 0.5 * day, 0.42]
    })
    if (mo[2] >= 0) drawMoon()
    if (s[2] >= 0) drawSun()
  })
}
