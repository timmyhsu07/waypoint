// The city, from data: every workspace owns a plot, every window is a building as tall as its memory, every open
// to do a low block as tall as its length. The app picks the building's shape, so all Chrome windows look alike.

import type { Ws } from '../../kit/hub'
import { lengthMin } from '../../kit/todo'
import { rect, ring, type P2, type Prism } from './iso'

/** The building an app gets. The app's own names differ from the sample's ("Google Chrome", "Code"). */
export type AppKind = 'browser' | 'code' | 'notes' | 'chat' | 'other'
export function kindOf(app: string): AppKind {
  if (/chrome|safari|arc\b|firefox|brave|edge/i.test(app)) return 'browser'
  if (/code|cursor|xcode|zed|pycharm|intellij/i.test(app)) return 'code'
  if (/zotero|obsidian|notability|notes|goodnotes/i.test(app)) return 'notes'
  if (/slack|discord|messages|teams|zoom|wechat/i.test(app)) return 'chat'
  return 'other'
}

export type Building = {
  key: string
  kind: 'window' | 'todo'
  app: AppKind
  index: number
  at: P2
  /** Its ground, in cells, and its height in GB: what the new buildings are drawn from. */
  foot?: { w: number; d: number; gb: number }
  solids: Prism[]
  live: boolean
  /** Closed in Waypoint: only its footprint stays. */
  closed: boolean
  urgent: boolean
}
export type District = { id: string; index: number; plot: P2[]; edge: P2; buildings: Building[] }

/** Ground is 20 cells a side, centered on 0; blocks of 6 with streets of 1. Today has the center block. */
export const HALF = 10
export const PX_PER_GB = 190
/** The new buildings are slimmer, so they stand a little higher. */
export const TOWER_PX_PER_GB = 235
const PX_PER_MIN = 0.26

export type Plot = { x: number; y: number; w: number; h: number; outer: 'n' | 's' | 'e' | 'w' }
const PLOTS: Plot[] = [
  { x: 0, y: 0, w: 13, h: 6, outer: 'n' },
  { x: 14, y: 0, w: 6, h: 13, outer: 'e' },
  { x: 0, y: 14, w: 13, h: 6, outer: 's' },
  { x: 14, y: 14, w: 6, h: 6, outer: 's' },
  { x: 0, y: 7, w: 6, h: 6, outer: 'w' },
  // Workspaces made here settle outside the first blocks.
  { x: 21, y: 0, w: 6, h: 13, outer: 'e' },
  { x: 0, y: 21, w: 13, h: 6, outer: 's' },
]

/** A workspace's plot on the ground centered on 0. */
export const plotAt = (index: number): Plot => ({ ...PLOTS[index], x: PLOTS[index].x - HALF, y: PLOTS[index].y - HALF })
export const PLOT_COUNT = PLOTS.length
/** A plot holds this many of each; a box's header gives the whole count. */
const WINDOWS = 10
const TODOS = 8

/** A box inside a plot, given along its street side and in from its outer edge. */
export function place(p: Plot, along: number, inFrom: number, len: number, deep: number) {
  if (p.outer === 'n') return { x: p.x + along, y: p.y + inFrom, w: len, h: deep }
  if (p.outer === 's') return { x: p.x + along, y: p.y + p.h - inFrom - deep, w: len, h: deep }
  if (p.outer === 'w') return { x: p.x + inFrom, y: p.y + along, w: deep, h: len }
  return { x: p.x + p.w - inFrom - deep, y: p.y + along, w: deep, h: len }
}

export function shape(app: AppKind, x: number, y: number, w: number, h: number, z: number): Prism[] {
  const box = (i: number, z0: number, z1: number): Prism => ({ base: rect(x + i, y + i, w - 2 * i, h - 2 * i), z0, z1 })
  switch (app) {
    case 'browser':
      return [box(0, 0, z * 0.72), box(Math.min(w, h) * 0.18, z * 0.72, z)]
    case 'code':
      return w > h
        ? [{ base: rect(x, y, w * 0.55, h), z0: 0, z1: z }, { base: rect(x + w * 0.55, y, w * 0.45, h), z0: 0, z1: z * 0.8 }]
        : [{ base: rect(x, y, w, h * 0.55), z0: 0, z1: z }, { base: rect(x, y + h * 0.55, w, h * 0.45), z0: 0, z1: z * 0.8 }]
    case 'notes':
      return [{ base: rect(x, y, w, h), z0: 0, z1: z, tops: [z, z, z * 0.74, z * 0.74] }]
    case 'chat':
      return [{ base: ring(x + w / 2, y + h / 2, Math.min(w, h) / 2 + 0.2, 8), z0: 0, z1: z }]
    default:
      return [box(0, 0, z)]
  }
}

export function buildCity(list: Ws[], withTodos = true): District[] {
  return list.slice(0, PLOTS.length).map((ws, index) => {
    const p = plotAt(index)
    const along = p.outer === 'n' || p.outer === 's' ? p.w : p.h
    const shown = ws.windows.slice(0, WINDOWS)
    const cell = along / Math.max(1, shown.length)
    const buildings: Building[] = shown.map((win, i) => {
      const len = Math.max(0.15, Math.min(cell - 0.6, 2.7))
      const r = place(p, cell * i + (cell - len) / 2, 0.5, len, 2.8)
      return {
        key: `${ws.id}:${i}`,
        kind: 'window',
        app: kindOf(win.app),
        index: i,
        at: [r.x + r.w / 2, r.y + r.h / 2],
        foot: { w: Math.min(r.w, 2.15), d: Math.min(r.h, 2.15), gb: win.memGb },
        solids: shape(kindOf(win.app), r.x, r.y, r.w, r.h, win.status === 'closed' ? 2 : win.memGb * PX_PER_GB),
        live: win.status === 'open',
        closed: win.status === 'closed',
        urgent: false,
      }
    })
    const open = withTodos ? ws.todos.filter((t) => !t.done).slice(0, TODOS) : []
    const step = along / Math.max(1, open.length)
    open.forEach((t, i) => {
      const r = place(p, step * i + (step - 1.5) / 2, 4, 1.5, 1.4)
      const z = Math.max(5, lengthMin(t.length) * PX_PER_MIN)
      buildings.push({
        key: `todo:${t.id}`,
        kind: 'todo',
        app: 'other',
        index: i,
        at: [r.x + r.w / 2, r.y + r.h / 2],
        solids: [{ base: rect(r.x, r.y, r.w, r.h), z0: 0, z1: z }],
        live: false,
        closed: false,
        urgent: t.urgent,
      })
    })
    const mid = place(p, along / 2, 0, 0, 0)
    return { id: ws.id, index, plot: rect(p.x, p.y, p.w, p.h), edge: [mid.x, mid.y], buildings }
  })
}

/** The center block: Today as a round tower, one floor per to do, lit from the ground up as they get done. */
export function todayTower(done: number, total: number): { base: Prism; floors: { solid: Prism; lit: boolean }[] } {
  const n = Math.max(1, total)
  const h = Math.min(12, 120 / n)
  return {
    base: { base: rect(-2.7, -2.7, 5.4, 5.4), z0: 0, z1: 9 },
    floors: Array.from({ length: n }, (_, i) => ({
      solid: { base: ring(0, 0, 1.6, 18), z0: 9 + i * h, z1: 9 + (i + 1) * h },
      lit: i < done,
    })),
  }
}
