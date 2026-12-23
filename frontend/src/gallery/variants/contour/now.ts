// Contour: the shown moment's words and the place line, worked out from the data's `now` (epoch ms, local time).

import { clockOf } from '../../demo'

export const PLACE = 'New Brunswick, NJ'
export const COORDS = '40.5008° N, 74.4474° W'

/** The 14 days ending at `ms`: "1 to 14 Dec", or both months when they differ. */
export function last14Label(ms: number): string {
  const end = new Date(ms)
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 13)
  const mon = (d: Date) => d.toLocaleString('en-US', { month: 'short' })
  return start.getMonth() === end.getMonth() ? `${start.getDate()} to ${end.getDate()} ${mon(end)}` : `${start.getDate()} ${mon(start)} to ${end.getDate()} ${mon(end)}`
}

/** The first and last day of `days` days ending at `ms`: ["9 Dec", "22 Dec"]. */
export function daySpan(ms: number, days: number): [string, string] {
  const end = new Date(ms)
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - Math.max(0, days - 1))
  const word = (d: Date) => `${d.getDate()} ${d.toLocaleString('en-US', { month: 'short' })}`
  return [word(start), word(end)]
}

/** "Connected, cooling down until 9:47 PM": the state once, then the account's note when it adds something. */
export function accountState(connected: boolean, note: string): string {
  const state = connected ? 'Connected' : 'Not connected'
  const more = note.trim()
  if (!more || more.toLowerCase() === state.toLowerCase()) return state
  return `${state}, ${more.charAt(0).toLowerCase()}${more.slice(1)}`
}

/** "Mon 14 Dec", "Monday, 14 December", "5:20 PM", the ISO day and the hour as a number. */
export function nowOf(ms: number) {
  const c = clockOf(ms)
  const dt = new Date(ms)
  const weekday = dt.toLocaleString('en-US', { weekday: 'long' })
  const month = dt.toLocaleString('en-US', { month: 'long' })
  return {
    iso: c.iso,
    hour: c.hour,
    time: c.time,
    weekday,
    date: c.date,
    dateShort: `${weekday.slice(0, 3)} ${c.date} ${month.slice(0, 3)}`,
    dateLong: `${weekday}, ${c.date} ${month}`,
  }
}
