import { expect, it } from 'vitest'
import { januaryOf, mondayIso, monthName, monthOfWeek, weekOfMonth, weeksOf, yearOf } from './turn'

// Monday, January 4, 2027, and Wednesday, December 16, 2026.
const [JAN, DEC] = [['2027-01-04', 0], ['2026-12-16', 2]] as const

it('lists a month as whole weeks, Monday first, with the days around it marked', () => {
  const rows = weeksOf(...JAN, 0)
  expect(rows.map((r) => r.week)).toEqual([-1, 0, 1, 2, 3])
  expect(rows[0].days.map((x) => x.n)).toEqual([28, 29, 30, 31, 1, 2, 3])
  expect(rows[0].days.map((x) => x.out)).toEqual([true, true, true, true, false, false, false])
  expect(rows[1].days[0].today).toBe(true)
  expect(weeksOf(...DEC, 0).flatMap((r) => r.days).filter((x) => x.today).map((x) => x.n)).toEqual([16])
  expect(mondayIso(...DEC)).toBe('2026-12-14')
})

it('keeps the page where it was when the view turns between week and month', () => {
  // The week of December 28 has its Thursday in December.
  expect(monthOfWeek(...JAN, -1)).toBe(-1)
  expect(monthOfWeek(...DEC, 4)).toBe(1)
  // A shown week that touches the month stays; else this month opens on this week, another on its first.
  expect(weekOfMonth(...JAN, 0, 2)).toBe(2)
  expect(weekOfMonth(...JAN, 0, 9)).toBe(0)
  expect(weekOfMonth(...JAN, 2, 0)).toBe(8)
})

it('names months across a year', () => {
  expect([monthName(DEC[0], 1), yearOf(DEC[0], 1), januaryOf(DEC[0], 1), januaryOf(DEC[0], 0)]).toEqual(['January', 2027, 1, -11])
})
