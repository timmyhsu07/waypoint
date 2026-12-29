import { describe, expect, it } from 'vitest'
import type { Draw } from '../../kit/motion'
import { columns, daysSince2000, earth, moonAt, ridge, stars, sun, sunLon } from './dots'

/** What a picture draws: every square and its color. */
function dotsOf(draw: Draw, w = 300, h = 220, t = 0) {
  const out: { x: number; y: number; s: number; c: string; a: number }[] = []
  const g = { fillStyle: '', globalAlpha: 1, font: '', textAlign: '', textBaseline: '', fillText() {}, beginPath() {}, arc() {}, fill() {}, fillRect(x: number, y: number, s: number) { out.push({ x, y, s, c: this.fillStyle, a: this.globalAlpha }) } }
  draw(g as unknown as CanvasRenderingContext2D, w, h, t, '#fff', (name) => name)
  return out
}
const lit = (d: ReturnType<typeof dotsOf>, c: string) => d.filter((x) => x.c === c).length

describe('the pictures', () => {
  const all: [string, Draw][] = [['sun', sun([{ start: 9, end: 10 }], 12)], ['ridge', ridge([1, 0, 2, 3, 0, 0, 1].map((n) => ({ events: n, todos: 1 })))], ['columns', columns([1, 0, 5], 2)], ['stars', stars], ['earth', earth(Date.UTC(2026, 11, 14, 22))]]
  it.each(all)('%s: draws nothing that is not a number, at any size', (_, draw) => {
    for (const [w, h] of [[300, 220], [40, 12], [1, 1], [900, 700]])
      for (const d of dotsOf(draw, w, h, 3.3)) expect([d.x, d.y, d.s, d.a].every(Number.isFinite), `${w}x${h}`).toBe(true)
    expect(dotsOf(draw).length).toBeGreaterThan(10)
  })
  it('the sun fills with the day, and an event ahead is a lit band', () => {
    const day = [{ start: 9, end: 10 }, { start: 19, end: 20 }]
    const at = (hour: number) => dotsOf(sun(day, hour))
    expect(lit(at(18), '--am')).toBeGreaterThan(lit(at(10), '--am'))
    expect(lit(at(12), '--go')).toBeGreaterThan(0)
    expect(lit(at(21), '--go')).toBe(0)
    // Before 8 AM and after 10 PM it is empty and full, not broken.
    expect(lit(at(3), '--hi')).toBeLessThan(lit(at(23), '--hi'))
  })
  it('a week with nothing in it is flat', () => {
    expect(lit(dotsOf(ridge(Array.from({ length: 7 }, () => ({ events: 0, todos: 0 })))), '--am')).toBe(0)
  })
})

describe('where the Sun and the Moon are', () => {
  const at = (...d: [number, number, number, number, number]) => daysSince2000(Date.UTC(...d))
  const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)
  it('has the Sun at the start of the seasons', () => {
    expect(apart(sunLon(at(2026, 2, 20, 14, 46)), 0)).toBeLessThan(0.1)
    expect(apart(sunLon(at(2026, 11, 21, 20, 50)), 270)).toBeLessThan(0.1)
  })
  it('puts the Moon over the Sun in the eclipse of 2 August 2027, and across from it at the full Moon of 24 December 2026', () => {
    const e = at(2027, 7, 2, 10, 5)
    expect(apart(moonAt(e).lon, sunLon(e))).toBeLessThan(0.7)
    expect(Math.abs(moonAt(e).lat)).toBeLessThan(0.7)
    const f = at(2026, 11, 24, 1, 28)
    expect(apart(moonAt(f).lon, sunLon(f) + 180)).toBeLessThan(0.7)
  })
})
