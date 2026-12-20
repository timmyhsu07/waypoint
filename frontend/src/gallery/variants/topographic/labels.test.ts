import { describe, expect, it } from 'vitest'
import { stemLengths } from './labels'

describe('stemLengths', () => {
  it('leaves separate labels alone and lifts an overlapping one clear', () => {
    const stems = stemLengths(
      [
        { x: 100, y: 300, w: 120, h: 30 },
        { x: 130, y: 310, w: 120, h: 30 },
        { x: 600, y: 300, w: 120, h: 30 },
      ],
      14,
    )
    expect(stems[1]).toBe(14)
    expect(stems[2]).toBe(14)
    // The upper label's box ends above the lower label's box.
    expect(300 - stems[0]).toBeLessThanOrEqual(310 - 14 - 30 - 6)
  })
})
