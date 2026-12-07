// D1: a to do typed in one line, parsed by code (no model): the title, then optional trailing tokens.
//   Jane Street OA #int sun 60m !   ->  box Internships, due next Sunday, 60 min, high importance
// Only tokens at the end count, each kind once, so "Plan sat trip" keeps "sat". formatTask writes a task back
// as such a line, for editing; parseTask(formatTask(t)) gives the same fields.

import { addDays } from '../calendar/week'
import { daysBetween, weekday } from './labels'

export type Box = { id: number; name: string }

export type TaskFields = {
  title: string
  node_id: number | null
  due: string | null
  minutes: number | null
  importance: 1 | 2 | 3
  link: string | null
}

export type Parsed = { ok: true; task: TaskFields } | { ok: false; error: string }

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const FULL_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
/** M.D means the date in [today - 60 days, today + 305 days]: recent overdue dates stay this year. */
const BACK = 60
const AHEAD = 305
const MAX_MINUTES = 1440

const pad = (n: number) => String(n).padStart(2, '0')

function validDate(y: number, m: number, d: number): string | null {
  const t = new Date(Date.UTC(y, m - 1, d))
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

function day(tok: string, today: string): string | null {
  const t = tok.toLowerCase()
  if (t === 'today') return today
  if (t === 'tomorrow' || t === 'tmrw') return addDays(today, 1)
  const i = Math.max(DAYS.indexOf(t), FULL_DAYS.indexOf(t))
  if (i >= 0) return addDays(today, (i - weekday(today) + 7) % 7)
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const md = /^(\d{1,2})[./](\d{1,2})$/.exec(t)
  if (!md) return null
  const year = Number(today.slice(0, 4))
  for (const y of [year, year + 1, year - 1]) {
    // 2.29 isn't a date in every year: try the others.
    const date = validDate(y, Number(md[1]), Number(md[2]))
    if (date === null) continue
    const left = daysBetween(today, date)
    if (left >= -BACK && left <= AHEAD) return date
  }
  return null
}

function length(tok: string): number | null {
  const m = /^(\d+(?:\.\d+)?)(m|h)$/i.exec(tok)
  if (!m) return null
  const minutes = m[2].toLowerCase() === 'h' ? Math.round(Number(m[1]) * 60) : Number(m[1])
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES ? minutes : null
}

type Token =
  | { kind: 'box'; value: string }
  | { kind: 'due'; value: string }
  | { kind: 'minutes'; value: number }
  | { kind: 'importance'; value: 1 | 3 }
  | { kind: 'link'; value: string }

function token(tok: string, today: string): Token | null {
  if (tok === '!') return { kind: 'importance', value: 3 }
  if (tok === '~') return { kind: 'importance', value: 1 }
  if (/^https?:\/\/\S+$/i.test(tok) || /^note:\S+$/.test(tok)) return { kind: 'link', value: tok }
  const box = /^#(\S+)$/.exec(tok)
  if (box) return { kind: 'box', value: box[1] }
  const due = day(tok, today)
  if (due !== null) return { kind: 'due', value: due }
  const minutes = length(tok)
  return minutes === null ? null : { kind: 'minutes', value: minutes }
}

const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase()

function findBox(query: string, boxes: Box[]): { id: number } | { error: string } {
  const q = squash(query)
  const exact = boxes.find((b) => squash(b.name) === q)
  if (exact) return exact
  const hits = boxes.filter((b) => squash(b.name).startsWith(q))
  if (hits.length === 1) return hits[0]
  return { error: hits.length === 0 ? `No box named ${query}` : `#${query} matches several boxes` }
}

export function parseTask(text: string, boxes: Box[], today: string): Parsed {
  const toks = text.trim().split(/\s+/).filter((t) => t !== '')
  const found: Partial<Record<Token['kind'], Token['value']>> = {}
  let end = toks.length
  while (end > 0) {
    const t = token(toks[end - 1], today)
    if (t === null || t.kind in found) break
    found[t.kind] = t.value
    end--
    if (t.kind === 'due' && end > 0 && toks[end - 1].toLowerCase() === 'due') end--
    if (t.kind === 'due' && end > 0 && toks[end - 1] === '->') end-- // D1: "Pset 8 -> fri"
  }
  const title = toks.slice(0, end).join(' ')
  if (title === '') return { ok: false, error: 'A to do needs a title' }
  let node_id: number | null = null
  if (found.box !== undefined) {
    const box = findBox(String(found.box), boxes)
    if ('error' in box) return { ok: false, error: box.error }
    node_id = box.id
  }
  return {
    ok: true,
    task: {
      title,
      node_id,
      due: (found.due as string | undefined) ?? null,
      minutes: (found.minutes as number | undefined) ?? null,
      importance: (found.importance as 1 | 3 | undefined) ?? 2,
      link: (found.link as string | undefined) ?? null,
    },
  }
}

/** The task as a line parseTask reads back to the same fields. */
export function formatTask(
  t: { title: string; box: string | null; due: string | null; minutes: number | null; importance: 1 | 2 | 3; link: string | null },
  today: string,
): string {
  const parts = [t.title]
  if (t.box) parts.push(`#${t.box.replace(/\s+/g, '')}`)
  if (t.due) {
    const left = daysBetween(today, t.due)
    parts.push(left >= -BACK && left <= AHEAD ? `${t.due.slice(5, 7)}.${t.due.slice(8, 10)}` : t.due)
  }
  if (t.minutes) parts.push(`${t.minutes}m`)
  if (t.importance === 3) parts.push('!')
  if (t.importance === 1) parts.push('~')
  if (t.link) parts.push(t.link)
  return parts.join(' ')
}
