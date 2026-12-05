// B1: where each event and free block sits in a day column of the week grid. Positions are percent of the
// hours shown (08:00 to 22:00), so the grid can take any height. Free blocks come first, at full width, behind
// the events (an event shown as free or declined can lie inside one); events that overlap each other share
// the width in lanes. An event wholly before or after the hours shown gets a short marker at that edge, so it
// is still seen and clickable. All-day events go to the row above the grid.

import type { CalDay, CalEvent } from '../api'

export type Placed = {
  kind: 'event' | 'free'
  /** Percent of the hours shown, from the top. */
  top: number
  height: number
  lane: number
  lanes: number
  /** Set when the event is wholly before the first hour or after the last one. */
  edge?: 'before' | 'after'
  start: string
  end: string
  event?: CalEvent
}

/** A wholly-outside event's marker, in minutes of the grid. */
const EDGE_MIN = 20

function minutesInto(day: string, iso: string): number {
  const midnight = new Date(`${day}T00:00:00`).getTime()
  return (new Date(iso).getTime() - midnight) / 60_000
}

type Span = { s: number; e: number; item: Omit<Placed, 'top' | 'height' | 'lane' | 'lanes'> }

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
  })
  for (const ev of day.events) {
    if (ev.all_day) allDay.push(ev)
    else spans.push(span(ev.start, ev.end, { kind: 'event', start: ev.start, end: ev.end, event: ev }))
  }
  const items: Placed[] = day.free.map((f) => place(span(f.start, f.end, { kind: 'free', start: f.start, end: f.end }), 0))

  // Lanes: within each run of overlapping events, each takes the first lane free at its start.
  spans.sort((a, b) => a.s - b.s || b.e - a.e)
  let run: Placed[] = []
  let laneEnds: number[] = []
  let runEnd = -Infinity
  const close = () => {
    for (const p of run) p.lanes = laneEnds.length
    run = []
    laneEnds = []
  }
  for (const sp of spans) {
    if (sp.s >= runEnd) close()
    let lane = laneEnds.findIndex((end) => end <= sp.s)
    if (lane < 0) lane = laneEnds.push(sp.e) - 1
    else laneEnds[lane] = sp.e
    runEnd = run.length === 0 ? sp.e : Math.max(runEnd, sp.e)
    const p = place(sp, lane)
    run.push(p)
    items.push(p)
  }
  close()
  return { allDay, items }
}
