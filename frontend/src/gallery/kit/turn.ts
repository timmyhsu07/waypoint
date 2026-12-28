// Turning the Calendar (0.19): which month a week belongs to, which week a month opens on, and the days a small month
// shows. Pure (turn.test.ts). Weeks are counted from this week, months from this month.

import { addDays, weekOf } from './rules'

const isoOf = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
/** This week's Monday; `day` is today's, 0 for Monday. */
export const mondayIso = (iso: string, day: number) => isoOf(addDays(iso, -day))

const at = (iso: string, month: number, date = 1) => {
  const x = addDays(iso, 0)
  return new Date(x.getFullYear(), x.getMonth() + month, date, 12)
}
const monthsTo = (iso: string, to: Date) => {
  const x = addDays(iso, 0)
  return (to.getFullYear() - x.getFullYear()) * 12 + to.getMonth() - x.getMonth()
}
/** The month most of a week is in: its Thursday's, as in the week's number. */
export const monthOfWeek = (iso: string, day: number, week: number) => monthsTo(iso, addDays(mondayIso(iso, day), week * 7 + 3))

/** The week a month opens on: the one shown if it touches that month, this week in this month, else the month's first. */
export function weekOfMonth(iso: string, day: number, month: number, shown: number): number {
  const monday = mondayIso(iso, day)
  const [first, last] = [weekOf(monday, at(iso, month)), weekOf(monday, at(iso, month + 1, 0))]
  if (shown >= first && shown <= last) return shown
  return month === 0 ? 0 : first
}

export type WeekRow = { week: number; days: { date: Date; n: number; out: boolean; today: boolean }[] }
export function weeksOf(iso: string, day: number, month: number): WeekRow[] {
  const monday = mondayIso(iso, day)
  const [first, last] = [weekOf(monday, at(iso, month)), weekOf(monday, at(iso, month + 1, 0))]
  const own = at(iso, month).getMonth()
  return Array.from({ length: last - first + 1 }, (_, i) => ({
    week: first + i,
    days: Array.from({ length: 7 }, (_, k) => {
      const date = addDays(monday, (first + i) * 7 + k)
      return { date, n: date.getDate(), out: date.getMonth() !== own, today: isoOf(date) === iso }
    }),
  }))
}
export const monthName = (iso: string, month: number, how: 'long' | 'short' = 'long') => at(iso, month).toLocaleDateString('en-US', { month: how })
export const yearOf = (iso: string, month: number) => at(iso, month).getFullYear()
/** January of the year a month is in, as a month. */
export const januaryOf = (iso: string, month: number) => month - at(iso, month).getMonth()
