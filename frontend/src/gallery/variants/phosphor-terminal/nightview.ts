// The city at night seen from the side, for every page but the Map (which has the real one): a street with neon signs,
// lit windows, traffic and rain. Pure drawing on a canvas; Night.tsx puts it on the page. What stands still is drawn
// once and kept, so a frame costs a copy, a few lights and the rain.
// The signs carry names it is given (the apps that are open now); everything else is weather.

import { createContext } from 'react'
import type { Ws } from '../../kit/hub'
import { noise } from './cityDetail'
import { signText } from './neon'

/** What the views show: whether at all, the rain, and the names on the signs. */
export const City = createContext<{ on: boolean; rain: boolean; names: string[] }>({ on: false, rain: false, names: [] })

/** The apps with an open window, once each, as they fit a sign. */
export function openApps(workspaces: Ws[]): string[] {
  const open = workspaces.flatMap((w) => w.windows).filter((w) => w.status === 'open')
  return [...new Set(open.map((w) => signText(w.app)).filter(Boolean))]
}

export type Ink = { bg: string; line: string; lit: string; core: string; neon: [string, string, string] }
type G = CanvasRenderingContext2D
type Sign = { text: string; x: number; y: number; w: number; h: number; size: number; tall: boolean; tone: number }
export type Scene = { signs: Sign[]; windows: [number, number, number][]; street: number }

const MONO = "'Share Tech Mono', ui-monospace, monospace"

/** Where the buildings and signs stand in a view this big. The same every time. `flat` has no street of its own: the
    houses stand on the bottom edge. */
export function layout(w: number, h: number, names: string[], seed = 1, flat = false): Scene & { far: number[][]; mid: number[][]; near: number[][] } {
  const street = flat ? h : h - Math.min(16, Math.max(6, h * 0.09))
  const row = (k: number, wide: [number, number], high: [number, number], gap: number) => {
    const out: number[][] = []
    for (let x = -8, i = 0; x < w; i++) {
      const bw = wide[0] + noise(i, seed + k) * (wide[1] - wide[0])
      const bh = street * (high[0] + noise(i, seed + k + 40) * (high[1] - high[0]))
      out.push([Math.round(x), Math.round(street - bh), Math.round(bw), Math.round(bh), i])
      x += bw + gap * noise(i, seed + k + 80)
    }
    return out
  }
  const far = row(1, [16, 38], [0.34, 0.8], 0)
  const mid = row(2, [24, 54], [0.2, 0.58], 9)
  const near: number[][] = []
  const signs: Sign[] = []
  // A sign needs its own front building; they are spread over the width with room between them.
  const count = Math.min(names.length, Math.max(1, Math.floor(w / 118)))
  const lot = w / count
  for (let i = 0; i < count; i++) {
    const text = names[(i + seed) % names.length]
    const roll = noise(i, seed + 7)
    const bw = Math.min(lot * 0.72, 50 + roll * 26)
    const bx = Math.round(lot * i + (lot - bw) * (0.25 + 0.5 * noise(i, seed + 9)))
    const tallRoom = street * 0.8
    const tall = text.length * 10 + 10 < tallRoom && (i + seed) % 2 === 0
    const size = tall ? Math.min(14, (tallRoom - 10) / text.length) : Math.min(15, (bw + 26) / (text.length * 0.62 + 1))
    const bh = tall ? Math.min(street - 6, text.length * size + 22) : street * (0.3 + 0.26 * roll)
    const top = Math.round(street - bh)
    near.push([bx, top, Math.round(bw), Math.round(bh), i + 90])
    signs.push(
      tall
        ? { text, x: bx + bw - 4, y: top + 7, w: size + 6, h: text.length * size + 8, size, tall, tone: (i + seed) % 3 }
        : { text, x: bx + bw / 2 - (text.length * 0.62 + 1) * size * 0.5, y: top - size * 1.5 - 5, w: (text.length * 0.62 + 1) * size, h: size * 1.5, size, tall, tone: (i + seed) % 3 },
    )
  }
  const windows: [number, number, number][] = []
  mid.forEach(([x, y, bw, bh, i]) => {
    for (let wy = y + 5; wy < street - 6; wy += 8) for (let wx = x + 4; wx < x + bw - 5; wx += 7) if (noise(wx + i, wy) > 0.94 && bh > 14) windows.push([wx, wy, Math.floor(noise(wy, wx) * 3)])
  })
  return { far, mid, near, signs, windows, street }
}

