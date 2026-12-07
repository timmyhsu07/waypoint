// B7: the Calendar's Month view, as Google Calendar draws it: Monday to Sunday rows over every week the month
// touches, each day with a few event chips and "+N more". Dates are local YYYY-MM-DD.

import type { CalDay, CalEvent } from '../api'
import { addDays, isoDate, mondayOf } from './week'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** The first of the month `offset` months from d's month: '2026-12-01'. */
export function monthStart(d: Date, offset: number): string {
  return isoDate(new Date(d.getFullYear(), d.getMonth() + offset, 1))
}

/** Every day from the Monday on or before the 1st to the Sunday on or after the month's last day. */
export function monthGrid(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  const first = mondayOf(new Date(y, m - 1, 1))
  const lastDay = new Date(y, m, 0)
  const last = addDays(mondayOf(lastDay), 6)
  const days: string[] = []
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d)
  return days
}

/** 'December 2026'. */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

/** A day cell's chips: all-day events first, then timed ones by start; cancelled ones never; past `max`, a count. */
export function chips(day: CalDay, max: number): { shown: CalEvent[]; more: number } {
  const live = day.events
    .filter((e) => e.status !== 'cancelled')
    .sort((a, b) => Number(b.all_day) - Number(a.all_day) || Date.parse(a.start) - Date.parse(b.start))
  return { shown: live.slice(0, max), more: Math.max(0, live.length - max) }
}
