import { describe, expect, it } from 'vitest'
import { DIGITAL, digitalPath } from '../../kit/brandShapes'
import { linger, still, step, unlinger } from './hologram'

describe('the hologram', () => {
  it('turns by itself, is thrown by a hand, and goes on from where it stops', () => {
    const s = still()
    const at = s.yaw
    step(s, 0.1, false)
    expect(s.yaw).toBe(at)
    for (let i = 0; i < 100; i++) step(s, 0.1, true)
    expect(s.yaw - at).toBeGreaterThan(5)
    expect(linger(unlinger(2.3))).toBeCloseTo(2.3, 4)
    Object.assign(s, { v: 9 })
    let last = s.yaw
    let far = 0
    for (let i = 0; i < 200; i++) {
      step(s, 0.05, true)
      far = Math.max(far, s.yaw - last)
      last = s.yaw
    }
    expect(s.v).toBe(0)
    expect(far).toBeLessThan(0.5)
    Object.assign(s, { held: true, yaw: 1 })
    step(s, 0.1, true)
    expect(s.yaw).toBe(1)
  })
})

it('spells the name in pixels, every row as wide as the others', () => {
  expect(DIGITAL).toHaveLength(11)
  expect(new Set(DIGITAL.map((r) => r.length)).size).toBe(1)
  expect(digitalPath).not.toContain('NaN')
})
