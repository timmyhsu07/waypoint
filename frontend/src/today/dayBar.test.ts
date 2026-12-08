import { expect, test } from 'vitest'
import type { CalEvent } from '../api'
import { dayProgress } from './dayBar'

const at = (h: number, m = 0) => new Date(2026, 11, 7, h, m)
const iso = (d: Date) => d.toISOString()
function ev(startH: number, endH: number, extra: Partial<CalEvent> = {}): CalEvent {
  return {
    id: `${startH}-${endH}`,
    calendar_id: 'c',
    calendar: 'C',
    color: '',
    summary: 'x',
    location: '',
    start: iso(at(startH)),
    end: iso(at(endH)),
    all_day: false,
    status: 'confirmed',
    transparent: false,
    declined: false,
    ...extra,
  }
}

test('before 08:00 the base is 0; at midnight it is 1', () => {
  expect(dayProgress(at(7), []).total).toBe(0)
  expect(dayProgress(at(8), []).total).toBe(0)
  expect(dayProgress(at(16), []).total).toBeCloseTo(0.5)
  expect(dayProgress(at(23, 59), []).total).toBeCloseTo(0.999, 2)
})

test('each ended event today adds 20%', () => {
  expect(dayProgress(at(16), [ev(9, 10)]).total).toBeCloseTo(0.7)
  const three = dayProgress(at(16), [ev(9, 10), ev(10, 11), ev(13, 14)])
  expect(three.base).toBeCloseTo(0.5)
  expect(three.total).toBe(1)
  expect(three.boost).toBeCloseTo(0.5)
})

test('all-day, declined and running events add nothing', () => {
  const allDay = ev(0, 0, { all_day: true, start: '2026-12-07', end: '2026-12-08' })
  expect(dayProgress(at(16), [allDay, ev(9, 10, { declined: true }), ev(15, 17)]).total).toBeCloseTo(0.5)
})

test('an event from yesterday adds nothing', () => {
  const y = { ...ev(9, 10), start: iso(new Date(2026, 11, 6, 9)), end: iso(new Date(2026, 11, 6, 10)) }
  expect(dayProgress(at(16), [y]).total).toBeCloseTo(0.5)
})
