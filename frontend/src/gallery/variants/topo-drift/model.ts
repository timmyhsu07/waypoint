// Topo drift: what raises the ground on each page, from the hub. Pure (model.test.ts).
//   Map: each workspace is a mountain as tall as the memory it holds (GB); each open to do is a knoll beside it.
//   Workspaces: one workspace up close, every window its own summit.
//   Today: the hours 8 AM to 10 PM left to right; events are raised ground, to dos due today are planned into
//   the free time after now as low rises, and the rest of the free time is calm water.
//   Notes: the open note's workspace, alone.

import type { SampleEvent } from '../../sample'
import type { Link, Source } from './field'
import type { Win, Ws } from '../../kit/hub'
import { dueText, type Todo } from '../../kit/todo'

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

const sum = (l: Win[], s: Win['status']) => l.filter((x) => x.status === s).reduce((n, x) => n + x.memGb, 0)
export const liveGb = (w: Ws) => sum(w.windows, 'open')
export const asleepGb = (w: Ws) => sum(w.windows, 'asleep')
export const gb = (n: number) => `${n.toFixed(1)} GB`
/** Elevation: the memory a workspace holds now. Sleeping windows keep 40% of theirs, closed ones none. */
export const ASLEEP_KEEPS = 0.4
export const elevation = (w: Ws) => liveGb(w) + asleepGb(w) * ASLEEP_KEEPS

export type Place = { x: number; y: number }
/** Where each workspace rises on the Map until it is moved; Today lies on the lake between them. */
export const RISES: Record<string, Place> = {
  research: { x: 0.18, y: 0.25 },
  prep: { x: 0.5, y: 0.12 },
  academic: { x: 0.82, y: 0.25 },
  realtorch: { x: 0.18, y: 0.69 },
  internships: { x: 0.82, y: 0.69 },
}
const SPARE: Place[] = [{ x: 0.5, y: 0.88 }, { x: 0.32, y: 0.9 }, { x: 0.68, y: 0.9 }]
export const HUB: Place = { x: 0.5, y: 0.54 }

export function placesOf(list: Ws[], moved: Record<string, Place>): Record<string, Place> {
  let spare = 0
  return Object.fromEntries(list.map((w) => [w.id, moved[w.id] ?? RISES[w.id] ?? SPARE[spare++ % SPARE.length]]))
}

const todoDetail = (t: Todo) => `${t.wsName}, ${dueText(t.when)}${t.length ? `, ${t.length}` : ''}${t.urgent ? ', urgent' : ''}`

/** Open to dos as knolls on the shoulders of their mountain; a done one settles to nothing. */
function knolls(w: Ws, at: Place, r: number, aspect: number, size: number, h: number): Source[] {
  return w.todos.map((t, i) => {
    const a = (-158 + i * 47) * (Math.PI / 180)
    return {
      id: `todo:${t.id}`,
      x: at.x + Math.cos(a) * r,
      y: at.y + Math.sin(a) * r * aspect,
      h: t.done ? 0 : t.urgent ? h * 1.5 : h,
      sx: size,
      sy: size * aspect,
      name: t.text,
      detail: todoDetail(t),
      shape: 'knoll',
    }
  })
}

function rise(w: Ws, at: Place, s: number, aspect: number): Source {
  return { id: `ws:${w.id}`, x: at.x, y: at.y, h: Math.max(0.05, elevation(w)), sx: s, sy: s * aspect, name: w.name, detail: `${gb(liveGb(w))} live, ${gb(asleepGb(w))} asleep` }
}

/** The Map's land is about this much wider than tall. */
const MAP_ASPECT = 1.36

export function mapSources(list: Ws[], places: Record<string, Place>, hub: Place): Source[] {
  const out: Source[] = [{ id: 'today', x: hub.x, y: hub.y, h: -0.34, sx: 0.2, sy: 0.25, name: 'Today', detail: 'the lake', shape: 'basin' }]
  for (const w of list) {
    const at = places[w.id]
    out.push(rise(w, at, 0.082, MAP_ASPECT), ...knolls(w, at, 0.088, MAP_ASPECT, 0.011, 0.13))
  }
  return out
}

