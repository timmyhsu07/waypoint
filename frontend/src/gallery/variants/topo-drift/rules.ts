// Topo drift: small pure rules the pages share (model.test.ts).

import type { SampleEvent } from '../../sample'
import { DAY_END, DAY_START } from './model'
import type { Mark } from './profile'
import type { Box } from './settings'

export { CELLS, DAY, STATUS_WORD, addDays, count, loadCells, share, tokenDates, weakestFirst, weekOf, type Pattern } from '../../kit/rules'

export const dayFrac = (h: number) => Math.max(0, Math.min(1, (h - DAY_START) / (DAY_END - DAY_START)))

/** A day's land: low where it is free, a summit over every event as tall as the event is long. */
export function dayMarks(events: SampleEvent[]): Mark[] {
  const list = [...events].sort((a, b) => a.start - b.start)
  const top = (e: SampleEvent) => Math.min(1, 0.36 + (e.end - e.start) * 0.21)
  const mid = (e: SampleEvent) => dayFrac((e.start + e.end) / 2)
  if (!list.length) return [{ x: 0, y: 0.08 }, { x: 0.35, y: 0.12 }, { x: 0.7, y: 0.09 }, { x: 1, y: 0.1 }]
  const marks: Mark[] = []
  const first = mid(list[0])
  if (first > 0) marks.push({ x: 0, y: 0.1 })
  if (first > 0.3) marks.push({ x: first - 0.24, y: 0.12 })
  list.forEach((e, i) => {
    const x = mid(e)
    const prev = list[i - 1]
    if (prev) {
      // The longer the gap between two events, the deeper the valley.
      const gap = x - mid(prev)
      if (gap > 0.5) marks.push({ x: mid(prev) + 0.24, y: 0.12 }, { x: x - 0.24, y: 0.12 })
      else marks.push({ x: x - gap / 2, y: Math.max(0.1, Math.min(top(prev), top(e)) * (0.75 - gap * 1.6)) })
    }
    marks.push({ x, y: top(e) })
  })
  const last = mid(list[list.length - 1])
  if (last < 0.7) marks.push({ x: last + 0.24, y: 0.12 })
  if (last < 1) marks.push({ x: 1, y: 0.1 })
  return marks
}

/** A window's name on a card: the app too, when there is room for both. */
export const winLabel = (w: { title: string; app: string }) => (w.title.length + w.app.length > 19 ? w.title : `${w.title}, ${w.app}`)

export const CARD = { w: 236, h: 64, open: 330, gap: 10, x: 16, y: 16 }
/** The open card is as tall as what it lists. */
export const cardHeight = (windows: number, todos: number, field: boolean) => Math.min(420, CARD.h + 22 + windows * 27 + (todos ? 13 + todos * 27 : 0) + (field ? 78 : 0))
/** Workspace cards stack down the left until one is moved; the selected one opens. */
export function stack(ids: string[], selected: string, own: Record<string, Box>, open = CARD.open): Record<string, Required<Box>> {
  let y = CARD.y
  const out: Record<string, Required<Box>> = {}
  for (const id of ids) {
    const o = own[id]
    const h = o?.h ?? (id === selected ? open : CARD.h)
    if (o) out[id] = { x: o.x, y: o.y, w: o.w ?? CARD.w, h }
    else {
      out[id] = { x: CARD.x, y, w: CARD.w, h }
      y += h + CARD.gap
    }
  }
  return out
}
