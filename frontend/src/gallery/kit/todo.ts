// Gallery kit: a to do as one typed line, with the app's own parser. Pure (model.test.ts).

import { parseTask } from '../../tasks/parse'
import type { DemoView } from '../demo'

export type Todo = DemoView['todos'][number]
export type Boxes = { id: number; name: string }[]
export type Typed = { title: string; box: string | null; when: string | null; length: string; urgent: boolean; low: boolean }

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function lengthText(min: number | null): string {
  if (min === null) return ''
  return min >= 60 && min % 30 === 0 ? `${min / 60}h` : `${min}m`
}
export const lengthMin = (l: string) => (l.endsWith('h') ? parseFloat(l) * 60 : l.endsWith('m') ? parseFloat(l) : 0)

/** What a typed line will save, or why it can't be read yet. */
export function readLine(text: string, boxes: Boxes, today: string): { ok: true; typed: Typed } | { ok: false; error: string } {
  const p = parseTask(text, boxes, today)
  if (!p.ok) return p
  const t = p.task
  const when = t.due === null ? null : t.due === today ? 'Today' : DAY[new Date(`${t.due}T12:00:00`).getDay()]
  return {
    ok: true,
    typed: { title: t.title, box: boxes.find((b) => b.id === t.node_id)?.name ?? null, when, length: lengthText(t.minutes), urgent: t.importance === 3, low: t.importance === 1 },
  }
}

/** A to do back as the line that makes it, for editing in place. */
export function toLine(t: Todo): string {
  const day = t.when === 'Today' ? 'today' : DAY.includes(t.when) ? t.when.toLowerCase() : ''
  // The parser matches a box without its spaces ("#SideQuest"); a to do with no box has no token.
  const box = t.wsName.replace(/\s+/g, '')
  return [t.text, box ? `#${box}` : '', day, t.length, t.urgent ? '!' : ''].filter(Boolean).join(' ')
}

export const isLate = (t: { when: string }) => /late|stale/i.test(t.when)
/** "Late 9d" or "1d late" in plain words; any other day as it is. */
export const whenWords = (when: string) => {
  const n = isLate({ when }) && /(\d+)d/.exec(when)?.[1]
  return n ? `${n} ${n === '1' ? 'day' : 'days'} late` : when
}
export const dueText = (when: string) => (when === 'Today' ? 'due today' : isLate({ when }) ? whenWords(when).toLowerCase() : when === 'No date' ? 'no date' : `due ${when}`)
