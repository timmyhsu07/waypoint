import { describe, expect, it } from 'vitest'
import type { SampleEvent } from '../../sample'
import { along, clock12, dayBursts, liveMem, sections, sourceLines, splitLinks, windowBursts } from './helpers'
import { envelope, scan } from './signal'

const win = (memGb: number, mode: 'live' | 'asleep' = 'live') => ({ title: 'glimpse', memGb, mode })
const ev = (start: number, end: number): SampleEvent => ({ day: 0, start, end, title: 'x', ws: 'prep', kind: 'event' })

describe('cyber-wave signal', () => {
  const g = { w: 300, h: 60, pitch: 3 }
  it('peaks exactly at the amp', () => {
    expect(Math.max(...envelope({ from: 0, to: 1, amp: 0.6, seed: 4 }, 80, 0))).toBeCloseTo(0.6)
  })
  it('draws the same data the same way, and an asleep window not at all', () => {
    const b = windowBursts([win(0.5)], 0.7)
    expect(scan(b, g)).toEqual(scan(b, g))
    expect(scan(b, g).length).toBeGreaterThan(0)
    expect(scan(windowBursts([win(0.5, 'asleep')], 0.7), g)).toEqual([])
  })
  it('goes quiet after a point', () => {
    const cells = scan([{ from: 0, to: 1, amp: 1, seed: 1 }], { ...g, quietAfter: 0.5, glitch: 0 })
    expect(cells.filter((c) => c.quiet).every((c) => c.x >= 149.9)).toBe(true)
    expect(cells.some((c) => !c.quiet)).toBe(true)
  })
})

describe('cyber-wave helpers', () => {
  it('sums only live memory', () => expect(liveMem([win(0.62), win(0.4, 'asleep'), win(0.18)])).toBe(0.8))
  it('writes 12-hour times', () => {
    expect([clock12(17.5), clock12(9), clock12(12, true), clock12(12.25, true)]).toEqual(['5:30 PM', '9:00 AM', '12 PM', '12:15 PM'])
  })
  it('clamps places in the day', () => expect([along(7), along(15), along(23)]).toEqual([0, 0.5, 1]))
  it('marks past and next events', () => {
    expect(dayBursts([ev(9, 10), ev(19, 20), ev(21, 22)], 17).map((b) => b.kind)).toEqual(['past', 'next', undefined])
  })
  it('cuts a note at its headings', () => {
    expect(sections([{ kind: 'p', text: 'a b' }, { kind: 'h', text: 'Goals' }, { kind: 'check', text: 'c d e', done: false }])).toEqual([
      { title: 'Opening', words: 2, block: 0 },
      { title: 'Goals', words: 3, block: 1 },
    ])
  })
  it('writes the markdown lines and splits links', () => {
    expect(sourceLines('W', [{ kind: 'h', text: 'Goals' }, { kind: 'check', text: 'A', done: true }]).map((l) => l.text)).toEqual(['# W', '', '## Goals', '- [x] A'])
    expect(splitLinks('See [[GLIMPSE log]] now').map((p) => p.link)).toEqual([false, true, false])
  })
})
