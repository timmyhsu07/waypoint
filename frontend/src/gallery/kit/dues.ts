// Due dates written in Notes: a line split by `->` with a month and a day in one of its parts ("Algorithms -> DP review
// -> December 15"). The page being typed is read here; every page's dates come from the server, which reads the files the
// same way (backend/waypoint/note_dues.py). Both are tested on dues.cases.json.

import { BLANK } from './blank'
import type { NoteDue, SampleAllDay } from '../sample'

export const ARROW = '->'
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const DAY_MS = 864e5
const LATE_DAYS = 45
const MINE = ['<!-- waypoint:todos -->', '<!-- /waypoint:todos -->']
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
/** Days from one date (yyyy-mm-dd) to another. */
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY_MS)

/** "December 15", "Dec 15" or "Dec. 15" as yyyy-mm-dd; null when it is no date. Without a year it is the nearest one: up
 *  to a month and a half back is late, else it is still to come. */
export function dateOf(text: string, today: string): string | null {
  const m = /^\s*([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?\s*$/i.exec(text)
  const word = m?.[1].toLowerCase() ?? ''
  const month = word === 'sept' ? 8 : m ? MONTHS.findIndex((x) => x.startsWith(word)) : -1
  if (!m || month < 0) return null
  const now = utc(today)
  const y = new Date(now).getUTCFullYear()
  for (const year of [y - 1, y, y + 1]) {
    const at = new Date(Date.UTC(year, month, Number(m[2])))
    if (at.getUTCMonth() === month && at.getUTCDate() === Number(m[2]) && at.getTime() >= now - LATE_DAYS * DAY_MS) return at.toISOString().slice(0, 10)
  }
  return null
}
export const daysText = (n: number) => (n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)

export type Due = Omit<NoteDue, 'path'> & { days: number }
/** The lines of a page with a date, soonest first. A line that is done or still holds a [placeholder] is not one, nor
 *  are the to dos Waypoint writes into a workspace's page. */
export function duesOf(text: string, today: string): Due[] {
  let mine = false
  return text
    .split('\n')
    .flatMap((l, line) => {
      if (MINE.some((x) => l.includes(x))) {
        mine = !l.includes(MINE[1])
        return []
      }
      const p = l.split(ARROW).map((x) => x.trim())
      // The date can stand in any part but the first: a template may go on after it.
      const at = p.findIndex((x, i) => i > 0 && dateOf(x, today) !== null)
      const from = p[0].replace(/^- \[ \] ?/, '')
      if (mine || at < 0 || /^- \[x\]/i.test(p[0]) || /\[[^\]]+\]/.test([from, ...p.slice(1, at)].join(' '))) return []
      const date = dateOf(p[at], today)!
      return [{ line, what: p.filter((x, i) => i > 0 && i !== at && x).join(', ') || from, from, when: p[at], date, days: daysBetween(today, date) }]
    })
    .sort((a, b) => a.days - b.days)
}

/** The sign flashes from two days before, through the day itself; a late one stands still in the late color. */
export const flashes = (days: number) => days >= 0 && days <= 2

/** What Today lists: late by up to a week, or due within two. */
export const duesSoon = (dues: NoteDue[] | undefined, today: string) =>
  (dues ?? []).map((x) => ({ ...x, days: daysBetween(today, x.date) })).filter((x) => x.days >= -7 && x.days <= 14)

/** The dates of one week, as the calendar shows them: a row above the hours, first in its day. */
export const duesInWeek = (dues: NoteDue[] | undefined, monday: string): SampleAllDay[] =>
  (dues ?? []).flatMap((x) => {
    const day = daysBetween(monday, x.date)
    return day >= 0 && day < 7 ? [{ day, title: x.what === x.from ? x.what : `${x.what}, ${x.from}`, due: x.path }] : []
  })
/** What stands where an event has its time, and a row's words where its time has no place. */
export const wholeWord = (e: SampleAllDay) => (e.due ? 'due' : 'all day')
export const wholeText = (e: SampleAllDay) => (e.due ? `Due: ${e.title}` : e.title)

/** Opens the page a due date is written on. */
export function openDue(d: { go: (s: 'notes') => void }, hub: { pages: { id: string; path: string }[]; openPage: (id: string) => void }, path: string) {
  const page = path === BLANK ? { id: BLANK } : hub.pages.find((p) => p.path === path)
  if (page) hub.openPage(page.id)
  d.go('notes')
}
