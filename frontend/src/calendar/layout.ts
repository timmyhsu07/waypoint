// B1: where each event sits in a day column of the week grid. Positions are percent of the hours shown (8 AM
// to 10 PM), so the grid can take any height; events that overlap each other share the width in lanes. An event wholly before or after the hours shown gets a short marker at that edge, so it
// is still seen and clickable. All-day events go to the row above the grid.

import type { CalDay, CalEvent } from '../api'

export type Placed = {
  kind: 'event'
  /** Percent of the hours shown, from the top. */
  top: number
  height: number
  lane: number
  lanes: number
  /** Lanes the block may widen over to the right (1 = its own lane only). */
  span: number
  /** Set when the event is wholly before the first hour or after the last one. */
  edge?: 'before' | 'after'
  start: string
  end: string
  event: CalEvent
}

/** A wholly-outside event's marker, in minutes of the grid. */
const EDGE_MIN = 20

/** An event is laid out as at least this long, as it draws at least about this tall. */
export const MIN_DRAWN_MIN = 30

function minutesInto(day: string, iso: string): number {
  const midnight = new Date(`${day}T00:00:00`).getTime()
  return (new Date(iso).getTime() - midnight) / 60_000
}

type Span = { s: number; e: number; item: Omit<Placed, 'top' | 'height' | 'lane' | 'lanes' | 'span'> }

export function layout(day: CalDay, from = 8, to = 22): { allDay: CalEvent[]; items: Placed[] } {
  const lo = from * 60
  const hi = to * 60
  const allDay: CalEvent[] = []
  const spans: Span[] = []

  const span = (start: string, end: string, item: Span['item']): Span => {
    const s = minutesInto(day.date, start)
    const e = minutesInto(day.date, end)
    if (e <= lo) return { s: lo, e: lo + EDGE_MIN, item: { ...item, edge: 'before' } }
    if (s >= hi) return { s: hi - EDGE_MIN, e: hi, item: { ...item, edge: 'after' } }
    return { s: Math.max(s, lo), e: Math.min(e, hi), item }
  }
  const place = (sp: Span, lane: number): Placed => ({
    ...sp.item,
    top: ((sp.s - lo) / (hi - lo)) * 100,
    height: ((sp.e - sp.s) / (hi - lo)) * 100,
    lane,
    lanes: 1,
    span: 1,
  })
  for (const ev of day.events) {
    if (ev.all_day) allDay.push(ev)
    else spans.push(span(ev.start, ev.end, { kind: 'event', start: ev.start, end: ev.end, event: ev }))
  }
  const items: Placed[] = []

  // Lanes use the drawn extent (at least MIN_DRAWN_MIN); a block widens over free lanes to its right.
  const drawnEnd = (sp: Span) => (sp.item.edge ? sp.e : Math.max(sp.e, sp.s + MIN_DRAWN_MIN))
  spans.sort((a, b) => a.s - b.s || drawnEnd(b) - drawnEnd(a))
  let run: { p: Placed; s: number; e: number }[] = []
  let laneEnds: number[] = []
  let runEnd = -Infinity
  const close = () => {
    for (const r of run) {
      r.p.lanes = laneEnds.length
      let w = 1
      while (r.p.lane + w < laneEnds.length) {
        const l = r.p.lane + w
        if (run.some((o) => o.p.lane === l && o.s < r.e && o.e > r.s)) break
        w++
      }
      r.p.span = w
    }
    run = []
    laneEnds = []
  }
  for (const sp of spans) {
    const de = drawnEnd(sp)
    if (sp.s >= runEnd) close()
    let lane = laneEnds.findIndex((end) => end <= sp.s)
    if (lane < 0) lane = laneEnds.push(de) - 1
    else laneEnds[lane] = de
    runEnd = run.length === 0 ? de : Math.max(runEnd, de)
    const p = place(sp, lane)
    run.push({ p, s: sp.s, e: de })
    items.push(p)
  }
  close()
  return { allDay, items }
}
