// The Map's buildings seen flat from the front (0.19), for the day strip: the same twenty kits of modules (designs.ts), drawn
// on a canvas. A row of them is an event, as wide as the event is long; the ones behind are the rest of the city.

import type { Draw } from '../../kit/motion'
import { noise } from './cityDetail'
import { DESIGNS, raise } from './designs'
import { lit as roomLight } from './Life'

type G = CanvasRenderingContext2D
export type Coat = { bg: string; wall: string; edge: string; line: string; warm: string; cool: string; band: string; core: string; /** How many rooms are lit, 0 to 1. */ rooms: number; bands: boolean }

/** One building standing on `foot`, `w` px wide and `z` px high. `t`: seconds, for rooms that go on and off. */
export function elevation(g: G, look: number, x: number, foot: number, w: number, z: number, seed: number, c: Coat, t = 0) {
  const { mods, masts } = raise({ design: look, copy: seed % 3 }, 1, 1, z, w, seed)
  const wide = (m: (typeof mods)[number]) => (m.n === 4 ? Math.abs(Math.cos(m.turn)) * m.w + Math.abs(Math.sin(m.turn)) * m.d : m.w) * w
  // From the ground up, and what stands in front last.
  const list = [...mods].sort((a, b) => a.y - b.y || a.z0 - b.z0)
  g.lineJoin = 'miter'
  list.forEach((m, k) => {
    const [half, mid] = [wide(m) / 2, x + w / 2 + m.x * w]
    const [y0, y1] = [foot - m.z0, foot - m.z1]
    const top = half * m.top
    g.beginPath()
    g.moveTo(mid - half, y0)
    g.lineTo(mid - top, y1 + m.slant)
    g.lineTo(mid + top, y1)
    g.lineTo(mid + half, y0)
    g.closePath()
    const high = m.z1 - m.z0
    const light = m.skin === 'light'
    g.fillStyle = light && c.bands ? c.band : c.bg
    g.fill()
    if (!light) {
      g.fillStyle = c.wall
      g.fill()
    }
    g.strokeStyle = c.edge
    g.lineWidth = 1
    g.stroke()
    if (light || high < 5) return
    const [x0, x1] = [mid - Math.min(half, top) + 2, mid + Math.min(half, top) - 2]
    if (m.skin === 'grill') {
      g.strokeStyle = c.line
      g.beginPath()
      g.moveTo(x0, y0)
      g.lineTo(x1, y1 + 2)
      g.moveTo(x1, y0)
      g.lineTo(x0, y1 + 2)
      g.stroke()
      return
    }
    if (m.skin === 'fins') {
      g.strokeStyle = c.line
      g.beginPath()
      for (let q = x0 + 2; q < x1; q += 4) {
        g.moveTo(q, y0)
        g.lineTo(q, y1 + m.slant + 1)
      }
      g.stroke()
    }
    const [dx, dy, pw, ph] = m.skin === 'cells' ? [6, 6.5, 3.8, 3.4] : m.skin === 'shop' ? [5, 9, 3, Math.min(5, high - 2)] : [4, 4.6, 2, 2.2]
    for (let r = 0, y = y0 - ph - 1.4; y > y1 + m.slant + 1.2; y -= dy, r++)
      for (let q = x0 + 0.6, i = 0; q + pw < x1; q += dx, i++) {
        const roll = noise(seed + k * 7 + i, r * 3 + k)
        if (roll > c.rooms) continue
        const id = seed * 7 + k * 31 + r * 5 + i
        // One room in four has somebody who comes and goes.
        const on = t && id % 4 === 0 ? roomLight(t, id) : 1
        if (on < 0.05) continue
        g.globalAlpha = on
        g.fillStyle = roll < c.rooms * 0.66 ? c.warm : c.cool
        g.fillRect(q, y, pw, ph)
      }
    g.globalAlpha = 1
  })
  if (masts === 'none' || z < 22) return
  g.strokeStyle = c.edge
  g.beginPath()
  const up = Math.min(9, z * 0.18)
  g.moveTo(x + w / 2, foot - z)
  g.lineTo(x + w / 2, foot - z - up)
  if (masts !== 'spire') {
    g.moveTo(x + w * 0.36, foot - z)
    g.lineTo(x + w * 0.36, foot - z - up * 0.6)
  }
  g.stroke()
}

