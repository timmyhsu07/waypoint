// The footer's clock and date: 12-hour time (B1, "9:05 AM"), and 2026.12.05 SAT; and a mail's time.

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** "9:05" and "AM", apart, so a range can share one AM or PM. */
export function clockParts(d: Date): { hm: string; ap: 'AM' | 'PM' } {
  const h = d.getHours()
  return { hm: `${h % 12 || 12}:${pad(d.getMinutes())}`, ap: h < 12 ? 'AM' : 'PM' }
}

/** "9:05 AM". */
export function clock(d: Date): string {
  const { hm, ap } = clockParts(d)
  return `${hm} ${ap}`
}

/** An hour line's label: "8 AM", "12 PM", "10 PM". */
export function hourLabel(h: number): string {
  return `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`
}

export function footerDate(d: Date): string {
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${DOW[d.getDay()]}`
}

const DAY_MS = 86_400_000

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** A mail's time in a list: the time today, the weekday within the last 6 days, MM.DD this year, else the date. */
export function mailTime(ms: number, now: Date): string {
  const d = new Date(ms)
  const today = startOfDay(now)
  if (ms >= today) return clock(d)
  if (ms >= today - 6 * DAY_MS) return DOW[d.getDay()]
  if (d.getFullYear() === now.getFullYear()) return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}
