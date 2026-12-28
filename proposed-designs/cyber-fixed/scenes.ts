// The pictures of the fixed Cyber design, in characters. The Solar System, Earth and the Moon stand where they really are at a
// given time: planets from JPL's approximate elements (good to a small part of a degree for 1800 to 2050), the Moon from the main
// terms of its longitude, Earth's turn from sidereal time. Only distances and sizes are squeezed, so all fit.
import { LAND } from './land'
import { SCENES, type Scene } from '../../frontend/src/gallery/variants/cyber-code/ascii'
import { sunFrame, WIDE } from '../../frontend/src/gallery/variants/cyber-code/sunrise'
import { EVENTS, NOW } from '../../frontend/src/gallery/sample'

export type G = CanvasRenderingContext2D
export type Of = (v: string) => string
export type Pic = { name: string; what: string; ms: number; draw: (g: G, w: number, h: number, t: number, of: Of) => void }

const R = Math.PI / 180
const wrap = (a: number) => ((a % 360) + 360) % 360
export const noise = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
/** Days since J2000 at the moment the sample day shows: 14 December 2026, 5:20 PM in New Jersey. */
export const DAY0 = (Date.UTC(2026, 11, 14, 22, 20) - Date.UTC(2000, 0, 1, 12)) / 864e5

// ---- the sky
type El = [name: string, a: number, e: number, L: number, w: number, n: number, ch: string, ink: string]
/** Semi-major axis (AU), eccentricity, mean longitude, longitude of perihelion, degrees a century. */
export const PLANETS: El[] = [
  ['Mercury', 0.38709927, 0.20563593, 252.2503235, 77.45779628, 149472.67411175, '•', '--com'],
  ['Venus', 0.72333566, 0.00677672, 181.9790995, 131.60246718, 58517.81538729, '●', '--fg'],
  ['Earth', 1.00000261, 0.01671123, 100.46457166, 102.93768193, 35999.37244981, '●', '--key'],
  ['Mars', 1.52371034, 0.0933941, -4.55343205, -23.94362959, 19140.30268499, '•', '--realtorch'],
  ['Jupiter', 5.202887, 0.04838624, 34.39644051, 14.72847983, 3034.74612775, '⬤', '--sunTop'],
  ['Saturn', 9.53667594, 0.05386179, 49.95424423, 92.59887831, 1222.49362201, '⬤', '--fg'],
  ['Uranus', 19.18916464, 0.04725744, 313.23810451, 170.9542763, 428.48202785, '●', '--key'],
  ['Neptune', 30.06992276, 0.00859048, -55.12002969, 44.96476227, 218.45945325, '●', '--academic'],
]
/** True longitude (degrees) and distance (AU) from the Sun. */
export function helio([, a, e, L, w, n]: El, d: number): [number, number] {
  const M = wrap(L + (n * d) / 36525 - w) * R
  let E = M
  for (let i = 0; i < 6; i++) E = M + e * Math.sin(E)
  const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))
  return [wrap(v / R + w), a * (1 - e * Math.cos(E))]
}
export const sunLon = (d: number) => wrap(helio(PLANETS[2], d)[0] + 180)
export function moonAt(d: number) {
  const [M, F, D, Ms] = [134.963 + 13.064993 * d, 93.272 + 13.22935 * d, 297.85 + 12.190749 * d, 357.529 + 0.98560028 * d].map((x) => x * R)
  return { lon: wrap(218.316 + 13.176396 * d + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms)), lat: 5.128 * Math.sin(F) }
}
export function phase(d: number) {
  const age = wrap(moonAt(d).lon - sunLon(d))
  const lit = (1 - Math.cos(age * R)) / 2
  const name = age < 7 || age > 353 ? 'New moon' : age < 83 ? 'Waxing crescent' : age < 97 ? 'First quarter' : age < 173 ? 'Waxing gibbous' : age < 187 ? 'Full moon' : age < 263 ? 'Waning gibbous' : age < 277 ? 'Last quarter' : 'Waning crescent'
  return { age, lit, name }
}

