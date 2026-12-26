import { describe, expect, it } from 'vitest'
import { blockOf, flagSide, nameRoom, nameStyle } from './strip'

const at = (h: number) => Math.max(0, Math.min(1, (h - 8) / 14))
const ev = (start: number) => ({ start })

describe('names over a day strip', () => {
  it('leaves a name at its event when it fits', () => {
    const a = ev(11)
    const b = ev(15)
    const r = nameRoom([b, a], at, () => 0.15)
    expect(r.get(a)).toEqual({ left: at(11), width: at(15) - at(11), end: false })
    expect(r.get(b)!.left).toBe(at(15))
  })
  it('moves a late name left so it ends inside the strip', () => {
    const late = ev(21)
    const r = nameRoom([late], at, () => 0.2).get(late)!
    expect(r.end).toBe(true)
    expect(r.left).toBeCloseTo(0.8)
    expect(r.left + r.width).toBeCloseTo(1)
    expect(nameStyle(r).right).toBe('0%')
  })
  it('keeps every name of a full day apart, in order and on the strip', () => {
    for (const starts of [[8, 8, 8.5], [20, 21, 21, 21.5, 23], [8, 9, 9.5, 10, 11, 12, 13, 13.5, 14, 16, 18, 21], [7, 7.5]]) {
      const events = starts.map(ev)
      const rooms = [...nameRoom(events, at, () => 0.18).values()]
      const least = Math.min(0.18, 1 / events.length)
      rooms.forEach((r, i) => {
        expect(r.left).toBeGreaterThanOrEqual(i ? rooms[i - 1].left + rooms[i - 1].width - 1e-9 : 0)
        expect(r.width).toBeGreaterThanOrEqual(least - 1e-9)
        expect(r.left + r.width).toBeLessThanOrEqual(1 + 1e-9)
      })
    }
  })
  it('is measured from the box the name is drawn in', () => {
    expect(nameStyle({ left: 0.5, width: 0.25, end: false }, { left: 0.5, width: 0.1 })).toEqual({ left: '0%', maxWidth: 'calc(250% - 8px)' })
    expect(nameStyle({ left: 0.7, width: 0.3, end: true }, { left: 0.9, width: 0.1 }).right).toBe('0%')
  })
  it('gives an event outside the hours a sliver at the end', () => {
    expect(blockOf({ start: 22.5, end: 23 }, at).width).toBeCloseTo(0.004)
    expect(blockOf({ start: 6, end: 7 }, at)).toEqual({ left: 0, width: 0.004 })
    expect(blockOf({ start: 11, end: 12 }, at).left).toBe(at(11))
  })
})

it('puts the Now flag where the day column is free', () => {
  const lab = { start: 13, end: 14 }
  expect(flagSide([lab], 12.5)).toBe('above')
  expect(flagSide([lab], 14.7)).toBe('below')
  expect(flagSide([lab], 13.5)).toBeNull()
  expect(flagSide([], 9)).toBe('above')
})
