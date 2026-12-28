// What makes the city live: rooms where somebody comes home or goes to bed, bands of light that run up a building, red
// lamps on the masts, and now and then one sign, a different one each time, that flickers for a second. It is one canvas
// over the drawing, drawn five times a second: moving anything inside the drawing would cost its glow every time. With
// Motion off there is none of it, and the rooms are simply lit.

import { useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import type { Draw } from '../../kit/motion'
import { noise } from './cityDetail'
import type { P2 } from './iso'

export type Room = { q: P2[]; tone: 'warm' | 'cool' }
/** What one building gives: only what nothing stands in front of. */
export type Alive = { key: string; rooms: Room[]; bands: P2[][]; lamp: P2 | null; sign: { q: P2[]; at: P2; size: number } | null; tone: number }

export const inside = (p: P2, poly: P2[]) => {
  let is = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) is = !is
  }
  return is
}
const middle = (q: P2[]): P2 => [q.reduce((n, p) => n + p[0], 0) / q.length, q.reduce((n, p) => n + p[1], 0) / q.length]
/** Drops what is behind one of `front`, polygons painted later. */
export function seen(a: Alive, front: P2[][]): Alive {
  if (!front.length) return a
  const boxes = front.map((q) => [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))])
  const free = (p: P2) => !front.some((q, i) => p[0] >= boxes[i][0] && p[0] <= boxes[i][1] && p[1] >= boxes[i][2] && p[1] <= boxes[i][3] && inside(p, q))
  return {
    ...a,
    rooms: a.rooms.filter((r) => r.q.every(free)),
    bands: a.bands.filter((q) => q.every(free) && free(middle(q))),
    lamp: a.lamp && free(a.lamp) ? a.lamp : null,
    sign: a.sign && a.sign.q.every(free) && free(a.sign.at) ? a.sign : null,
  }
}

/** This visit's own chance, so another sign goes first every time. */
const LUCK = Math.floor(Math.random() * 9973)
/** How dark a flickering sign is, step by step: a few uneven dips, never faster than twice a second. */
const DIPS = [0.3, 0.1, 0, 0.55, 0.35, 0.1, 0, 0.4, 0.6, 0.2]
const STEP = 0.2
const EVERY = 11
/** Which of `n` signs flickers at `t`, and how dark it is; null while they are all steady. */
export function flicker(t: number, n: number, luck = LUCK): { which: number; dark: number } | null {
  const turn = Math.floor(t / EVERY)
  const start = 2 + noise(turn, luck) * (EVERY - 5)
  const k = Math.floor((t - turn * EVERY - start) / STEP)
  if (!n || k < 0 || k >= DIPS.length || !DIPS[k]) return null
  return { which: Math.floor(noise(luck, turn + 7) * n) % n, dark: DIPS[k] }
}
/** How lit a room is at `t`, 0 to 1. Most of them stay as they are for half a minute or more, then change in a second. */
export function lit(t: number, i: number): number {
  const long = 22 + noise(i, 3) * 46
  const at = (t + noise(i, 9) * long) / long
  const on = (k: number) => (noise(i * 7 + k, 31) < 0.62 ? 1 : 0)
  const k = Math.min(1, ((at % 1) * long) / 1)
  return on(Math.floor(at) - 1) * (1 - k) + on(Math.floor(at)) * k
}

