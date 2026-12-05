// The footer's clock and date (design-brief section 5): 24-hour HH:MM, and 2026.12.05 SAT.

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
