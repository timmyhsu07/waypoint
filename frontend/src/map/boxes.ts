// N1: what each box on the map shows. Kept apart from the page so it can be tested.

import type { NodeRow, Task, WindowRow } from '../api'
import type { BoxId } from './layout'

export type BoxView = { id: BoxId; name: string; windows: WindowRow[]; todos: number }

/**
 * Every box, then Unsorted when it has windows. A box lists its open and stored windows, latest first (closed
 * ones aren't drawn), and counts its open to dos; Unsorted counts the to dos in no box.
 */
export function boxViews(d: { nodes: NodeRow[]; windows: WindowRow[]; tasks: Task[] }): BoxView[] {
  const open = d.windows
    .filter((w) => w.mode !== 'closed')
    .sort((a, b) => (b.focused_ms ?? -1) - (a.focused_ms ?? -1))
  const todos = (id: number | null) => d.tasks.filter((t) => t.status === 'open' && t.node_id === id).length
  const boxes: BoxView[] = d.nodes.map((n) => ({
    id: n.id,
    name: n.name,
    windows: open.filter((w) => w.node_id === n.id),
    todos: todos(n.id),
  }))
  const unsorted = open.filter((w) => w.node_id === null)
  if (unsorted.length > 0) boxes.push({ id: 'unsorted', name: 'Unsorted', windows: unsorted, todos: todos(null) })
  return boxes
}

/** N4: the node_id a window dropped on a box gets (null for Unsorted), or undefined when it's already there. */
export function dropTarget(box: BoxId, current: number | null): number | null | undefined {
  const target = box === 'unsorted' ? null : box
  return target === current ? undefined : target
}