const REST = 1.1
/** Soft lights and small cars need no finer picture, and a canvas costs by its size. */
export const FINE = 1.5
type Frame = { x: number; y: number; w: number; h: number }
export function useLights(list: Alive[], view: Frame): Draw {
  const { x, y, w: vw, h: vh } = view
  return useMemo((): Draw => {
    let inks: { of: string; core: string; bg: string; hot: string; neon: string[]; shed: string[]; warm: string; cool: string } | null = null
    const signs = list.flatMap((a) => (a.sign ? [a.sign] : []))
    /** One soft light per color, made once and stamped. */
    const lamps = new Map<string, HTMLCanvasElement>()
    const light = (color: string) => {
      let c = lamps.get(color)
      if (c) return c
      c = document.createElement('canvas')
      c.width = c.height = 64
      const g = c.getContext('2d')
      if (g) {
        const s = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        s.addColorStop(0, color)
        s.addColorStop(0.3, `color-mix(in srgb, ${color} 42%, transparent)`)
        s.addColorStop(1, 'transparent')
        g.fillStyle = s
        g.fillRect(0, 0, 64, 64)
      }
      lamps.set(color, c)
      return c
    }
    return (g, w, h, t, _ink, of) => {
      // The still frame, and the moment in which the buildings still rise.
      if (t < REST) return
      const come = Math.min(1, (t - REST) / 1)
      const k = Math.min(w / vw, h / vh)
      g.save()
      g.translate((w - vw * k) / 2 - x * k, (h - vh * k) / 2 - y * k)
      g.scale(k, k)
      // The theme's colors, read and mixed once.
      const id = [of('--bg'), of('--mark'), of('--neon-0'), of('--neon-1')].join()
      if (inks?.of !== id) {
        const mix = (a: string, n: number) => {
          g.fillStyle = `color-mix(in srgb, ${of(a)} ${n}%, ${of('--core')})`
          return String(g.fillStyle)
        }
        inks = { of: id, core: of('--core'), bg: of('--bg'), hot: of('--hot'), neon: ['--neon-0', '--neon-1', '--neon-2'].map(of), shed: ['--glow-0', '--glow-1', '--glow-2'].map(of), warm: mix('--mark', 82), cool: mix('--neon-1', 74) }
      }
      const { core, bg, hot, neon, shed } = inks
      const tones = inks
      const shape = (q: P2[]) => {
        g.beginPath()
        q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)))
        g.closePath()
        g.fill()
      }
      const glow = (p: P2, r: number, color: string, a: number, flat = 1) => {
        if (a < 0.01 || color === 'transparent') return
        g.globalAlpha = a * come
        g.drawImage(light(color), p[0] - r, p[1] - r * flat, r * 2, r * 2 * flat)
      }
      list.forEach((a, n) => {
        a.rooms.forEach((r, i) => {
          const on = lit(t, n * 61 + i)
          if (on < 0.02) return
          g.globalAlpha = on * come
          g.fillStyle = tones[r.tone]
          shape(r.q)
        })
        // The light runs up from band to band, in a color that turns slowly to the next.
        const pace = 5 + noise(n, 17) * 5
        const hue = t / 14 + n * 0.7
        const [n0, n1, mix] = [Math.floor(hue) % 3, (Math.floor(hue) + 1) % 3, hue % 1]
        const [c0, c1] = [neon[n0], neon[n1]]
        a.bands.forEach((q, i) => {
          const wave = Math.max(0, Math.cos((t / pace - i / Math.max(3, a.bands.length)) * Math.PI * 2)) ** 3
          const m = middle(q)
          const wide = Math.max(16, Math.abs(q[1][0] - q[0][0]) * 0.8)
          glow(m, wide, shed[n0], (0.16 + wave * 0.5) * (1 - mix), 0.6)
          glow(m, wide, shed[n1], (0.16 + wave * 0.5) * mix, 0.6)
          g.globalAlpha = (0.3 + wave * 0.7) * come
          g.fillStyle = mix < 0.5 ? c0 : c1
          shape(q)
          g.globalAlpha = wave * 0.75 * come
          g.fillStyle = core
          shape(q)
        })
        if (a.lamp && (t / 2.8 + noise(n, 23)) % 1 < 0.24) glow(a.lamp, 9, hot, 0.95)
      })
      const f = flicker(t, signs.length)
      if (f) {
        g.globalAlpha = f.dark
        g.fillStyle = bg
        shape(signs[f.which].q)
      }
      g.restore()
    }
  }, [list, x, y, vw, vh])
}
export function Life({ list, view }: { list: Alive[]; view: Frame }) {
  return <Moving className="pt-life" draw={useLights(list, view)} ms={200} fine={FINE} />
}
