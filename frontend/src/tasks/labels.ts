// D1 + D4: how a task reads on screen: "Pset 8 -> Due Fri 12.11" with "RES · 90M", deadlines "1 D", "2 D LATE".

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const pad = (n: number) => String(n).padStart(2, '0')

function utc(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Whole days from one YYYY-MM-DD date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

/** The weekday of a YYYY-MM-DD date, 0 = Sunday. */
export function weekday(date: string): number {
  return new Date(utc(date)).getUTCDay()
}

/** A box's short code: the first 3 letters of its name, in capitals. */
export function boxCode(name: string): string {
  return name.replace(/\s+/g, '').slice(0, 3).toUpperCase()
}

/** TODAY, TMRW, a weekday within 6 days, MM.DD beyond, or "2 D LATE". */
export function dueLabel(due: string, today: string): string {
  const left = daysBetween(today, due)
  if (left < 0) return `${-left} D LATE`
  if (left === 0) return 'TODAY'
  if (left === 1) return 'TMRW'
  if (left <= 6) return DOW[weekday(due)]
  const [, m, d] = due.split('-').map(Number)
  return `${pad(m)}.${pad(d)}`
}

/** Days left, for the Deadlines list: TODAY, "1 D", "2 D LATE". */
export function leftLabel(due: string, today: string): string {
  const left = daysBetween(today, due)
  if (left < 0) return `${-left} D LATE`
  return left === 0 ? 'TODAY' : `${left} D`
}

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** D1: "Due Fri 12.11", shown after a to do's title as "title -> Due Fri 12.11". */
export function dueText(due: string): string {
  const [, m, d] = due.split('-').map(Number)
  return `Due ${DAY[weekday(due)]} ${pad(m)}.${pad(d)}`
}

/** "RES · 90M": the box and the length, whichever the task has. The due date reads on the title line (dueText). */
export function taskMeta(t: { box: string | null; minutes: number | null }): string {
  return [t.box ? boxCode(t.box) : '', t.minutes ? `${t.minutes}M` : ''].filter((s) => s !== '').join(' · ')
}
