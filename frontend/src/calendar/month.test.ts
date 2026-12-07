import { expect, test } from 'vitest'
import type { CalDay, CalEvent } from '../api'
import { chips, monthGrid, monthLabel, monthStart } from './month'

const ev = (id: string, start: string, end: string, extra: Partial<CalEvent> = {}): CalEvent => ({
  id,
  calendar_id: 'me',
  calendar: 'Me',
  color: '#039be5',
  summary: id,
  location: '',
  start,
  end,
  all_day: false,
  status: 'confirmed',
  transparent: false,
  declined: false,
  ...extra,
})

test('monthStart moves by whole months from the given day', () => {
  const d = new Date(2026, 11, 7)
  expect(monthStart(d, 0)).toBe('2026-12-01')
  expect(monthStart(d, 1)).toBe('2027-01-01')
  expect(monthStart(d, -12)).toBe('2025-12-01')
})

test('monthGrid runs Monday to Sunday over every week the month touches', () => {
  const dec = monthGrid('2026-12-01')
  expect(dec.length).toBe(35)
  expect([dec[0], dec[34]]).toEqual(['2026-11-30', '2027-01-03'])
  const aug = monthGrid('2026-08-01') // starts on a Saturday, ends on a Monday
  expect(aug.length).toBe(42)
  expect([aug[0], aug[41]]).toEqual(['2026-07-27', '2026-09-06'])
  const feb = monthGrid('2027-02-01') // starts on a Monday, 28 days
  expect([feb.length, feb[0], feb[27]]).toEqual([28, '2027-02-01', '2027-02-28'])
})

test('monthLabel names the month', () => {
  expect(monthLabel('2026-12-01')).toBe('December 2026')
})

test('chips: all-day first, then by start; cancelled left out; the rest counted', () => {
  const day: CalDay = {
    date: '2026-12-07',
    events: [
      ev('late', '2026-12-07T18:00:00-05:00', '2026-12-07T19:00:00-05:00'),
      ev('early', '2026-12-07T08:00:00-05:00', '2026-12-07T09:00:00-05:00'),
      ev('trip', '2026-12-07', '2026-12-09', { all_day: true }),
      ev('gone', '2026-12-07T10:00:00-05:00', '2026-12-07T11:00:00-05:00', { status: 'cancelled' }),
      ev('noon', '2026-12-07T12:00:00-05:00', '2026-12-07T13:00:00-05:00'),
      ev('two', '2026-12-07T14:00:00-05:00', '2026-12-07T15:00:00-05:00'),
    ],
  }
  const { shown, more } = chips(day, 3)
  expect(shown.map((e) => e.id)).toEqual(['trip', 'early', 'noon'])
  expect(more).toBe(2)
  expect(chips(day, 10).more).toBe(0)
})
