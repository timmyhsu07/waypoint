import { expect, test } from 'vitest'
import { addDays, dayLabel, eventTime, freeLeft, freeMinutes, mondayOf, span, untilLabel } from './week'

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString()

test('the week starts Monday', () => {
  expect(mondayOf(new Date(2026, 11, 5, 23, 0))).toBe('2026-11-30') // Sat
  expect(mondayOf(new Date(2026, 11, 6, 9, 0))).toBe('2026-11-30') // Sun
  expect(mondayOf(new Date(2026, 10, 30, 0, 1))).toBe('2026-11-30') // Mon
  expect(addDays('2026-11-30', 7)).toBe('2026-12-07')
  expect(addDays('2026-11-30', -7)).toBe('2026-11-23')
  expect(dayLabel('2026-12-01')).toBe('TUE 12.01')
})

test('free time adds up the blocks', () => {
  expect(freeMinutes([{ start: at(5, 8), end: at(5, 11) }, { start: at(5, 14), end: at(5, 14, 30) }])).toBe(210)
  expect([span(210), span(45), span(120), span(0)]).toEqual(['3h 30m', '45m', '2h', '0m'])
})

test("an event's time names the end day when it ends on another day", () => {
  expect(eventTime({ start: at(3, 9), end: at(3, 10, 30), all_day: false })).toBe('09:00–10:30')
  expect(eventTime({ start: at(4, 21), end: at(5, 0, 30), all_day: false })).toBe('21:00–SAT 00:30')
  expect(eventTime({ start: '2026-12-01', end: '2026-12-02', all_day: true })).toBe('All day')
})

test('freeLeft clips the block now is in', () => {
  const now = new Date(2026, 11, 5, 12, 30)
  const at = (h: number, m = 0) => new Date(2026, 11, 5, h, m).toISOString()
  const blocks = [
    { start: at(8), end: at(10) },
    { start: at(11), end: at(13) },
    { start: at(19), end: at(21, 30) },
  ]
  expect(freeLeft(blocks, now)).toEqual([
    { start: now.toISOString(), end: at(13) },
    { start: at(19), end: at(21, 30) },
  ])
})

test('untilLabel', () => {
  const now = new Date(2026, 11, 5, 11, 17)
  const iso = (d: Date) => d.toISOString()
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 11, 43)))).toBe('in 26 min')
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 13, 43)))).toBe('in 2 h 26 min')
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 13, 17)))).toBe('in 2 h')
  expect(untilLabel(now, iso(new Date(2026, 11, 5, 11, 17)))).toBe('now')
  expect(untilLabel(now, iso(new Date(2026, 11, 8, 9, 0)))).toBe('TUE 12.08 · 09:00')
})
