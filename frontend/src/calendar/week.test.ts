import { expect, test } from 'vitest'
import { addDays, dayLabel, eventTime, mondayOf, untilLabel } from './week'

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString()

test('the week starts Monday', () => {
  expect(mondayOf(new Date(2026, 11, 5, 23, 0))).toBe('2026-11-30') // Sat
  expect(mondayOf(new Date(2026, 11, 6, 9, 0))).toBe('2026-11-30') // Sun
  expect(mondayOf(new Date(2026, 10, 30, 0, 1))).toBe('2026-11-30') // Mon
  expect(addDays('2026-11-30', 7)).toBe('2026-12-07')
  expect(addDays('2026-11-30', -7)).toBe('2026-11-23')
  expect(dayLabel('2026-12-01')).toBe('TUE 12.01')
})

test("an event's time names the end day when it ends on another day", () => {
  expect(eventTime({ start: at(3, 9), end: at(3, 10, 30), all_day: false })).toBe('9:00–10:30 AM')
  expect(eventTime({ start: at(3, 11), end: at(3, 13), all_day: false })).toBe('11:00 AM–1:00 PM')
  expect(eventTime({ start: at(4, 21), end: at(5, 0, 30), all_day: false })).toBe('9:00 PM–SAT 12:30 AM')
  expect(eventTime({ start: '2026-12-01', end: '2026-12-02', all_day: true })).toBe('All day')
})

test('untilLabel', () => {
  const now = new Date(2026, 11, 5, 11, 17)
  const iso = (d: Date) => d.toISOString()
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 11, 43)))).toBe('in 26 min')
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 13, 43)))).toBe('in 2 h 26 min')
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 13, 17)))).toBe('in 2 h')
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 11, 17)))).toBe('now')
  expect(untilLabel(now, iso(new Date(2026, 11, 8, 9, 0)))).toBe('TUE 12.08 · 9:00 AM')
})