function glow(g: G, x: number, y: number, r: number, color: string, alpha: number) {
  const s = g.createRadialGradient(x, y, 0, x, y, r)
  s.addColorStop(0, color)
  s.addColorStop(1, 'transparent')
  g.globalAlpha = alpha
  g.fillStyle = s
  g.fillRect(x - r, y - r, r * 2, r * 2)
  g.globalAlpha = 1
}

function drawSign(g: G, s: Sign, ink: Ink, on: number) {
  const tone = ink.neon[s.tone]
  g.globalAlpha = 1
  g.fillStyle = ink.bg
  g.fillRect(s.x, s.y, s.w, s.h)
  if (on) {
    glow(g, s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * 0.95, tone, 0.3 * on)
    g.globalAlpha = 0.16 * on
    g.fillStyle = tone
    g.fillRect(s.x, s.y, s.w, s.h)
  }
  g.globalAlpha = on ? 1 : 0.25
  g.strokeStyle = tone
  g.lineWidth = 1.3
  g.strokeRect(s.x, s.y, s.w, s.h)
  g.font = `700 ${s.size}px ${MONO}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const put = () => {
    if (s.tall) [...s.text].forEach((ch, i) => g.fillText(ch, s.x + s.w / 2, s.y + 4 + s.size * (i + 0.5)))
    else g.fillText(s.text, s.x + s.w / 2, s.y + s.h / 2 + 0.5)
  }
  g.fillStyle = tone
  put()
  if (on) {
    // The tube's own light: white at the core, ink on paper.
    g.globalAlpha = 0.62 * on
    g.fillStyle = ink.core
    put()
  }
  g.globalAlpha = 1
}

/** What stands still: sky, three rows of buildings, signs, the wet street. */
export function drawCity(g: G, w: number, h: number, s: ReturnType<typeof layout>, ink: Ink) {
  const sky = g.createLinearGradient(0, s.street, 0, s.street * 0.1)
  sky.addColorStop(0, ink.neon[0])
  sky.addColorStop(1, 'transparent')
  g.globalAlpha = 0.2
  g.fillStyle = sky
  g.fillRect(0, 0, w, s.street)
  glow(g, w * 0.74, s.street * 0.86, Math.min(w * 0.4, h * 1.1), ink.neon[1], 0.2)
  const block = ([x, y, bw, bh]: number[], fill: number, edge: number) => {
    g.globalAlpha = 1
    g.fillStyle = ink.bg
    g.fillRect(x, y, bw, bh)
    g.globalAlpha = fill
    g.fillStyle = ink.neon[1]
    g.fillRect(x, y, bw, bh)
    g.globalAlpha = edge
    g.strokeStyle = ink.line
    g.lineWidth = 1
    g.strokeRect(x + 0.5, y + 0.5, bw - 1, bh)
  }
  const panes = ([x, y, bw, , i]: number[], dx: number, dy: number, share: number, alpha: number) => {
    const tone = noise(i, 77) > 0.6 ? ink.neon[Math.floor(noise(i, 5) * 3)] : ink.lit
    g.fillStyle = tone
    for (let wy = y + 5; wy < s.street - 6; wy += dy)
      for (let wx = x + 4; wx < x + bw - 5; wx += dx) {
        const n = noise(wx * 1.3 + i, wy)
        if (n > share) continue
        g.globalAlpha = alpha * (0.45 + n / share / 2)
        g.fillRect(wx, wy, dx * 0.5, dy * 0.42)
      }
  }
  s.far.forEach((b) => (block(b, 0.05, 0.35), panes(b, 5, 7, 0.14, 0.34)))
  // Mist between the rows.
  g.globalAlpha = 0.16
  g.fillStyle = sky
  g.fillRect(0, 0, w, s.street)
  s.mid.forEach((b) => {
    block(b, 0.03, 0.75)
    panes(b, 7, 8, 0.3, 0.75)
    const roll = noise(b[4], 21)
    if (roll < 0.3) {
      // One edge lit from the street to the roof.
      const x = b[0] + 1.5
      for (const [lw, a] of [[5, 0.12], [3, 0.2], [1.2, 1]]) {
        g.globalAlpha = a
        g.lineWidth = lw
        g.strokeStyle = ink.neon[Math.floor(roll * 10)]
        g.beginPath()
        g.moveTo(x, b[1] + 3)
        g.lineTo(x, s.street - 2)
        g.stroke()
      }
    }
  })
  s.near.forEach((b) => (block(b, 0.02, 1), panes(b, 9, 10, 0.42, 0.85)))
  s.signs.forEach((x) => {
    if (!x.tall) {
      g.globalAlpha = 0.8
      g.strokeStyle = ink.line
      g.lineWidth = 1
      for (const at of [0.25, 0.75]) {
        g.beginPath()
        g.moveTo(x.x + x.w * at, x.y + x.h)
        g.lineTo(x.x + x.w * at, x.y + x.h + 5)
        g.stroke()
      }
    }
    drawSign(g, x, ink, 1)
  })
  if (s.street >= h) {
    g.globalAlpha = 1
    return
  }
  // The street, and each sign's light lying on it.
  g.globalAlpha = 1
  g.fillStyle = ink.bg
  g.fillRect(0, s.street, w, h - s.street)
  s.signs.forEach((x) => {
    const wet = g.createLinearGradient(0, s.street, 0, h)
    wet.addColorStop(0, ink.neon[x.tone])
    wet.addColorStop(1, 'transparent')
    g.fillStyle = wet
    for (let k = 0; k < 5; k++) {
      g.globalAlpha = 0.5 - k * 0.07
      g.fillRect(x.x + x.w * (0.1 + 0.17 * k), s.street + 1, x.w * 0.1, (h - s.street) * (0.5 + 0.5 * noise(k, x.x)))
    }
  })
  g.globalAlpha = 0.9
  g.fillStyle = ink.line
  g.fillRect(0, s.street, w, 1)
  g.globalAlpha = 1
}

/** What moves at `t` seconds: a faulty sign, windows, cars in the air and on the street, rain. */
export function drawTraffic(g: G, w: number, h: number, s: ReturnType<typeof layout>, ink: Ink, t: number, rain: boolean) {
  const bad = s.signs[1] ?? s.signs[0]
  const beat = t % 6.5
  if (bad && s.signs.length > 1 && beat > 5.4 && noise(Math.floor(t * 9), 3) > 0.45) drawSign(g, bad, ink, 0)
  s.windows.forEach(([x, y, tone], i) => {
    if (Math.sin(t * (0.3 + noise(i, 4) * 0.8) + i * 2) < 0.2) return
    g.globalAlpha = 0.9
    g.fillStyle = i % 3 ? ink.lit : ink.neon[tone]
    g.fillRect(x, y, 3.5, 3.4)
  })
  const car = (x: number, y: number, dir: number, len: number, head: string, tail: string, a: number) => {
    const run = g.createLinearGradient(x - dir * len, 0, x, 0)
    run.addColorStop(0, 'transparent')
    run.addColorStop(1, tail)
    g.globalAlpha = a
    g.fillStyle = run
    g.fillRect(Math.min(x, x - dir * len), y, len, 1.4)
    g.globalAlpha = 1
    g.fillStyle = head
    g.fillRect(x - 1, y - 0.6, 2.6, 2.6)
  }
  const lanes = h > 90 ? 6 : 3
  for (let i = 0; i < lanes; i++) {
    const dir = i % 2 ? -1 : 1
    const span = w + 160
    const at = (t * (15 + noise(i, 6) * 26) + noise(i, 8) * span) % span
    car(dir > 0 ? at - 80 : w + 80 - at, s.street * (0.08 + 0.5 * noise(i, 12)), dir, 26, dir > 0 ? ink.core : ink.neon[0], dir > 0 ? ink.neon[1] : ink.neon[0], 0.8)
  }
  for (let i = 0; i < Math.ceil(w / 160); i++) {
    const dir = i % 2 ? -1 : 1
    const span = w + 60
    const at = (t * (46 + noise(i, 16) * 40) + noise(i, 18) * span) % span
    car(dir > 0 ? at - 30 : w + 30 - at, s.street + (dir > 0 ? 3.4 : 6.6) * Math.min(1, (h - s.street) / 10), dir, 20, dir > 0 ? ink.core : ink.neon[0], dir > 0 ? ink.neon[1] : ink.neon[0], 0.9)
  }
  if (!rain) return
  g.globalAlpha = 0.34
  g.strokeStyle = ink.neon[1]
  g.lineWidth = 0.8
  g.beginPath()
  const drops = Math.min(120, Math.round((w * h) / 900))
  for (let i = 0; i < drops; i++) {
    const len = 7 + noise(i, 31) * 9
    const y = ((t * (190 + noise(i, 32) * 90) + noise(i, 33) * h * 3) % (h + 20)) - 10
    const x = noise(i, 34 + Math.floor((t * 200 + noise(i, 33) * h * 3) / (h + 20))) * (w + 20)
    g.moveTo(x, y)
    g.lineTo(x - len * 0.14, y + len)
  }
  g.stroke()
  g.globalAlpha = 1
}