const FONT = "'JetBrains Mono', monospace"
const type = (g: G, px: number, bold = false) => { g.font = `${bold ? 700 : 400} ${px}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center' }
const put = (g: G, ch: string, x: number, y: number, c: string, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillText(ch, x, y) }
function stars(g: G, w: number, h: number, t: number, of: Of, n = 0.004) {
  type(g, 10)
  const [cw, ch] = [8, 13]
  for (let y = 0; y * ch < h; y++) for (let x = 0; x * cw < w; x++) {
    const s = noise(x + 3, y + 11)
    if (s < n) put(g, noise(x, y) > 0.7 ? '+' : '·', x * cw + 4, y * ch + 6, of(noise(y, x) > 0.8 ? '--academic' : '--com'), 0.45 + 0.4 * Math.sin(t * (0.4 + s * 90) + x))
  }
}
/** A ball in characters. `at` gets the point of the unit ball (x right, y up, z to the viewer) and its light. */
function ball(g: G, cx: number, cy: number, r: number, cw: number, ch: number, at: (x: number, y: number, z: number) => [string, string, number] | null) {
  type(g, ch * 1.06, true)
  for (let y = -Math.ceil(r / ch); y <= r / ch; y++) for (let x = -Math.ceil(r / cw); x <= r / cw; x++) {
    const [u, v] = [(x * cw) / r, (-y * ch) / r]
    const q = u * u + v * v
    if (q > 1) continue
    const c = at(u, v, Math.sqrt(1 - q))
    if (c) put(g, c[0], cx + x * cw, cy + y * ch, c[1], c[2])
  }
  g.globalAlpha = 1
}
function sunBall(g: G, cx: number, cy: number, r: number, t: number, of: Of, cw = 5, ch = 8) {
  const glow = g.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 2.4)
  glow.addColorStop(0, `color-mix(in srgb, ${of('--sunOn')} 34%, transparent)`); glow.addColorStop(1, 'transparent')
  g.fillStyle = glow; g.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8)
  ball(g, cx, cy, r, cw, ch, (x, y, z) => { const l = Math.sin(x * 5 + y * 7 - t * 1.4) + Math.sin(y * 9 + t) * 0.5; return [l > 0.9 ? '▒' : l > 0.3 ? '▓' : '█', of(z < 0.35 ? '--sunTop' : '--sunOn'), 1] })
}

const inChars = (scene: Scene, least = 5): Pic['draw'] => (g, w, h, t, of) => {
  const [cols, rows] = [Math.ceil(w / 7.8), Math.floor(h / 14)]
  if (rows < least) return
  g.font = `400 13px ${FONT}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'
  const top = h - rows * 14 + 11
  for (const l of scene(cols, rows, t)) { g.fillStyle = of(`--${l.ink}`); g.globalAlpha = l.dim ?? 1; l.rows.forEach((s, y) => s.trim() && g.fillText(s, 0, top + y * 14)) }
  g.globalAlpha = 1
}

