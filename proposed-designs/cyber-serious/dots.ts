// Everything drawn is dots, and nearly every dot is data: the day as a sun, the week as a ridge, tokens, and Earth with the Moon and Sun.
import { LAND } from './land'
import { EVENTS, NOW, TODOS, TOKENS_14D, WEEK } from '../../frontend/src/gallery/sample'
export type G = CanvasRenderingContext2D
export type Of = (v: string) => string
export type Draw = (g: G, w: number, h: number, t: number, of: Of) => void
const R = Math.PI / 180
const wrap = (a: number) => ((a % 360) + 360) % 360
export const noise = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
const dot = (g: G, x: number, y: number, s: number) => g.fillRect(x - s / 2, y - s / 2, s, s)
const DAY0 = (Date.UTC(2026, 11, 14, 22, 20) - Date.UTC(2000, 0, 1, 12)) / 864e5
const sunLon = (d: number) => { const M = wrap(357.529 + 0.98560028 * d) * R; return wrap(280.459 + 0.98564736 * d + 1.915 * Math.sin(M) + 0.02 * Math.sin(2 * M)) }
function moonAt(d: number) {
  const [M, F, D, Ms] = [134.963 + 13.064993 * d, 93.272 + 13.22935 * d, 297.85 + 12.190749 * d, 357.529 + 0.98560028 * d].map((x) => x * R)
  return { lon: wrap(218.316 + 13.176396 * d + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms)), lat: 5.128 * Math.sin(F) }
}

