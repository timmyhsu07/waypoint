import { expect, test } from 'vitest'
import { addDays, dayLabel, eventTime, freeMinutes, mondayOf, span } from './week'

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
