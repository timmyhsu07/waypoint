// N1: what each box on the map shows. Kept apart from the page so it can be tested.

import type { NodeRow, Task, WindowRow } from '../api'
import type { BoxId } from './layout'

export type BoxView = { id: BoxId; name: string; windows: WindowRow[]; closed: number; todos: number }

/** N5: a window's mode in plain words. */
export function modeLabel(mode: WindowRow['mode']): 'OPEN' | 'HIDDEN' | 'CLOSED' {
  return mode === 'bar' ? 'OPEN' : mode === 'stored' ? 'HIDDEN' : 'CLOSED'
}

/**
 * Every box, then Unsorted when it has windows. A box lists its open and hidden windows, latest first, then its
 * closed ones (a click reopens them), newest closed first; it counts its open to dos, and Unsorted counts the to
 * dos in no box.
 */
export function boxViews(d: { nodes: NodeRow[]; windows: WindowRow[]; tasks: Task[] }): BoxView[] {
  const open = d.windows
    .filter((w) => w.mode !== 'closed')
    .sort((a, b) => (b.focused_ms ?? -1) - (a.focused_ms ?? -1))
  const closed = d.windows
    .filter((w) => w.mode === 'closed')
    .sort((a, b) => (b.closed_ms ?? -1) - (a.closed_ms ?? -1))
  const all = [...open, ...closed]
  const todos = (id: number | null) => d.tasks.filter((t) => t.status === 'open' && t.node_id === id).length
  const view = (id: BoxId, name: string, node: number | null): BoxView => {
    const windows = all.filter((w) => w.node_id === node)
    return { id, name, windows, closed: windows.filter((w) => w.mode === 'closed').length, todos: todos(node) }
  }
  const boxes = d.nodes.map((n) => view(n.id, n.name, n.id))
  const unsorted = view('unsorted', 'Unsorted', null)
  if (unsorted.windows.length > 0) boxes.push(unsorted)
  return boxes
}

/** N4: the node_id a window dropped on a box gets (null for Unsorted), or undefined when it's already there. */
export function dropTarget(box: BoxId, current: number | null): number | null | undefined {
  const target = box === 'unsorted' ? null : box
  return target === current ? undefined : target
}