/** The day, 8 AM at the top and 10 PM at the water: an hour is a band, solid once it is over, brighter where an event is. */
export const sun: Draw = (g, w, h, t, of) => {
  const water = h * 0.2
  const r = Math.min((h - water) / 1.86, w * 0.36)
  const cx = w * 0.56, top = 3, foot = top + r * 1.8
  const step = r / 30
  const hour = (y: number) => 8 + ((y - top) / (foot - top)) * 14
  g.font = "11px 'B612 Mono', monospace"; g.textBaseline = 'middle'; g.textAlign = 'right'
  for (const [q, s] of [[8, '8 AM'], [12, 'noon'], [22, '10 PM']] as const) { const y = top + ((q - 8) / 14) * (foot - top); g.fillStyle = of('--dim'); g.fillText(s, 44, Math.max(7, y)); g.fillStyle = of('--line2'); for (let x = 52; x < cx - r - 4; x += 5) dot(g, x, Math.max(7, y), 1) }
  for (let j = 0, y = top + step; y < foot; y += step, j++) {
    const half = Math.sqrt(Math.max(0, r * r - (y - (top + r)) ** 2))
    const q = hour(y); const past = q <= NOW.hour
    const ev = EVENTS.find((e) => q >= e.start && q < e.end)
    // Under the middle, gaps open between the bands, wider toward the water.
    const band = ((q - 15) % 1.4) / 1.4
    if (q > 15 && band < 0.12 + (q - 15) * 0.055) continue
    for (let x = cx - half + ((j % 2) * step) / 2; x < cx + half; x += step) {
      const edge = 1 - Math.abs(x - cx) / half
      const k = noise(Math.round(x * 3), j)
      if (!ev && k > (past ? 0.5 + edge * 0.5 : 0.36)) continue
      g.globalAlpha = ev ? 1 : past ? 0.5 + 0.4 * Math.sin(j * 0.2 + x * 0.03 + t * 0.5) ** 2 : 0.75
      g.fillStyle = ev ? (past ? of('--hi') : of('--go')) : past ? of('--am') : of('--line2')
      dot(g, x, y, past || ev ? step * 0.66 : step * 0.42)
    }
  }
  const ny = top + ((NOW.hour - 8) / 14) * (foot - top)
  g.globalAlpha = 1; g.fillStyle = of('--hi'); g.fillRect(52, ny, w - 52, 1); g.textAlign = 'right'; g.fillText('now', 44, ny)
  // Water: rows of dots that drift, lit under the sun.
  for (let i = 0, y = foot + 5; y < h - 2; y += 4 + i * 0.35, i++) for (let x = (i % 2) * 3; x < w; x += 6) {
    const wave = Math.sin(x * 0.045 + i * 1.9 + t * (0.5 + i * 0.05)) + Math.sin(x * 0.11 - t * 0.7 + i)
    if (wave < -0.1) continue
    const lit = Math.abs(x - cx) < r * (0.9 - i * 0.05)
    g.fillStyle = of(lit ? '--am' : '--key'); g.globalAlpha = (lit ? 1 : 0.7) * (1 - i * 0.05)
    dot(g, x, y + wave, 2)
  }
  g.globalAlpha = 1
}

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const len = (s: string) => (s.endsWith('m') ? +s.slice(0, -1) / 60 : +s.slice(0, -1))
const todoDay = (t: (typeof TODOS)[number]) => (/Late|Today/.test(t.when) ? 0 : DAYS.indexOf(t.when))
/** Hours a day: what the calendar has, and to dos due that day. */
export const LOAD = DAYS.map((_, i) => ({ ev: WEEK.filter((e) => e.day === i && e.kind === 'event').reduce((n, e) => n + e.end - e.start, 0), td: TODOS.filter((t) => !t.done && todoDay(t) === i).reduce((n, t) => n + len(t.length), 0), dead: WEEK.filter((e) => e.day === i && e.kind === 'deadline').length }))
const TOP = Math.max(...LOAD.map((d) => d.ev + d.td))
/** The week as a ridge of dots. A day is one peak, as high as its hours; the bright front part is the calendar, the rest to dos. */
export const ridge: Draw = (g, w, h, _t, of) => {
  const foot = h - 2, step = 3.2, high = h - 16
  const at = (x: number, k: 'ev' | 'all') => { let n = 0; LOAD.forEach((d, i) => { const c = ((i + 0.5) / 7) * w; const s = (w / 7) * 0.27; const v = k === 'ev' ? d.ev : d.ev + d.td; n = Math.max(n, v * Math.exp(-(((x - c) / s) ** 2) / 2)) }); return (n / TOP) * high }
  g.fillStyle = of('--line2'); for (let k = 1; k <= Math.floor(TOP); k += 1) for (let x = 0; x < w; x += 7) { g.globalAlpha = 0.8; dot(g, x, foot - (k / TOP) * high, 1) }
  for (let x = 1, i = 0; x < w; x += step, i++) {
    const rough = 0.93 + 0.11 * noise(i, 4) + 0.05 * Math.sin(i * 0.8)
    const all = at(x, 'all') * rough, ev = at(x, 'ev') * rough
    for (let y = 0; y < all; y += step) {
      const front = y < ev
      const near = 1 - ((front ? ev : all) - y) / Math.max(20, front ? ev : all)
      if (noise(i, Math.round(y)) > (front ? 0.62 : 0.3) + near * 0.5) continue
      g.globalAlpha = 0.35 + 0.65 * near ** 2
      g.fillStyle = of(front ? '--am' : '--hi')
      dot(g, x + (noise(i, y + 9) - 0.5) * 1.6, foot - y, front ? 2 : 1.5)
    }
  }
  g.globalAlpha = 1
}
export const tokens: Draw = (g, w, h, _t, of) => {
  const n = TOKENS_14D.length, cw = w / n, m = Math.max(...TOKENS_14D)
  TOKENS_14D.forEach((v, i) => { g.fillStyle = of(i === n - 1 ? '--go' : '--am'); for (let y = 0; y < (v / m) * (h - 3); y += 4) for (let x = 0; x < cw - 5; x += 4) { g.globalAlpha = i === n - 1 ? 1 : 0.4 + 0.5 * (y / h); dot(g, i * cw + x + 2, h - 2 - y, 2.2) } })
  g.globalAlpha = 1
}
export const stars: Draw = (g, w, h, t, of) => {
  for (let i = 0; i < (w * h) / 4200; i++) {
    const [x, y, s] = [noise(i, 1) * w, noise(i, 2) * h, noise(i, 3)]
    const on = Math.sin(t * (0.5 + s * 1.7) + i * 2.1)
    g.globalAlpha = 0.28 + 0.72 * Math.max(0, on) ** 2 * (0.45 + s * 0.65)
    g.fillStyle = of(s > 0.86 ? '--am' : s > 0.78 ? '--key' : '--hi')
    const q = s > 0.9 ? 2.8 : 1.9
    dot(g, x, y, q)
    if (s > 0.93 && on > 0.4) { g.globalAlpha *= 0.55; g.fillRect(x - 6, y - 0.5, 12, 1); g.fillRect(x - 0.5, y - 6, 1, 12) }
  }
  g.globalAlpha = 1
}
/** Earth turns once a day, the Moon goes round in 27 days, the Sun once a year; all where they are on the sample day. A day takes 8 seconds. */
export const earth: Draw = (g, w, h, t, of) => {
  const d = DAY0 + t / 8, cx = w / 2, cy = h / 2 - 2, tilt = 0.32
  const r = Math.min(h * 0.33, w * 0.2), Rs = Math.min(w / 2 - 14, (h / 2 - 12) / tilt), Rm = Math.max(r * 1.45, Rs * 0.66)
  const from = (sunLon(DAY0) + 52) * R, up = Math.asin(tilt)
  const cam = (x: number, y: number, z: number): [number, number, number] => { const [a, b] = [-x * Math.sin(from) + y * Math.cos(from), x * Math.cos(from) + y * Math.sin(from)]; return [a, z * Math.cos(up) - b * Math.sin(up), z * Math.sin(up) + b * Math.cos(up)] }
  const ls = sunLon(d) * R, m = moonAt(d)
  const s = cam(Math.cos(ls), Math.sin(ls), 0), mo = cam(Math.cos(m.lon * R) * Math.cos(m.lat * R), Math.sin(m.lon * R) * Math.cos(m.lat * R), Math.sin(m.lat * R))
  for (const [q, n] of [[Rs, 150], [Rm, 90]] as const) for (let k = 0; k < n; k++) { const p = cam(Math.cos((k / n) * 2 * Math.PI), Math.sin((k / n) * 2 * Math.PI), 0); if (p[2] < 0 && Math.hypot(p[0] * q, p[1] * q) < r) continue; g.fillStyle = of('--line2'); dot(g, cx + p[0] * q, cy - p[1] * q, 1.2) }
  const ball = (x0: number, y0: number, q: number, step: number, f: (x: number, y: number, z: number) => [string, number, number] | null) => { for (let y = -q, j = 0; y <= q; y += step, j++) for (let x = -q + ((j % 2) * step) / 2; x <= q; x += step) { const [u, v] = [x / q, -y / q]; const k = u * u + v * v; if (k > 1) continue; const c = f(u, v, Math.sqrt(1 - k)); if (c) { g.fillStyle = c[0]; g.globalAlpha = c[1]; dot(g, x0 + x, y0 + y, step * c[2]) } } g.globalAlpha = 1 }
  const drawSun = () => ball(cx + s[0] * Rs, cy - s[1] * Rs, r * 0.27, 2.6, () => [of('--am'), 1, 0.8])
  const drawMoon = () => { g.fillStyle = of('--bg'); g.beginPath(); g.arc(cx + mo[0] * Rm, cy - mo[1] * Rm, r * 0.24 + 1, 0, 7); g.fill(); ball(cx + mo[0] * Rm, cy - mo[1] * Rm, r * 0.24, 2.3, (x, y, z) => (x * s[0] + y * s[1] + z * s[2] > 0 ? [of('--hi'), 0.95, 0.78] : [of('--dim'), 0.6, 0.4])) }
  if (s[2] < 0) drawSun(); if (mo[2] < 0) drawMoon()
  const eps = 23.4393 * R, spin = wrap(280.46061837 + 360.98564736629 * d)
  ball(cx, cy, r, 3, (x, y, z) => {
    const b = -y * Math.sin(up) + z * Math.cos(up), ez = y * Math.cos(up) + z * Math.sin(up)
    const [ex, ey] = [-x * Math.sin(from) + b * Math.cos(from), x * Math.cos(from) + b * Math.sin(from)]
    const [qy, qz] = [ey * Math.cos(eps) - ez * Math.sin(eps), ey * Math.sin(eps) + ez * Math.cos(eps)]
    const lat = Math.asin(Math.max(-1, Math.min(1, qz))) / R, lon = wrap(Math.atan2(qy, ex) / R - spin)
    const col = Math.floor(wrap(lon + 180) / 3), row = Math.min(59, Math.floor((90 - lat) / 3))
    const land = (parseInt(LAND[row][col >> 2], 16) >> (3 - (col & 3))) & 1
    const day = Math.max(0, Math.min(1, (x * s[0] + y * s[1] + z * s[2]) * 3 + 0.25))
    return land ? [of(day > 0.05 ? '--hi' : '--dim'), 0.3 + 0.7 * day, day > 0.05 ? 0.78 : 0.45] : [of('--key'), 0.16 + 0.5 * day, 0.42]
  })
  if (mo[2] >= 0) drawMoon(); if (s[2] >= 0) drawSun()
}
export const DRAW: Record<string, [Draw, number]> = { sun: [sun, 120], ridge: [ridge, 1e9], tokens: [tokens, 1e9], stars: [stars, 90], earth: [earth, 90] }