export const SPEED = { solar: 6, earth: 1 / 6 }
export const PICS: Record<string, Pic> = {
  sunset: { name: 'Sun over water', what: 'The one Cyber + code has now.', ms: 160, draw: inChars(SCENES.tide) },
  solar: {
    name: 'Solar system', what: 'All eight planets where they really are on the day shown, going round the Sun at their real speeds against each other: Mercury takes 88 days, Neptune 165 years. Here six days pass in a second.', ms: 90,
    draw(g, w, h, t, of) {
      const d = DAY0 + t * SPEED.solar
      stars(g, w, h, t, of)
      // A flat system seen from a little above fits a wide box; a tall one is seen from straight above.
      const tilt = Math.max(0.34, Math.min(1, (h / w) * 1.05))
      const [cx, cy] = [w / 2, h / 2]
      const full = Math.min(w / 2 - 34, (h / 2 - 12) / tilt)
      const far = (au: number) => full * (0.13 + 0.87 * (Math.log(au / 0.3) / Math.log(30.4 / 0.3)))
      const spot = (el: El, day: number): [number, number] => { const [lon, au] = helio(el, day); const r = far(au); return [cx + r * Math.cos(lon * R), cy - r * Math.sin(lon * R) * tilt] }
      type(g, 9)
      for (const el of PLANETS) {
        const n = Math.max(26, Math.round(far(el[1]) / 2.4))
        for (let k = 0; k < n; k++) { const lon = (k / n) * 360; const r = far((el[1] * (1 - el[2] ** 2)) / (1 + el[2] * Math.cos((lon - el[4]) * R))); put(g, '·', cx + r * Math.cos(lon * R), cy - r * Math.sin(lon * R) * tilt, of('--sunLow'), 1) }
      }
      const seen = PLANETS.map((el) => ({ el, p: spot(el, d) })).sort((a, b) => a.p[1] - b.p[1])
      const R0 = Math.max(5, Math.min(15, full * 0.055))
      const one = ({ el, p: [x, y] }: (typeof seen)[number]) => {
        const i = PLANETS.indexOf(el)
        const s = [2.2, 3.2, 3.4, 2.7, 7.6, 6.4, 4.8, 4.7][i] * Math.max(0.75, Math.min(1.35, full / 260))
        const c = of(el[7])
        // Lit on the side that faces the Sun.
        const a = Math.atan2(cy - y, cx - x)
        g.globalAlpha = 1
        if (i === 5) { g.strokeStyle = of('--com'); g.lineWidth = 1.3; g.beginPath(); g.ellipse(x, y, s * 2.1, s * 0.62, -0.2, Math.PI, 2 * Math.PI); g.stroke() }
        g.fillStyle = `color-mix(in srgb, ${c} 38%, ${of('--bg')})`; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill()
        g.fillStyle = c; g.beginPath(); g.arc(x, y, s, a - Math.PI / 2, a + Math.PI / 2); g.fill()
        if (i === 4) { g.fillStyle = `color-mix(in srgb, ${of('--sunLow')} 80%, transparent)`; for (const q of [-0.36, 0.22]) g.fillRect(x - s * 0.9, y + s * q, s * 1.8, 1.4) }
        if (i === 5) { g.strokeStyle = of('--fg'); g.beginPath(); g.ellipse(x, y, s * 2.1, s * 0.62, -0.2, 0, Math.PI); g.stroke() }
        if (full > 190 && i > 1) { type(g, 10); g.textAlign = x > w - 80 ? 'right' : 'left'; put(g, el[0], x + (x > w - 80 ? -1 : 1) * (s + (i === 5 ? 10 : 5)), y - s - 3, of('--com')) }
      }
      seen.filter((s) => s.p[1] <= cy).forEach(one)
      sunBall(g, cx, cy, R0, t, of, 3, 5)
      seen.filter((s) => s.p[1] > cy).forEach(one)
      g.globalAlpha = 1
    },
  },
  earth: {
    name: 'Earth, Moon and Sun', what: 'Seen from Earth: it turns once a day, the Moon goes round in 27 days and the Sun once a year. The day side always faces the Sun, and the land is a real map. Here a day takes six seconds.', ms: 90,
    draw(g, w, h, t, of) {
      const d = DAY0 + t * SPEED.earth
      stars(g, w, h, t, of)
      const [cx, cy] = [w / 2, h / 2]
      const tilt = 0.36
      const r = Math.min(h * 0.3, w * 0.17, 110)
      const Rs = Math.min(w / 2 - 22, (h / 2 - 8) / tilt)
      const Rm = Math.max(r * 1.42, Rs * 0.62)
      // The viewer looks from this longitude, so that most of the day side shows, and from a little north.
      const from = (sunLon(DAY0) + 52) * R
      const up = Math.asin(tilt)
      const cam = (x: number, y: number, z: number): [number, number, number] => {
        const [a, b] = [-x * Math.sin(from) + y * Math.cos(from), x * Math.cos(from) + y * Math.sin(from)]
        return [a, z * Math.cos(up) - b * Math.sin(up), z * Math.sin(up) + b * Math.cos(up)]
      }
      const [ls, m] = [sunLon(d) * R, moonAt(d)]
      const sun = cam(Math.cos(ls), Math.sin(ls), 0)
      const moon = cam(Math.cos(m.lon * R) * Math.cos(m.lat * R), Math.sin(m.lon * R) * Math.cos(m.lat * R), Math.sin(m.lat * R))
      type(g, 9)
      for (const [rad, n, ink] of [[Rs, 120, '--line'], [Rm, 76, '--com']] as const) for (let k = 0; k < n; k++) {
        const p = cam(Math.cos((k / n) * 2 * Math.PI), Math.sin((k / n) * 2 * Math.PI), 0)
        if (p[2] < 0 && Math.hypot(p[0] * rad, p[1] * rad) < r) continue
        put(g, '·', cx + p[0] * rad, cy - p[1] * rad, of(ink), 0.8)
      }
      const small = Math.max(5, r * 0.27)
      const drawSun = () => sunBall(g, cx + sun[0] * Rs, cy - sun[1] * Rs, Math.max(8, r * 0.34), t, of, 4, 6.5)
      const drawMoon = () => ball(g, cx + moon[0] * Rm, cy - moon[1] * Rm, small, 3.6, 5.6, (x, y, z) => { const lit = x * sun[0] + y * sun[1] + z * sun[2]; return lit > 0 ? [noise(Math.round(x * 5), Math.round(y * 4)) > 0.7 ? '▒' : '█', of('--moon'), 0.55 + 0.45 * lit] : ['▒', of('--line'), 0.75] })
      if (sun[2] < 0) drawSun()
      if (moon[2] < 0) drawMoon()
      const eps = 23.4393 * R
      const spin = wrap(280.46061837 + 360.98564736629 * d)
      ball(g, cx, cy, r, r > 60 ? 5 : 4, r > 60 ? 8 : 6.4, (x, y, z) => {
        // Screen to ecliptic, to equator, to a place on the map.
        const b = -y * Math.sin(up) + z * Math.cos(up)
        const ez = y * Math.cos(up) + z * Math.sin(up)
        const [ex, ey] = [-x * Math.sin(from) + b * Math.cos(from), x * Math.cos(from) + b * Math.sin(from)]
        const [qy, qz] = [ey * Math.cos(eps) - ez * Math.sin(eps), ey * Math.sin(eps) + ez * Math.cos(eps)]
        const lat = Math.asin(Math.max(-1, Math.min(1, qz))) / R
        const lon = wrap(Math.atan2(qy, ex) / R - spin)
        const col = Math.floor(wrap(lon + 180) / 3)
        const row = Math.min(59, Math.floor((90 - lat) / 3))
        const land = (parseInt(LAND[row][col >> 2], 16) >> (3 - (col & 3))) & 1
        const sunny = x * sun[0] + y * sun[1] + z * sun[2]
        const day = Math.max(0, Math.min(1, sunny * 3.2 + 0.25))
        const ice = lat > 76 || lat < -66
        if (day <= 0.02) return land ? [':', of('--com'), 0.8] : ['·', of('--line'), 0.9]
        if (land) return [ice ? '█' : '▓', of(ice ? '--moon' : '--osd'), 0.3 + 0.7 * day]
        return [noise(row, col + Math.floor(t * 0.4)) > 0.6 ? '~' : '-', of('--key'), 0.28 + 0.62 * day]
      })
      if (moon[2] >= 0) drawMoon()
      if (sun[2] >= 0) drawSun()
      if (h > 150) {
        type(g, 10)
        const tag = (s: string, x: number, y: number) => { g.textAlign = x > w - 40 ? 'right' : x < 40 ? 'left' : 'center'; put(g, s, x, Math.min(h - 6, y), of('--com')) }
        tag('Moon', cx + moon[0] * Rm, cy - moon[1] * Rm + small + 9); tag('Sun', cx + sun[0] * Rs, cy - sun[1] * Rs + Math.max(8, r * 0.34) + 10)
      }
      g.globalAlpha = 1
    },
  },
  moon: {
    name: 'The Moon tonight', what: 'Lit as much as the real Moon is on the day shown.', ms: 400,
    draw(g, w, h, t, of) {
      stars(g, w, h, t, of, 0.007)
      const { age } = phase(DAY0)
      const r = Math.min(h * 0.44, w * 0.3)
      const s = [Math.sin(age * R), 0, -Math.cos(age * R)]
      // The big dark seas, roughly where they are.
      const seas = [[-0.35, 0.45, 0.34], [0.22, 0.42, 0.22], [0.38, 0.12, 0.25], [0.68, 0.24, 0.13], [-0.62, 0.05, 0.3], [-0.2, -0.32, 0.22], [0.62, -0.1, 0.16]]
      ball(g, w / 2, h / 2, r, 5, 8, (x, y, z) => {
        const lit = x * s[0] + z * s[2]
        const sea = seas.some(([a, b, q]) => Math.hypot(x - a, y - b) < q + noise(Math.round(x * 9), Math.round(y * 9)) * 0.07)
        if (lit < 0) return ['·', of('--com'), 0.55]
        return [sea ? '▒' : noise(Math.round(x * 12), Math.round(y * 10)) > 0.86 ? '▓' : '█', of('--moon'), 0.5 + 0.5 * Math.min(1, lit * 2)]
      })
    },
  },
  galaxy: {
    name: 'Spiral galaxy', what: 'Two arms that turn slowly, the middle faster than the rim.', ms: 110,
    draw(g, w, h, t, of) {
      stars(g, w, h, t, of)
      const [cx, cy, tilt] = [w / 2, h / 2, Math.max(0.36, Math.min(0.8, h / w))]
      const full = Math.min(w / 2 - 8, (h / 2 - 6) / tilt)
      type(g, 11)
      const n = Math.min(1500, Math.round(full * 5))
      for (let i = 0; i < n; i++) {
        const u = noise(i, 1) ** 0.8
        const arm = i % 2 ? Math.PI : 0
        const loose = (noise(i, 2) + noise(i, 3) - 1) * (0.5 + 0.5 * (1 - u))
        const a = arm + Math.log(u * 9 + 0.6) * 2.5 + loose - t * (0.05 + 0.03 / (u + 0.25)) * 1.2
        const [x, y] = [cx + full * u * Math.cos(a), cy + full * u * Math.sin(a) * tilt]
        const k = noise(i, 5)
        put(g, k > 0.93 ? '*' : k > 0.55 ? '+' : '·', x, y, of(u < 0.16 ? '--sunOn' : k > 0.9 ? '--moon' : u < 0.45 ? '--internships' : k > 0.5 ? '--academic' : '--key'), 0.35 + 0.65 * noise(i, 6))
      }
      sunBall(g, cx, cy, Math.max(5, full * 0.06), t, of, 3, 5)
      g.globalAlpha = 1
    },
  },
  drive: { name: 'Night drive', what: 'The car and the city from Cyber + code.', ms: 160, draw: inChars(SCENES.drive, 9) },
}

/** The day as a sun, from Cyber + code's Map. */
export const daySun: Pic['draw'] = (g, w, h, t, of) => {
  const f = sunFrame(t, NOW.hour, EVENTS)
  const n = f.past.length + f.water.length
  const px = Math.min(13, w / WIDE / 0.6, h / n / 1.08)
  g.font = `400 ${px}px ${FONT}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'
  const x = (w - WIDE * px * 0.6) / 2
  const line = (rows: string[], c: string, from = 0) => { g.fillStyle = of(c); rows.forEach((s, i) => g.fillText(s, x, (i + 1 + from) * px * 1.08)) }
  line(f.ahead, '--gut'); line(f.past, '--sunTop'); line(f.event, '--sunOn'); line(f.corona, '--academic'); line(f.water, '--key', f.past.length)
}
