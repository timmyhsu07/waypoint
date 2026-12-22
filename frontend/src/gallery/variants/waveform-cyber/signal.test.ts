import { describe, expect, it } from 'vitest'
import type { SampleEvent } from '../../sample'
import { clock12, cuesFor, dayBursts, liveGb, noteLines, windowBursts } from './helpers'
import { listingCells, traceCells } from './signal'

const g = { w: 700, h: 100, pitch: 5, smear: 1 }
const area = (cells: { w: number }[]) => cells.reduce((n, c) => n + c.w, 0)
const win = (memGb: number, mode: 'live' | 'asleep' = 'live') => ({ title: 'glimpse', memGb, mode })

describe('waveform', () => {
  it('draws the same data the same way', () => {
    const b = windowBursts([win(0.5)], 0.7)
    expect(traceCells(b, g)).toEqual(traceCells(b, g))
  })
  it('is louder for more memory and flat when asleep', () => {
    const at = (w: ReturnType<typeof win>) => area(traceCells(windowBursts([w], 0.7), g))
    expect(at(win(0.6))).toBeGreaterThan(at(win(0.2)))
    expect(at(win(0.2))).toBeGreaterThan(0)
    expect(at(win(0.6, 'asleep'))).toBe(0)
  })
  it('makes a longer text line a longer scan line and leaves blanks empty', () => {
    const one = (share: number) => area(listingCells([{ top: 0, height: 100, share }], g))
    expect(one(0.8)).toBeGreaterThan(one(0.3))
    expect(one(0)).toBe(0)
  })
})

describe('helpers', () => {
  const ev = (start: number, end: number): SampleEvent => ({ day: 0, start, end, title: 'x', ws: 'prep', kind: 'event' })
  it('writes 12-hour times', () => {
    expect([clock12(17 + 1 / 3), clock12(12, true), clock12(8.5, true)]).toEqual(['5:20 PM', '12 PM', '8:30 AM'])
  })
  it('sums only live windows', () => expect(liveGb([win(0.5), win(0.3, 'asleep')])).toBe(0.5))
  it('makes the longest event the loudest', () => {
    const [a, b] = dayBursts([ev(9, 9.5), ev(10, 12)])
    expect(b.amp).toBe(1)
    expect(a.amp).toBeLessThan(1)
  })
  it('places to dos after now, around events, due today first', () => {
    const t = (when: string, length: string, done = false) => ({ when, length, done })
    const c = cuesFor([t('Sun', '2h'), t('Today', '30m'), t('Wed', '9h'), t('Fri', '10m', true)], [ev(9, 10), ev(19, 20)], 17.5)
    expect(c.map((x) => [x.todo.when, x.at])).toEqual([['Today', 17.5], ['Sun', 20]])
  })
  it('lists a note as its file lines', () => {
    expect(noteLines('A', [{ kind: 'h', text: 'B' }, { kind: 'check', text: 'c', done: true }]).map((l) => l.mark + l.text)).toEqual(['# A', '', '## B', '- [x] c'])
  })
})
