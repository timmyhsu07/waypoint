// The far skyline of the city at night, seen from the side: behind the foot of a page and behind the day strip (the Map
// has the real city). Pure drawing on a canvas; Night.tsx puts it on the page. It stands still, so it is drawn once.

import { createContext } from 'react'
import { noise } from './cityDetail'

/** Control's "Neon city": signs, traffic and skylines, or none. `motion`: whether anything in it moves. */
export const City = createContext<{ on: boolean; motion?: boolean }>({ on: false })

export type Ink = { bg: string; line: string; lit: string; core: string; neon: [string, string, string] }
type G = CanvasRenderingContext2D

/** Where the buildings stand in a view this big, on its bottom edge. The same every time. */
export function layout(w: number, h: number, seed = 1): { far: number[][]; mid: number[][] } {
  const row = (k: number, wide: [number, number], high: [number, number], gap: number) => {
    const out: number[][] = []
    for (let x = -8, i = 0; x < w; i++) {
      const bw = wide[0] + noise(i, seed + k) * (wide[1] - wide[0])
      const bh = h * (high[0] + noise(i, seed + k + 40) * (high[1] - high[0]))
      out.push([Math.round(x), Math.round(h - bh), Math.round(bw), Math.round(bh), i])
      x += bw + gap * noise(i, seed + k + 80)
    }
    return out
  }
  return { far: row(1, [16, 38], [0.34, 0.8], 0), mid: row(2, [24, 54], [0.2, 0.58], 9) }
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

/** Sky and two rows of buildings. */
export function drawCity(g: G, w: number, h: number, s: ReturnType<typeof layout>, ink: Ink) {
  const sky = g.createLinearGradient(0, h, 0, h * 0.1)
  sky.addColorStop(0, ink.neon[0])
  sky.addColorStop(1, 'transparent')
  g.globalAlpha = 0.2
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  glow(g, w * 0.74, h * 0.86, Math.min(w * 0.4, h * 1.1), ink.neon[1], 0.2)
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
    for (let wy = y + 5; wy < h - 6; wy += dy)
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
  g.fillRect(0, 0, w, h)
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
        g.lineTo(x, h - 2)
        g.stroke()
      }
    }
  })
  g.globalAlpha = 1
}
