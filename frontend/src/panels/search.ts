// O12 Search (08): boxes, open to dos and open windows matching the query, best first within each kind.

import type { NodeRow, Task, WindowRow } from '../api'
import { score } from '../search/fuzzy'

export type Hit =
  | { kind: 'BOX'; key: string; label: string; node: number }
  | { kind: 'TO DO'; key: string; label: string; task: number }
  | { kind: 'WIN'; key: string; label: string; wid: number; space: number | null }

const MAX_HITS = 8

function ranked<T>(rows: T[], text: (r: T) => string, q: string): T[] {
  return rows
    .map((r) => ({ r, s: score(q, text(r)) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.r)
}

export function searchHits(q: string, data: { nodes: NodeRow[]; tasks: Task[]; windows: WindowRow[] }): Hit[] {
  const query = q.trim()
  if (query === '') return []
  const boxes: Hit[] = ranked(data.nodes, (n) => n.name, query).map((n) => ({
    kind: 'BOX',
    key: `box:${n.id}`,
    label: n.name,
    node: n.id,
  }))
  const open = data.tasks.filter((t) => t.status === 'open')
  const todos: Hit[] = ranked(open, (t) => t.title, query).map((t) => ({
    kind: 'TO DO',
    key: `task:${t.id}`,
    label: t.title,
    task: t.id,
  }))
  const live = data.windows.filter((w): w is WindowRow & { wid: number } => w.wid !== null)
  const wins: Hit[] = ranked(live, (w) => `${w.app} ${w.title}`, query).map((w) => ({
    kind: 'WIN',
    key: `win:${w.id}`,
    label: w.title.trim() ? `${w.app} · ${w.title}` : w.app,
    wid: w.wid,
    space: w.space,
  }))
  return [...boxes, ...todos, ...wins].slice(0, MAX_HITS)
}
