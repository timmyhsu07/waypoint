// Topo expedition: where things stand on the land. Workspaces are regions (a hill whose height is their load),
// Today is base camp (flat ground), notes are markers in their folder's region, and today's plan is a trail
// from camp outward through its stops in order. Pure, so the order and the "next stop" are tested.

import type { SampleEvent, SampleNote, WorkspaceId } from '../../sample'
import type { Field, Hill } from './terrain'

export type Pt = { x: number; y: number }

export const CAMP: Pt = { x: 1180, y: 860 }
export const REGION_AT: Record<WorkspaceId, Pt> = {
  research: { x: 600, y: 460 },
  academic: { x: 1800, y: 420 },
  internships: { x: 1980, y: 1120 },
  realtorch: { x: 500, y: 1200 },
  prep: { x: 1240, y: 1360 },
}
/** Each region's second, lower summit: an offset from the first. */
const SPUR: Record<WorkspaceId, Pt> = {
  research: { x: -170, y: 150 },
  academic: { x: 190, y: 170 },
  internships: { x: -120, y: -190 },
  realtorch: { x: 180, y: -120 },
  prep: { x: -220, y: -40 },
}

export function lengthMin(l: string): number {
  return l.endsWith('h') ? parseFloat(l) * 60 : l.endsWith('m') ? parseFloat(l) : 0
}

type TodoLike = { id: string; text: string; ws: WorkspaceId; length: string; when: string; done: boolean; urgent: boolean }
type RegionLike = { id: WorkspaceId; todos: TodoLike[] }

/** Load in hours per region: open to dos plus today's events there. */
export function regionLoad(regions: RegionLike[], today: SampleEvent[]): Record<WorkspaceId, number> {
  const out = {} as Record<WorkspaceId, number>
  for (const r of regions) {
    const todo = r.todos.filter((t) => !t.done).reduce((n, t) => n + lengthMin(t.length) / 60, 0)
    const ev = today.filter((e) => e.ws === r.id && e.kind === 'event').reduce((n, e) => n + (e.end - e.start), 0)
    out[r.id] = Math.round((todo + ev) * 100) / 100
  }
  return out
}

export function fieldOf(load: Record<WorkspaceId, number>): Field {
  const hills: Hill[] = []
  for (const id of Object.keys(REGION_AT) as WorkspaceId[]) {
    const a = load[id] ?? 0
    const p = REGION_AT[id]
    const sigma = 140 + 16 * Math.min(8, a)
    hills.push({ x: p.x, y: p.y, amp: a, sigma })
    hills.push({ x: p.x + SPUR[id].x, y: p.y + SPUR[id].y, amp: a * 0.45, sigma: sigma * 0.6 })
  }
  return { hills, flats: [{ x: CAMP.x, y: CAMP.y, r: 230 }] }
}

export type Stop = {
  key: string
  kind: 'event' | 'todo' | 'now'
  title: string
  ws: WorkspaceId | null
  /** Decimal hours; null for a to do (any time today). */
  start: number | null
  end: number | null
  length: string
  done: boolean
  past: boolean
  next: boolean
  at: Pt
}

/** Stop spots around a summit, clear of the region's name (which sits to the summit's right). */
const SPOTS = [-2.3, 2.5, -1.25, 1.35, 3.1, -0.4]
function around(c: Pt, k: number, r = 160): Pt {
  const a = SPOTS[k % SPOTS.length]
  const rr = r + Math.floor(k / SPOTS.length) * 70
  return { x: Math.round(c.x + Math.cos(a) * rr), y: Math.round(c.y + Math.sin(a) * rr) }
}

/**
 * Today's plan in order: past events, where you are now, the to dos due today (any time, done in the free
 * hours ahead), then the events still to come. The next stop is the first one ahead that is not done.
 */
export function trail(
  events: (SampleEvent & { key: string; done: boolean })[],
  todos: TodoLike[],
  hour: number,
  nowLabel: string,
): Stop[] {
  const used: Partial<Record<WorkspaceId, number>> = {}
  const place = (ws: WorkspaceId) => {
    const k = used[ws] ?? 0
    used[ws] = k + 1
    return around(REGION_AT[ws], k)
  }
  const sorted = [...events].sort((a, b) => a.start - b.start)
  const past = sorted.filter((e) => e.end <= hour)
  const ahead = sorted.filter((e) => e.end > hour)
  const ev = (e: (typeof sorted)[number], isPast: boolean): Stop => ({
    key: e.key, kind: 'event', title: e.title, ws: e.ws, start: e.start, end: e.end,
    length: `${Math.round((e.end - e.start) * 60)}m`, done: e.done, past: isPast, next: false, at: place(e.ws),
  })
  const before = past.map((e) => ev(e, true))
  const todoStops: Stop[] = todos.map((t) => ({
    key: t.id, kind: 'todo', title: t.text, ws: t.ws, start: null, end: null, length: t.length, done: t.done, past: false, next: false, at: place(t.ws),
  }))
  const after = ahead.map((e) => ev(e, false))
  // Where you are: between the last stop behind and the next timed stop, by the clock.
  const from = before.length ? before[before.length - 1] : null
  const to = after[0] ?? null
  let at: Pt = CAMP
  if (from && to && from.end !== null && to.start !== null) {
    const f = Math.min(1, Math.max(0, (hour - from.end) / Math.max(0.01, to.start - from.end)))
    at = { x: Math.round(from.at.x + (to.at.x - from.at.x) * f), y: Math.round(from.at.y + (to.at.y - from.at.y) * f) }
  } else if (from) at = { x: Math.round((from.at.x + CAMP.x) / 2), y: Math.round((from.at.y + CAMP.y) / 2) }
  const now: Stop = { key: 'now', kind: 'now', title: nowLabel, ws: null, start: hour, end: hour, length: '', done: false, past: false, next: false, at }
  const list = [...before, now, ...todoStops, ...after]
  const n = list.findIndex((s) => s.kind !== 'now' && !s.past && !s.done)
  if (n >= 0) list[n] = { ...list[n], next: true }
  return list
}

/** A trail through the points: each leg a gentle arc, bending the same way, like a path around the slopes. */
export function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return ''
  let d = `M${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const cx = (a.x + b.x) / 2 - (b.y - a.y) * 0.12
    const cy = (a.y + b.y) / 2 + (b.x - a.x) * 0.12
    d += `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`
  }
  return d
}

const FOLDER_WS: Record<string, WorkspaceId> = { Research: 'research', Academic: 'academic', Internships: 'internships', RealTorch: 'realtorch' }

/** Each note's marker: in its folder's region, on the far side from camp; this week's page sits at camp. */
export function notePlaces(notes: SampleNote[]): Record<string, Pt> {
  const out: Record<string, Pt> = {}
  const used: Record<string, number> = {}
  for (const n of notes) {
    const ws = FOLDER_WS[n.folder]
    if (!ws) {
      const k = used.camp ?? 0
      used.camp = k + 1
      out[n.id] = { x: CAMP.x + 110 + k * 60, y: CAMP.y - 90 }
      continue
    }
    const k = used[ws] ?? 0
    used[ws] = k + 1
    const c = REGION_AT[ws]
    const away = Math.atan2(c.y - CAMP.y, c.x - CAMP.x) + (k - 0.5) * 0.7
    out[n.id] = { x: Math.round(c.x + Math.cos(away) * 260), y: Math.round(c.y + Math.sin(away) * 230) }
  }
  return out
}

export function bbox(pts: Pt[], pad = 0) {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return { x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, x1: Math.max(...xs) + pad, y1: Math.max(...ys) + pad }
}
