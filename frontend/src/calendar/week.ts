// B1: dates and times for the Calendar page. Weeks start Monday; dates are local YYYY-MM-DD.

import { clock, clockParts } from '../time'

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const pad = (n: number) => String(n).padStart(2, '0')

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(date: string, n: number): string {
  const d = parseDate(date)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

export function mondayOf(d: Date): string {
  return addDays(isoDate(d), -((d.getDay() + 6) % 7))
}

/** "TUE 12.01", as the week's column heads. */
export function dayLabel(date: string): string {
  const d = parseDate(date)
  return `${DOW[d.getDay()]} ${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

/** "9:00–10:30 AM"; "11:00 AM–1:00 PM"; "9:00 PM–SAT 12:30 AM" when it ends on another day; "All day". */
export function eventTime(e: { start: string; end: string; all_day: boolean }): string {
  if (e.all_day) return 'All day'
  const s = new Date(e.start)
  const t = new Date(e.end)
  if (isoDate(s) !== isoDate(t)) return `${clock(s)}–${DOW[t.getDay()]} ${clock(t)}`
  const a = clockParts(s)
  const b = clockParts(t)
  return a.ap === b.ap ? `${a.hm}–${b.hm} ${b.ap}` : `${clock(s)}–${clock(t)}`
}

/** How long until an event: "in 26 min", "in 2 h 26 min", "now"; on another day, "TUE 12.08 · 9:00 AM". */
export function untilLabel(now: Date, startIso: string): string {
  const start = new Date(startIso)
  if (isoDate(start) !== isoDate(now)) return `${dayLabel(isoDate(start))} · ${clock(start)}`
  const minutes = Math.max(0, Math.round((start.getTime() - now.getTime()) / 60_000))
  if (minutes === 0) return 'now'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `in ${m} min`
  return m === 0 ? `in ${h} h` : `in ${h} h ${m} min`
}
