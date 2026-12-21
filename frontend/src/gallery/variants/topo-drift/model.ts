// Topo drift: what raises the ground on each page, from the demo's view. Pure (model.test.ts).
//   Map: each workspace is a rise as tall as its live memory (GB); each open to do is a small peak beside it.
//   Today: the hours 8 AM to 10 PM left to right; events are raised ground, to dos due today are planned into
//   the free time after now as low rises, and the rest of the free time is calm water.
//   Notes: the open note's workspace, alone.

import type { DemoView, WorkspaceView } from '../../demo'
import type { SampleEvent } from '../../sample'
import type { Source } from './field'

export const DAY_START = 8
export const DAY_END = 22
/** The hours band leaves a margin at each side. */
const X0 = 0.045
const X1 = 0.955

export function hourX(h: number): number {
  return X0 + ((h - DAY_START) / (DAY_END - DAY_START)) * (X1 - X0)
}

export function hour12(h: number): string {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60) % 24
  const mm = total % 60
  const ap = hh < 12 ? 'AM' : 'PM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return mm === 0 ? `${h12} ${ap}` : `${h12}:${String(mm).padStart(2, '0')} ${ap}`
}

export function span(min: number): string {
  const m = Math.round(min)
  if (m < 60) return `${m}m`
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`
}

export const liveGb = (w: WorkspaceView) => w.windows.filter((x) => x.mode === 'live').reduce((n, x) => n + x.memGb, 0)
export const gb = (n: number) => `${n.toFixed(1)} GB`

/** Where each workspace rises on the Map (Today is the calm at the center). */
export const RISES: Record<string, { x: number; y: number }> = {
  research: { x: 0.2, y: 0.3 },
  prep: { x: 0.5, y: 0.14 },
  academic: { x: 0.8, y: 0.3 },
  realtorch: { x: 0.23, y: 0.66 },
  internships: { x: 0.77, y: 0.66 },
}
/** The Map's width over its height, for round rises. */
const ASPECT = 1.55

type Todo = DemoView['todos'][number]

function todoPeaks(ws: WorkspaceView, at: { x: number; y: number }, scale = 1): Source[] {
  const list = ws.todos
  return list.map((t, i) => {
    const a = (-150 + i * 62) * (Math.PI / 180)
    const r = 0.085 * scale
    return {
      id: `todo:${t.id}`,
      x: at.x + Math.cos(a) * r,
      y: at.y + Math.sin(a) * r * ASPECT,
      h: t.done ? 0 : t.urgent ? 0.34 : 0.24,
      sx: 0.016 * scale,
      sy: 0.016 * scale * ASPECT,
      name: t.text,
      detail: `${ws.name}, ${t.when === 'Today' ? 'due today' : `due ${t.when}`}${t.length ? `, ${t.length}` : ''}${t.urgent ? ', urgent' : ''}`,
    }
  })
}

export const asleepGb = (w: WorkspaceView) => w.windows.filter((x) => x.mode !== 'live').reduce((n, x) => n + x.memGb, 0)
/** A rise's elevation: live memory, plus 40% of what sleeping windows still hold. */
export const elevation = (w: WorkspaceView) => liveGb(w) + asleepGb(w) * 0.4

function rise(ws: WorkspaceView, at: { x: number; y: number }, scale = 1): Source {
  const live = liveGb(ws)
  return {
    id: `ws:${ws.id}`,
    x: at.x,
    y: at.y,
    h: Math.max(0.02, elevation(ws)),
    sx: 0.062 * scale,
    sy: 0.062 * scale * ASPECT,
    name: ws.name,
    detail: `${gb(live)} live, ${gb(asleepGb(ws))} asleep`,
  }
}

export function mapSources(v: DemoView): Source[] {
  const out: Source[] = []
  for (const ws of v.workspaces) {
    const at = RISES[ws.id]
    if (!at) continue
    out.push(rise(ws, at), ...todoPeaks(ws, at))
  }
  return out
}

export function notesSources(ws: WorkspaceView): Source[] {
  const at = { x: 0.84, y: 0.5 }
  return [rise(ws, at, 2.2), ...todoPeaks(ws, at, 2.2)]
}

// ---- Today

export type Block = { start: number; end: number }
export type Planned = { todo: Todo; start: number; end: number }

const lengthMin = (l: string) => (l.endsWith('h') ? parseFloat(l) * 60 : l.endsWith('m') ? parseFloat(l) : 30)

/** Today's events, in time order (day 0 of the sample week). */
export function todayEvents(v: DemoView): SampleEvent[] {
  return v.week.events.filter((e) => e.day === 0 && e.kind === 'event').sort((a, b) => a.start - b.start)
}

/** Free time: the gaps between today's events. */
export function freeBlocks(events: SampleEvent[]): Block[] {
  const out: Block[] = []
  for (let i = 1; i < events.length; i++) {
    const start = events[i - 1].end
    const end = events[i].start
    if (end - start >= 0.25) out.push({ start, end })
  }
  return out
}

/** To dos due today, planned in order into the free time after now. Done ones keep their place (they settle). */
export function plan(todos: Todo[], free: Block[], now: number): Planned[] {
  const out: Planned[] = []
  const blocks = free.map((b) => ({ start: Math.max(b.start, now), end: b.end })).filter((b) => b.end > b.start)
  let bi = 0
  let at = blocks[0]?.start ?? now
  for (const t of todos.filter((x) => x.when === 'Today')) {
    const len = lengthMin(t.length) / 60
    while (bi < blocks.length && at + len > blocks[bi].end) {
      bi++
      at = blocks[bi]?.start ?? at
    }
    if (bi >= blocks.length) break
    out.push({ todo: t, start: at, end: at + len })
    at += len
  }
  return out
}

/** An event's height: its length, plus the load of open to dos in its workspace. */
export function eventHeight(e: SampleEvent, todos: Todo[]): number {
  const hours = e.end - e.start
  const load = todos.filter((t) => !t.done && t.ws === e.ws).length
  return 0.4 + 0.35 * Math.min(1, hours / 1.5) + 0.08 * Math.min(4, load)
}

export function daySources(events: SampleEvent[], planned: Planned[], todos: Todo[] = []): Source[] {
  const ev: Source[] = events.map((e) => {
    const hours = e.end - e.start
    const load = todos.filter((t) => !t.done && t.ws === e.ws).length
    return {
      id: `ev:${e.start}:${e.title}`,
      x: (hourX(e.start) + hourX(e.end)) / 2,
      y: 0.5,
      h: eventHeight(e, todos),
      sx: (hourX(e.end) - hourX(e.start)) / 2,
      sy: 0.2,
      shape: 'box',
      name: e.title,
      detail: `${hour12(e.start)} to ${hour12(e.end)}, ${span(hours * 60)}, ${load} open to do${load === 1 ? '' : 's'} in its workspace`,
    }
  })
  const td: Source[] = planned.map((p) => ({
    id: `todo:${p.todo.id}`,
    x: (hourX(p.start) + hourX(p.end)) / 2,
    y: 0.5,
    h: p.todo.done ? 0 : p.todo.urgent ? 0.42 : 0.3,
    sx: (hourX(p.end) - hourX(p.start)) / 2,
    sy: 0.1,
    shape: 'box',
    name: p.todo.text,
    detail: `To do, planned ${hour12(p.start)} to ${hour12(p.end)}${p.todo.done ? ', done' : ''}`,
  }))
  return [...ev, ...td]
}

export type CalmSpan = { start: number; end: number; x0: number; x1: number; y0: number; y1: number }

/** Free time not taken by an open planned to do, as calm water (fractions of the band), kept clear of the
 *  slopes of the events beside it. */
export function calmSpans(free: Block[], planned: Planned[]): CalmSpan[] {
  const taken = planned.filter((p) => !p.todo.done)
  const out: CalmSpan[] = []
  for (const b of free) {
    let cuts: Block[] = [b]
    for (const t of taken) {
      cuts = cuts.flatMap((c) => {
        if (t.end <= c.start || t.start >= c.end) return [c]
        const parts: Block[] = []
        if (t.start > c.start) parts.push({ start: c.start, end: t.start })
        if (t.end < c.end) parts.push({ start: t.end, end: c.end })
        return parts
      })
    }
    for (const c of cuts) {
      const x0 = hourX(c.start) + 0.022
      const x1 = hourX(c.end) - 0.022
      if (x1 - x0 > 0.01) out.push({ start: c.start, end: c.end, x0, x1, y0: 0.22, y1: 0.78 })
    }
  }
  return out
}

/** Where a free block's label sits: the middle of its widest calm piece, else the block's middle. */
export function freeLabelAt(b: Block, calm: CalmSpan[]): number {
  const inside = calm.filter((c) => c.start >= b.start - 1e-6 && c.end <= b.end + 1e-6)
  if (!inside.length) return hourX((b.start + b.end) / 2)
  const wide = inside.reduce((a, c) => (c.x1 - c.x0 > a.x1 - a.x0 ? c : a))
  return (wide.x0 + wide.x1) / 2
}
