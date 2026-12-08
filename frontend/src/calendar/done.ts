import type { CalEvent } from '../api'

/** The end of an all-day event in ms: its end date (Google's end is the day after) at local midnight. */
function endMs(e: Pick<CalEvent, 'end' | 'all_day'>): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(e.end)
  if (e.all_day && m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime()
  return Date.parse(e.end)
}

/** C3: 'done' when marked done, 'past' when it is over, else null. */
export function doneState(e: Pick<CalEvent, 'end' | 'all_day' | 'done'>, nowMs: number): 'done' | 'past' | null {
  if (e.done) return 'done'
  const end = endMs(e)
  return Number.isFinite(end) && end < nowMs ? 'past' : null
}
