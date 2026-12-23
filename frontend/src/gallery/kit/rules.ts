// Gallery kit: small pure rules full designs share (week load, tokens, patterns, window words).

import type { Win } from './hub'

export const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const STATUS_WORD: Record<Win['status'], string> = { open: 'Open', asleep: 'Hidden', closed: 'Closed' }
export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** A day's load bar: 12 cells that never fill, 16 hours at the last lit one. */
export const CELLS = 12
export const loadCells = (hours: number) => Math.min(CELLS - 1, Math.round((hours / 16) * (CELLS - 1)))

export const addDays = (iso: string, n: number) => {
  const x = new Date(`${iso}T12:00:00`)
  x.setDate(x.getDate() + n)
  return x
}
/** Whole weeks from the week that starts on `iso` to the one holding a date. */
export const weekOf = (iso: string, date: Date) => Math.floor(Math.round((date.getTime() - addDays(iso, 0).getTime()) / 864e5) / 7)

/** The days a list of n daily numbers covers, ending on `iso`. */
export function tokenDates(iso: string, n: number): { label: string; date: string }[] {
  return Array.from({ length: n }, (_, i) => {
    const x = addDays(iso, i - n + 1)
    return { label: String(x.getDate()), date: x.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) }
  })
}

export type Pattern = { name: string; solved: number; total: number; weak?: boolean }
/** The share solved; 0 for a pattern with no problems yet. */
export const share = (p: Pattern) => (p.total ? p.solved / p.total : 0)
/** Live rows come weakest first from the server, which also knows confidence and how long ago; that order is kept. */
export const weakestFirst = <T extends Pattern>(list: T[]): T[] =>
  list.some((p) => p.weak !== undefined) ? [...list] : [...list].sort((a, b) => share(a) - share(b) || b.total - a.total)

/** Events of one day that run at the same time, as columns: its column and how many there are. `least` is the shortest
 *  time a block is drawn as, in hours, so two short ones near each other do not overlap either. */
export function sideBySide<T extends { start: number; end: number }>(events: T[], least = 0.75): Map<T, { col: number; cols: number }> {
  const out = new Map<T, { col: number; cols: number }>()
  let group: T[] = []
  let ends: number[] = []
  const close = () => {
    for (const e of group) out.get(e)!.cols = ends.length
    group = []
    ends = []
  }
  for (const e of [...events].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (ends.every((t) => t <= e.start)) close()
    const free = ends.findIndex((t) => t <= e.start)
    const col = free < 0 ? ends.length : free
    ends[col] = Math.max(e.end, e.start + least)
    group.push(e)
    out.set(e, { col, cols: 1 })
  }
  close()
  return out
}