/** Ranges between neighbours: each workspace joins its nearest one or two over a saddle, clear of the lake. */
export function mapLinks(list: Ws[], places: Record<string, Place>): Link[] {
  const out: Link[] = []
  const seen = new Set<string>()
  for (const w of list) {
    const a = places[w.id]
    const near = list
      .filter((x) => x.id !== w.id)
      .map((x) => ({ x, d: Math.hypot((places[x.id].x - a.x) * MAP_ASPECT, places[x.id].y - a.y) }))
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
    for (const { x, d } of near) {
      const key = [w.id, x.id].sort().join(' ')
      if (seen.has(key) || d > 0.62) continue
      seen.add(key)
      out.push({ a: `ws:${w.id}`, b: `ws:${x.id}`, h: Math.min(0.62, Math.max(0.2, (elevation(w) + elevation(x)) * 0.24)) })
    }
  }
  return out
}

/** One workspace up close: every window is its own summit, as tall as the memory it holds. */
export const CLOSE_UP: Place[] = [{ x: 0.42, y: 0.33 }, { x: 0.73, y: 0.24 }, { x: 0.61, y: 0.62 }, { x: 0.87, y: 0.52 }, { x: 0.4, y: 0.8 }, { x: 0.82, y: 0.84 }]
export const winHeight = (w: Win) => (w.status === 'open' ? w.memGb : w.status === 'asleep' ? w.memGb * ASLEEP_KEEPS : 0)

export function closeSources(w: Ws): Source[] {
  const aspect = 1.12
  const wins = w.windows.slice(0, CLOSE_UP.length).map((x, i): Source => ({
    id: `win:${x.key}`,
    ...CLOSE_UP[i],
    h: winHeight(x),
    sx: 0.105,
    sy: 0.105 * aspect,
    name: `${x.app}, ${x.title}`,
    detail: x.status === 'open' ? `awake, ${x.memGb.toFixed(2)} GB` : x.status,
  }))
  const at = CLOSE_UP[0]
  return [...wins, ...knolls(w, at, 0.16, aspect, 0.016, 0.05)]
}
export function closeLinks(w: Ws): Link[] {
  const ids = w.windows.slice(0, CLOSE_UP.length).filter((x) => winHeight(x) > 0).map((x) => ({ id: `win:${x.key}`, h: winHeight(x) }))
  return ids.slice(1).map((b, i) => ({ a: ids[i].id, b: b.id, h: Math.min(ids[i].h, b.h) * 0.75 }))
}

/** The workspace behind a reading page: one mountain at the side. */
export function behindSources(w: Ws, at: Place): Source[] {
  return [rise(w, at, 0.15, 1.6), ...knolls(w, at, 0.15, 1.6, 0.02, 0.14)]
}

// ---- Today

export type Block = { start: number; end: number }
export type Planned = { todo: Todo; start: number; end: number }

const lengthMin = (l: string) => (l.endsWith('h') ? parseFloat(l) * 60 : l.endsWith('m') ? parseFloat(l) : 30)

/** Today's events, in time order (day 0 of the sample week). */
export function todayEvents(week: SampleEvent[]): SampleEvent[] {
  return week.filter((e) => e.day === 0 && e.kind === 'event').sort((a, b) => a.start - b.start)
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

export function daySources(events: SampleEvent[], planned: Planned[], todos: Todo[], calm: CalmSpan[]): Source[] {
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
  // Free time is low ground that fills with water.
  const free: Source[] = calm.map((c) => ({
    id: `free:${c.start}`,
    x: (c.x0 + c.x1) / 2,
    y: 0.52,
    h: -0.4,
    sx: (c.x1 - c.x0) / 2,
    sy: 0.27,
    shape: 'basin',
    name: `${span((c.end - c.start) * 60)} free`,
    detail: `${hour12(c.start)} to ${hour12(c.end)}`,
  }))
  return [...free, ...ev, ...td]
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
