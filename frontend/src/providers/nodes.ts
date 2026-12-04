// N1 + N4: the categories, then Unsorted (windows not filed yet). Enter opens one (P3).

import type { NodeRow } from '../api'
import type { View } from '../nav'
import { score } from '../search/fuzzy'
import type { Item, Provider } from './types'

type Deps = {
  fetchNodes: () => Promise<NodeRow[]>
  /** How many windows are in Unsorted (from the windows provider). */
  unsortedCount: () => number
  open: (view: View) => void
}

export const UNSORTED_KEY = 'node:unsorted'

function windows(n: number): string {
  return n === 1 ? '1 window' : `${n} windows`
}

export function nodesProvider(deps: Deps): Provider & { names(): Map<number, string> } {
  let rows: NodeRow[] = []
  let byKey = new Map<string, NodeRow>()

  const unsorted = (): Item => ({
    key: UNSORTED_KEY,
    kind: 'node',
    code: 'UNSORTED',
    title: 'Unsorted',
    sub: `${windows(deps.unsortedCount())} not in a category yet`,
  })
  const toItem = (r: NodeRow): Item => ({
    key: `node:${r.id}`,
    kind: 'node',
    code: 'CATEGORY',
    title: r.name,
    sub: windows(r.windows),
  })

  return {
    id: 'nodes',
    label: 'CATEGORIES',

    async refresh() {
      const fresh = await deps.fetchNodes()
      rows = fresh
      byKey = new Map(fresh.map((r) => [`node:${r.id}`, r]))
    },

    search(query, scope) {
      if (scope !== null) return []
      const all = [...rows.map(toItem), unsorted()]
      if (query.trim() === '') return all
      return all
        .map((item, i) => ({ s: score(query, item.title), i, item }))
        .filter((h) => h.s > 0)
        .sort((a, b) => b.s - a.s || a.i - b.i)
        .map((h) => h.item)
    },

    actions(item) {
      if (item.key === UNSORTED_KEY) {
        return [{ id: 'open', label: 'Open', key: '↵', run: () => deps.open({ kind: 'node', node: 'unsorted', title: 'Unsorted' }) }]
      }
      const row = byKey.get(item.key)
      if (!row) return []
      return [{ id: 'open', label: 'Open', key: '↵', run: () => deps.open({ kind: 'node', node: row.id, title: row.name }) }]
    },

    names() {
      return new Map(rows.map((r) => [r.id, r.name]))
    },
  }
}
