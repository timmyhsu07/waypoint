// I1: the Notes page's This week list: the to dos due Monday to Sunday of this week, and a page name typed in
// the Pages field turned into a page path (the backend checks it again).

import type { Task } from '../api'
import { isoDate } from '../calendar/week'

const BAR = 30
const NAME = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,59}$/

export function weekBounds(today: string): { start: string; end: string } {
  const [y, m, d] = today.split('-').map(Number)
  const day = new Date(y, m - 1, d)
  const monday = new Date(y, m - 1, d - ((day.getDay() + 6) % 7))
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  return { start: isoDate(monday), end: isoDate(sunday) }
}

/** Open and done to dos due this week, by day. */
export function weekTasks(tasks: Task[], start: string, end: string): Task[] {
  return tasks
    .filter((t) => t.due !== null && t.due >= start && t.due <= end)
    .sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : a.id - b.id))
}

export function weekProgress(tasks: Task[]): { done: number; total: number; bar: string } {
  const done = tasks.filter((t) => t.status === 'done').length
  const n = tasks.length ? Math.round((done / tasks.length) * BAR) : 0
  return { done, total: tasks.length, bar: '█'.repeat(n) + '░'.repeat(BAR - n) }
}

/** `research/glimpse` → `research/glimpse.md`; null for a name the backend would refuse. */
export function pagePath(typed: string): string | null {
  const t = typed.trim().replace(/\.md$/i, '')
  if (t === '') return null
  const path = `${t}.md`
  const parts = path.split('/')
  if (parts.length > 3 || !parts.every((p) => NAME.test(p))) return null
  return path
}
