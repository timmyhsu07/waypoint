import { describe, expect, it } from 'vitest'
import { clock12, footprint, intervalFor, liveMem, splitLinks, toMarkdown, totalMem } from './helpers'

describe('contour-cyber helpers', () => {
  it('sums live memory only', () => {
    const w = [
      { memGb: 0.5, mode: 'live' as const },
      { memGb: 0.25, mode: 'asleep' as const },
    ]
    expect(liveMem(w)).toBe(0.5)
    expect(totalMem(w)).toBe(0.75)
  })
  it('writes 12-hour times', () => {
    expect(clock12(17.5)).toBe('5:30 PM')
    expect(clock12(0)).toBe('12:00 AM')
    expect(clock12(12)).toBe('12:00 PM')
  })
  it('picks an interval and a footprint', () => {
    expect(intervalFor('fine')).toBe(0.05)
    expect(intervalFor('nope')).toBe(0.1)
    expect(footprint(4)).toBeCloseTo(0.24)
  })
  it('splits links and writes markdown', () => {
    expect(splitLinks('see [[GLIMPSE]] now')).toEqual([
      { text: 'see ', link: false },
      { text: 'GLIMPSE', link: true },
      { text: ' now', link: false },
    ])
    expect(toMarkdown('T', [{ kind: 'check', text: 'a', done: true }])).toBe('# T\n\n- [x] a')
  })
})
