// N1 + N4: the categories, then Unsorted (windows not filed yet). Enter opens one (P3).

import { nodeActions } from '../actions'
import type { NodeRow } from '../api'
import type { View } from '../nav'
import { score } from '../search/fuzzy'
import type { Item, Provider } from './types'

type Deps = {
  fetchNodes: () => Promise<NodeRow[]>
  /** How many windows are in Unsorted (from the windows provider). */
  unsortedCount: () => number
  open: (view: View) => void
  /** 0.22, the popup: Cmd-1 to Cmd-9 file the selected window, so the first nine rows say their number. */
  numbered?: boolean
}

export const UNSORTED_KEY = 'node:unsorted'

function windows(n: number): string {
  return n === 1 ? '1 window' : `${n} windows`
}

export function nodesProvider(deps: Deps): Provider & { names(): Map<number, string>; rows(): NodeRow[] } {
  let rows: NodeRow[] = []
  let byKey = new Map<string, NodeRow>()

  const unsorted = (): Item => ({
    key: UNSORTED_KEY,
    kind: 'node',
    code: 'UNSORTED',
    title: 'Unsorted',
    sub: `${windows(deps.unsortedCount())} not in a box yet`,
  })
  const toItem = (r: NodeRow, i: number): Item => ({
    key: `node:${r.id}`,
    kind: 'node',
    code: 'BOX',
    title: r.name,
    sub: windows(r.windows),
    hint: deps.numbered && i < 9 ? `⌘${i + 1}` : undefined,
  })

  return {
    id: 'nodes',
    label: 'BOXES',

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
      if (item.key === UNSORTED_KEY) return nodeActions('unsorted', deps)
      const row = byKey.get(item.key)
      return row ? nodeActions(row, deps) : []
    },

    names() {
      return new Map(rows.map((r) => [r.id, r.name]))
    },

    rows() {
      return rows
    },
  }
}