/** A still picture, drawn once and put back from its copy: changing pages must not draw a city again. */
const shelf = new Map<string, HTMLCanvasElement>()
function kept(g: G, w: number, h: number, key: string, draw: (g: G) => void) {
  const k = g.canvas?.width ? g.canvas.width / w : 0
  const copy = k ? document.createElement('canvas') : null
  const id = `${key} ${w} ${h} ${k}`
  let got = shelf.get(id)
  if (!got && copy) {
    ;[copy.width, copy.height] = [g.canvas.width, g.canvas.height]
    const on = copy.getContext('2d')
    if (on) {
      on.setTransform(g.getTransform())
      draw(on)
      got = copy
      if (shelf.size > 24) shelf.clear()
      shelf.set(id, got)
    }
  }
  if (got) g.drawImage(got, 0, 0, w, h)
  else draw(g)
}

const pick = (seed: number, i: number) => Math.floor(noise(seed + i * 5, 41) * DESIGNS.length) % DESIGNS.length
/** Two rows of the city behind the day, the far one paler. */
export const backCity = (seed: number): Draw => (g, w, h, _t, _ink, of) => {
  if (h < 34) return
  const [bg, line, mark, core] = [of('--bg'), of('--line'), of('--mark'), of('--core')]
  const neon = [of('--neon-0'), of('--neon-1'), of('--neon-2')]
  kept(g, w, h, `back ${seed} ${bg} ${line} ${mark} ${neon}`, (g) => {
    const sky = g.createLinearGradient(0, h, 0, 0)
    sky.addColorStop(0, `color-mix(in srgb, ${neon[0]} 22%, transparent)`)
    sky.addColorStop(1, 'transparent')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    for (const [row, low, high, share] of [[1, 0.3, 0.72, 34], [2, 0.18, 0.5, 62]] as const)
      for (let x = -6, i = 0; x < w; i++) {
        const bw = 17 + noise(i, seed + row) * 17
        const z = h * (low + noise(i + 7, seed + row) ** 1.5 * (high - low))
        const edge = `color-mix(in srgb, ${line} ${share}%, ${bg})`
        elevation(g, pick(seed + row * 9, i), x, h, bw, z, 100 * row + i, {
          bg, wall: `color-mix(in srgb, ${line} ${share / 9}%, ${bg})`, edge, line: `color-mix(in srgb, ${line} ${share / 2}%, ${bg})`,
          warm: `color-mix(in srgb, ${mark} ${share}%, ${bg})`, cool: `color-mix(in srgb, ${neon[1]} ${share}%, ${bg})`, band: `color-mix(in srgb, ${neon[i % 3]} ${share * 0.9}%, ${bg})`, core, rooms: row === 1 ? 0.1 : 0.2, bands: noise(i, 77) > 0.55,
        })
        x += bw + 1 + noise(i, seed + 5) * (row === 1 ? 2 : 12)
      }
  })
}

/** An event as its own buildings: lit while it is ahead or on, dark once it is over. `ink` is the event's color. */
export const eventCity = (seed: number, over: boolean): Draw => (g, w, h, t, ink, of) => {
  if (h < 12 || w < 4) return
  const [bg, line, mark, core] = [of('--bg'), of('--line'), of('--mark'), of('--core')]
  const n = Math.max(1, Math.round(w / 27))
  const each = w / n
  const coat: Coat = over
    ? { bg, wall: `color-mix(in srgb, ${line} 7%, ${bg})`, edge: `color-mix(in srgb, ${line} 92%, ${bg})`, line: `color-mix(in srgb, ${line} 45%, ${bg})`, warm: `color-mix(in srgb, ${line} 80%, ${bg})`, cool: line, band: `color-mix(in srgb, ${line} 60%, ${bg})`, core, rooms: 0.06, bands: true }
    : { bg, wall: `color-mix(in srgb, ${ink} 17%, ${bg})`, edge: ink, line: `color-mix(in srgb, ${ink} 45%, ${bg})`, warm: `color-mix(in srgb, ${mark} 84%, ${core})`, cool: `color-mix(in srgb, ${of('--neon-1')} 78%, ${core})`, band: `color-mix(in srgb, ${ink} 55%, ${core})`, core, rooms: 0.46, bands: true }
  const row = (g: G) => {
    for (let i = 0; i < n; i++) {
      // The first and the last are high, so the row shows where the event starts and ends.
      const end = i === 0 || i === n - 1
      const z = (h - 9) * (end ? 0.86 + noise(seed, i) * 0.14 : 0.5 + noise(seed + i, 3) * 0.42)
      elevation(g, (seed + i * 7) % DESIGNS.length, i * each + 0.6, h, each - 1.2, z, seed * 3 + i, coat, over ? 0 : t)
    }
  }
  if (over) kept(g, w, h, `event ${seed} ${bg} ${line}`, row)
  else row(g)
}
