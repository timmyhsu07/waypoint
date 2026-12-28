import { describe, expect, it } from 'vitest'
import { DESIGNS, assign, raise, type Look, type Mod } from './designs'
import type { Camera } from './iso'
import { flicker, inside, lit, seen } from './Life'
import { blockAt, dim } from './Sprawl'
import { order, tower, type Site } from './towers'

const cam: Camera = { theta: 0.64, scale: 25.5, tilt: 0.5, cx: 0, cy: 300 }
const site = (design: number, copy = 0): Site => ({ look: { design, copy }, seed: 11, at: [4, 1.5], w: 2.1, d: 2.1, turn: 0.3 })

describe('the buildings', () => {
  it('stand exactly as high as their memory, whatever the design', () => {
    DESIGNS.forEach((d, i) => {
      for (const z of [3, 9, 34, 90, 260]) {
        const { mods } = raise({ design: i, copy: 0 }, 2.1, 2.1, z, 54, 11)
        expect(Math.max(...mods.map((m) => m.z1)), `${d.id} ${z}`).toBeCloseTo(z)
        for (const m of mods) expect(m.z1, `${d.id} ${z}`).toBeGreaterThan(m.z0)
      }
    })
  })

  it('rise by getting more modules: the ones under the crown stay as they are', () => {
    DESIGNS.filter((d) => ['terraces', 'drum', 'works', 'shelves', 'decks', 'twist', 'pagoda', 'blade'].includes(d.id)).forEach((d) => {
      const at = (z: number) => raise({ design: DESIGNS.indexOf(d), copy: 0 }, 2.1, 2.1, z, 54, 11).mods
      const [low, high] = [at(140), at(230)]
      expect(high.length, d.id).toBeGreaterThan(low.length)
      const same = (m: Mod) => high.some((n) => Math.abs(n.z0 - m.z0) < 0.01 && Math.abs(n.z1 - m.z1) < 0.01 && n.w === m.w && n.skin === m.skin)
      expect(low.filter((m) => m.z1 < 90).every(same), d.id).toBe(true)
    })
  })

  it('no two windows look alike, and a window keeps its building when others come and go', () => {
    const keys = Array.from({ length: 34 }, (_, i) => `w${i * 7}`)
    const id = (l: Look) => `${l.design}:${l.copy}`
    const first = assign(keys, new Map())
    expect(new Set([...first.values()].map(id)).size).toBe(34)
    expect(new Set([...assign(keys.slice(0, DESIGNS.length), new Map()).values()].map((l) => l.design)).size).toBe(DESIGNS.length)
    const next = assign(['new', ...keys.slice(3)], first)
    for (const k of keys.slice(3)) expect(next.get(k)).toEqual(first.get(k))
  })

  it('light up only when their window is open, and never change between two draws', () => {
    DESIGNS.forEach((d, i) => {
      const at = (open: boolean) => tower(cam, site(i), 150, open)
      const light = (open: boolean) => at(open).parts.map((p) => p.warm + p.cool + p.hot + p.glow).join('').length + at(open).rooms.length
      expect(light(true), d.id).toBeGreaterThan(light(false) * 2)
      expect(at(false).alive.rooms).toEqual([])
      expect(at(true)).toEqual(at(true))
    })
  })

  it('are painted from the back to the front, from every side', () => {
    const mods = raise({ design: DESIGNS.findIndex((d) => d.id === 'gate'), copy: 0 }, 2, 2, 120, 50, 3).mods
    for (const [gx, gy] of [[0.6, 0.8], [-0.6, 0.8], [0.6, -0.8], [-0.6, -0.8]]) {
      const all = order(mods, gx, gy)
      expect(new Set(all).size).toBe(mods.length)
      const [left, right] = [all.findIndex((m) => m.skin === 'fins' && m.x < 0), all.findIndex((m) => m.skin === 'fins' && m.x > 0)]
      expect(left < right).toBe(gx > 0)
    }
  })
})

describe('the living city', () => {
  it('flickers one sign at a time, now and then another, and never fast', () => {
    const at = Array.from({ length: 3000 }, (_, i) => flicker(i * 0.2, 9, 41))
    const dark = at.filter(Boolean)
    expect(dark.length / at.length).toBeLessThan(0.2)
    expect(new Set(dark.map((f) => f!.which)).size).toBeGreaterThan(4)
    // Fewer than three dips in any one second.
    for (let i = 5; i < at.length; i++) expect([1, 2, 3, 4, 5].filter((k) => (at[i - k + 1]?.dark ?? 0) > (at[i - k]?.dark ?? 0)).length).toBeLessThan(3)
    expect(flicker(5, 0)).toBeNull()
  })

  it('changes a few rooms at a time', () => {
    const now = (t: number) => Array.from({ length: 200 }, (_, i) => lit(t, i))
    const moved = now(100).filter((v, i) => Math.abs(v - now(101)[i]) > 0.4).length
    expect(moved).toBeLessThan(12)
    expect(now(100).filter((v) => v > 0.5).length).toBeGreaterThan(80)
  })

  it('lights nothing that stands behind something', () => {
    const q = (x: number): [number, number][] => [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]]
    const a = { key: 'a', rooms: [{ q: q(0), tone: 'warm' as const }, { q: q(40), tone: 'warm' as const }], bands: [], lamp: null, sign: null, tone: 0 }
    expect(seen(a, [[[-5, -5], [20, -5], [20, 20], [-5, 20]]]).rooms).toHaveLength(1)
    expect(inside([1, 1], q(0))).toBe(true)
  })

  it('goes on past the workspaces, dimmer and dimmer, and leaves their plots free', () => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) expect(blockAt(i, j, false)).toEqual([])
    expect(blockAt(2, 0, true)).toEqual([])
    expect(Array.from({ length: 40 }, (_, i) => blockAt(i + 30, -50, false).length).reduce((a, b) => a + b)).toBeGreaterThan(80)
    expect(dim(12)).toBeGreaterThan(dim(30))
    expect(dim(400)).toBeGreaterThan(0.05)
    expect(dim(11)).toBeLessThan(0.7)
  })
})
