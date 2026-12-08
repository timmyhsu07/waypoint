// V7-N3 (DEC4): Academic weekly agendas, workspaces/academic/weeks/<year>-w<n>-<mon><day>-<slug>.md. Week N of a
// year starts on Jan 1 + 7 (N - 1) days, so week 1 is Jan 1 to Jan 7 whatever the weekday.

export const AGENDA_DIR = 'workspaces/academic/weeks'
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
/** A page name is at most 60 characters (with .md): the slug is cut to fit. */
const MAX_NAME = 57

export type AgendaWeek = { year: number; n: number }

/** The first day of week n (local time). It can fall in the next year for week 53 of a short year. */
export function weekStart(year: number, n: number): Date {
  return new Date(year, 0, 1 + 7 * (n - 1))
}

export function slugOf(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** `2027-w1-jan1-<slug>` (no .md). The slug is cut to keep the name within the 60 character limit. */
export function agendaName(year: number, n: number, title: string): string {
  const d = weekStart(year, n)
  const head = `${year}-w${n}-${MONTHS[d.getMonth()]}${d.getDate()}`
  const slug = slugOf(title).slice(0, Math.max(0, MAX_NAME - head.length - 1)).replace(/-+$/, '')
  return slug ? `${head}-${slug}` : head
}

/** The week holding a date: days 1 to 7 of the year are week 1. */
export function weekOf(date: Date): AgendaWeek {
  const year = date.getFullYear()
  const day = Math.round((new Date(year, date.getMonth(), date.getDate()).getTime() - new Date(year, 0, 1).getTime()) / 864e5)
  return { year, n: Math.floor(day / 7) + 1 }
}

/** Reads a name (with or without .md) back; null when it isn't an agenda name. */
export function parseAgenda(name: string): (AgendaWeek & { slug: string }) | null {
  const m = /^(\d{4})-w(\d{1,2})-([a-z]{3})(\d{1,2})(?:-(.+))?$/.exec(name.replace(/\.md$/, ''))
  if (!m) return null
  const year = Number(m[1])
  const n = Number(m[2])
  const d = weekStart(year, n)
  if (n < 1 || MONTHS[d.getMonth()] !== m[3] || d.getDate() !== Number(m[4]) || d.getFullYear() !== year) return null
  return { year, n, slug: m[5] ?? '' }
}

function after(w: AgendaWeek): AgendaWeek {
  return weekStart(w.year, w.n + 1).getFullYear() === w.year ? { year: w.year, n: w.n + 1 } : { year: w.year + 1, n: 1 }
}

function later(a: AgendaWeek, b: AgendaWeek): boolean {
  return a.year !== b.year ? a.year > b.year : a.n > b.n
}

/** The week "+ Add week" makes: the one holding today, or the week after the newest agenda if that is later. */
export function nextAgendaWeek(paths: string[], today: Date): AgendaWeek {
  const now = weekOf(today)
  let newest: AgendaWeek | null = null
  for (const p of paths) {
    if (!p.startsWith(`${AGENDA_DIR}/`)) continue
    const a = parseAgenda(p.slice(AGENDA_DIR.length + 1))
    if (a && (newest === null || later(a, newest))) newest = a
  }
  return newest !== null && !later(now, newest) ? after(newest) : now
}
