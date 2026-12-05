// B1: dates and times for the Calendar page. Weeks start Monday; dates are local YYYY-MM-DD.

import type { FreeBlock } from '../api'
import { clock } from '../time'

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

export function freeMinutes(blocks: FreeBlock[]): number {
  return blocks.reduce((sum, b) => sum + (new Date(b.end).getTime() - new Date(b.start).getTime()) / 60_000, 0)
}

/** 210 → "3h 30m". */
export function span(minutes: number): string {
  const m = Math.round(minutes)
  const h = Math.floor(m / 60)
  if (h === 0) return `${m}m`
  return m % 60 === 0 ? `${h}h` : `${h}h ${m % 60}m`
}

/** "09:00–10:30"; "21:00–SAT 00:30" when it ends on another day; "All day". */
export function eventTime(e: { start: string; end: string; all_day: boolean }): string {
  if (e.all_day) return 'All day'
  const s = new Date(e.start)
  const t = new Date(e.end)
  const endDay = isoDate(s) === isoDate(t) ? '' : `${DOW[t.getDay()]} `
  return `${clock(s)}–${endDay}${clock(t)}`
}

/** Free blocks from now on: a block now is in starts now (the free time left today). */
export function freeLeft(blocks: FreeBlock[], now: Date): FreeBlock[] {
  const t = now.getTime()
  return blocks
    .filter((b) => new Date(b.end).getTime() > t)
    .map((b) => (new Date(b.start).getTime() < t ? { start: now.toISOString(), end: b.end } : b))
}

/** How long until an event: "in 26 min", "in 2 h 26 min", "now"; on another day, "TUE 12.08 · 09:00". */
export function untilLabel(now: Date, startIso: string): string {
  const start = new Date(startIso)
  if (isoDate(start) !== isoDate(now)) return `${dayLabel(isoDate(start))} · ${pad(start.getHours())}:${pad(start.getMinutes())}`
  const minutes = Math.max(0, Math.round((start.getTime() - now.getTime()) / 60_000))
  if (minutes === 0) return 'now'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `in ${m} min`
  return m === 0 ? `in ${h} h` : `in ${h} h ${m} min`
}
