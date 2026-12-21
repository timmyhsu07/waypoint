import { describe, expect, it } from 'vitest'
import { project } from './camera'
import { PALETTE_IDS, PALETTES, landColor, luminance, waterColor } from './palette'
import { frameView } from './scene'
import { DESIGNED_TOWNS, TOWNS, WATER, Z_PEAK, heightAt, rawHeight, ridged, valueNoise } from './world'

describe('noise', () => {
  it('is deterministic and in range', () => {
    expect(valueNoise(3.3, 7.1, 4)).toBe(valueNoise(3.3, 7.1, 4))
    for (let i = 0; i < 200; i++) {
      const v = ridged(i * 0.37, i * 0.11, 11)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })

  it('keeps every town on dry, level ground', () => {
    for (const t of TOWNS) {
      expect(heightAt(t.x, t.y)).toBeGreaterThan(WATER + 0.5)
      expect(Math.abs(heightAt(t.x + 0.8, t.y + 0.5) - t.z)).toBeLessThan(0.02)
    }
  })

  it('has water somewhere in the valley and peaks near the top of the ramp', () => {
    let wet = 0
    let top = -Infinity
    for (let x = 0; x < 40; x += 0.5) {
      for (let y = 0; y < 60; y += 0.5) {
        const h = rawHeight(x, y)
        if (h < WATER) wet++
        top = Math.max(top, h)
      }
    }
    expect(wet).toBeGreaterThan(50)
    expect(top).toBeGreaterThan(Z_PEAK * 0.8)
  })
})

describe('color ramp', () => {
  for (const id of PALETTE_IDS) {
    const p = PALETTES[id]
    it(`${id}: water is blue below the water line and distinct from the lowland`, () => {
      const w = landColor(p, WATER - 0.5, 0)
      expect(w).toEqual(waterColor(p, 0.5))
      expect(w[2]).toBeGreaterThan(w[0])
      expect(w[2]).toBeGreaterThan(w[1])
      const low = landColor(p, WATER + 0.05, 0)
      expect(Math.abs(w[2] - low[2]) + Math.abs(w[0] - low[0])).toBeGreaterThan(0.1)
      // Deeper water is darker.
      expect(luminance(waterColor(p, 1.2))).toBeLessThan(luminance(waterColor(p, 0.1)))
    })

    it(`${id}: pale only near the top, and not on steep faces`, () => {
      const peak = luminance(landColor(p, Z_PEAK, 0.1))
      for (let z = WATER; z < WATER + (Z_PEAK - WATER) * 0.75; z += 0.25) {
        expect(luminance(landColor(p, z, 0.1))).toBeLessThan(peak * 0.75)
      }
      expect(luminance(landColor(p, Z_PEAK, 2.5))).toBeLessThan(peak * 0.75)
    })
  }
})

describe('camera', () => {
  const sizes: [number, number][] = [
    [1440, 900],
    [1280, 800],
    [390, 520],
  ]
  for (const [W, H] of sizes) {
    it(`frames all five towns inside the safe area at ${W}x${H}`, () => {
      const safe = { l: W * 0.08, t: H * 0.25, r: W * 0.92, b: H * 0.7 }
      const { cam } = frameView({ kind: 'map' }, W, H, safe)
      for (const t of TOWNS.slice(0, DESIGNED_TOWNS)) {
        const [x, y] = project(cam, t.x, t.y, t.z)
        expect(x).toBeGreaterThanOrEqual(safe.l - 1)
        expect(x).toBeLessThanOrEqual(safe.r + 1)
        expect(y).toBeGreaterThanOrEqual(safe.t - 1)
        expect(y).toBeLessThanOrEqual(safe.b + 1)
      }
    })
  }

  it('frames every added town too when the map is told how many stand', () => {
    const safe = { l: 115, t: 225, r: 1325, b: 630 }
    const { cam } = frameView({ kind: 'map', towns: TOWNS.length }, 1440, 900, safe)
    for (const t of TOWNS) {
      const [x, y] = project(cam, t.x, t.y, t.z)
      expect(x).toBeGreaterThanOrEqual(safe.l - 1)
      expect(x).toBeLessThanOrEqual(safe.r + 1)
      expect(y).toBeGreaterThanOrEqual(safe.t - 1)
      expect(y).toBeLessThanOrEqual(safe.b + 1)
    }
  })

  it('centers a town close-up on its town', () => {
    const safe = { l: 40, t: 150, r: 980, b: 820 }
    for (let i = 0; i < TOWNS.length; i++) {
      const { cam } = frameView({ kind: 'town', town: i }, 1440, 900, safe)
      const [x, y] = project(cam, TOWNS[i].x, TOWNS[i].y, TOWNS[i].z)
      expect(x).toBeGreaterThan(safe.l)
      expect(x).toBeLessThan(safe.r)
      expect(y).toBeGreaterThan(safe.t)
      expect(y).toBeLessThan(safe.b)
    }
  })
})
