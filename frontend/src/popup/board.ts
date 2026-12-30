// What the popup's box looks show while nothing is typed: the boxes with their windows and to dos, the open windows by
// last use, and in which order the keys go through them. Pure, so it can be tested without a page.

import type { NodeRow, WindowRow } from '../api'
import type { Item, Provider, Scope } from '../providers/types'
import type { PopupLook } from './looks'

export type Entry = { provider: Provider; item: Item }
export type WinEntry = Entry & { row: WindowRow }
export type BoxId = Scope['node']
/** `open`: the tab of One box that has every open window. */
export type At = BoxId | 'open'
export type Box = { id: BoxId; name: string; ws: string; head: Entry; wins: WinEntry[]; open: number; gb: number; todos: Entry[] }
export type BoardData = { boxes: Box[]; recent: WinEntry[]; commands: Entry[] }

/** Windows a cell of Boxes shows before it says how many more there are. */
export const CELL_ROWS = 4
export const cellRows = (b: Box): WinEntry[] => (b.wins.length > CELL_ROWS + 1 ? b.wins.slice(0, CELL_ROWS) : b.wins)

type Sources = { nodes: Provider & { rows(): NodeRow[] }; windows: Provider & { row(key: string): WindowRow | undefined }; tasks: Provider; commands: Provider }

export function boardOf(s: Sources): BoardData {
  const wins = (scope: Scope | null): WinEntry[] =>
    s.windows.search('', scope).flatMap((item) => {
      const row = s.windows.row(item.key)
      return row ? [{ provider: s.windows, item, row }] : []
    })
  const recent = wins(null)
  const rank = new Map(recent.map((w, i) => [w.item.key, i]))
  const at = (w: WinEntry) => rank.get(w.item.key) ?? recent.length
  const boxes = s.nodes.search('', null).flatMap((item): Box[] => {
    const id: BoxId = item.key === 'node:unsorted' ? 'unsorted' : Number(item.key.slice('node:'.length))
    const mine = wins({ node: id }).sort((a, b) => at(a) - at(b))
    if (id === 'unsorted' && mine.length === 0) return []
    return [{
      id, name: item.title, ws: item.title.toLowerCase(), head: { provider: s.nodes, item }, wins: mine,
      open: mine.filter((w) => w.row.mode === 'bar').length,
      gb: mine.reduce((n, w) => n + (w.row.mode === 'bar' ? (w.row.mem_mb ?? 0) : 0), 0) / 1024,
      todos: s.tasks.search('', { node: id }).map((t) => ({ provider: s.tasks, item: t })),
    }]
  })
  return { boxes, recent, commands: s.commands.search('', null).map((item) => ({ provider: s.commands, item })) }
}

/** The rows in the order they stand. */
export function flatOf(look: PopupLook, b: BoardData, at: At): Entry[] {
  const box = b.boxes.find((x) => x.id === at)
  if (look === 'boxes') return [...b.boxes.flatMap((x) => [x.head, ...cellRows(x)]), ...b.commands]
  if (look === 'columns') return [...b.boxes.map((x) => x.head), ...(box?.wins ?? []), ...(box?.todos ?? [])]
  if (look === 'single') return at === 'open' ? b.recent : [...(box?.wins ?? []), ...(box?.todos ?? [])]
  return [...b.recent, ...b.boxes.map((x) => x.head), ...b.commands]
}

/** Where a show starts: on the window before the one I came from, as in Cmd-Tab, and in its box. */
export function startOf(look: PopupLook, b: BoardData): { at: At; key: string | undefined } {
  const w = b.recent[1] ?? b.recent[0]
  const at: At = look === 'single' ? 'open' : (w ? (w.row.node_id ?? 'unsorted') : (b.boxes[0]?.id ?? 'unsorted'))
  return { at, key: w?.item.key }
}

export type Rect = { left: number; right: number; top: number; bottom: number }
export type Dir = 'up' | 'down' | 'left' | 'right'
export const DIRS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

/** The nearest place in a direction, the ones straight ahead first; stays where it is at an edge. */
export function nearest(rects: (Rect | null)[], from: number, dir: Dir): number {
  const a = rects[from]
  if (!a) return from
  const flat = dir === 'left' || dir === 'right'
  let best = from
  let least = Infinity
  rects.forEach((r, i) => {
    if (!r || i === from) return
    const gap = { down: r.top - a.bottom, up: a.top - r.bottom, right: r.left - a.right, left: a.left - r.right }[dir]
    if (gap < -2) return
    const [r0, r1, a0, a1] = flat ? [r.top, r.bottom, a.top, a.bottom] : [r.left, r.right, a.left, a.right]
    const aside = Math.max(0, r0 - a1, a0 - r1)
    const s = gap + aside * 4 + Math.abs(r0 - a0) * 0.05
    if (s < least) [least, best] = [s, i]
  })
  return best
}
