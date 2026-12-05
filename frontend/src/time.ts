// The footer's clock and date (design-brief section 5): 24-hour HH:MM, and 2026.12.05 SAT; and a mail's time.

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function clock(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function footerDate(d: Date): string {
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${DOW[d.getDay()]}`
}

const DAY_MS = 86_400_000

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** A mail's time in a list: HH:MM today, the weekday within the last 6 days, MM.DD this year, else the date. */
export function mailTime(ms: number, now: Date): string {
  const d = new Date(ms)
  const today = startOfDay(now)
  if (ms >= today) return clock(d)
  if (ms >= today - 6 * DAY_MS) return DOW[d.getDay()]
  if (d.getFullYear() === now.getFullYear()) return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}
