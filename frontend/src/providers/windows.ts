// N9 + N3 + N5: every window in the inventory, open, Stored or Closed. Enter focuses one, or reopens a
// Closed one, through the shell.

import type { WindowRow } from '../api'
import { score } from '../search/fuzzy'
import type { ShellMessage } from '../shell'
import type { Action, Item, Provider, Scope } from './types'

type Deps = {
  fetchWindows: () => Promise<WindowRow[]>
  post: (m: ShellMessage) => void
  /** Category names by id, for each row's sub. */
  nodeNames: () => Map<number, string>
}

const TAG = { bar: 'BAR', stored: 'STORED', closed: 'CLOSED' } as const

export function windowTitle(r: WindowRow): string {
  return r.title.trim() === '' ? r.app : `${r.app} · ${r.title}`
}

function toItem(r: WindowRow, names: Map<number, string>): Item {
  return {
    key: `win:${r.id}`,
    kind: 'window',
    code: 'WIN',
    title: windowTitle(r),
    sub: r.node_id === null ? 'Unsorted' : (names.get(r.node_id) ?? 'Unsorted'),
    tag: r.locked ? `${TAG[r.mode]} · LOCK` : TAG[r.mode],
    hint: r.mode === 'closed' || r.space_index == null ? undefined : `S${r.space_index}`,
  }
}

function inScope(r: WindowRow, scope: Scope): boolean {
  return scope.node === 'unsorted' ? r.node_id === null : r.node_id === scope.node
}

export function windowsProvider(deps: Deps): Provider & { unsortedCount(): number; row(key: string): WindowRow | undefined } {
  let rows: WindowRow[] = []
  let byKey = new Map<string, WindowRow>()

  return {
    id: 'windows',
    label: 'WINDOWS',

    async refresh() {
      const fresh = await deps.fetchWindows()
      rows = fresh
      byKey = new Map(fresh.map((r) => [`win:${r.id}`, r]))
    },

    search(query, scope) {
      const names = deps.nodeNames()
      const pool = scope === null ? rows : rows.filter((r) => inScope(r, scope))
      if (query.trim() === '') {
        // The root without a query is the open windows; a category shows all of its own.
        const shown = scope === null ? pool.filter((r) => r.mode === 'bar') : pool
        return shown.map((r) => toItem(r, names))
      }
      const hits: { s: number; closed: number; focused: number; row: WindowRow }[] = []
      for (const r of pool) {
        const s = score(query, windowTitle(r))
        if (s > 0) hits.push({ s, closed: r.mode === 'closed' ? 1 : 0, focused: r.focused_ms ?? -1, row: r })
      }
      hits.sort((a, b) => b.s - a.s || a.closed - b.closed || b.focused - a.focused)
      return hits.map((h) => toItem(h.row, names))
    },

    actions(item): Action[] {
      const row = byKey.get(item.key)
      if (!row) return []
      if (row.mode === 'closed' || row.wid === null) {
        return [
          {
            id: 'reopen',
            label: 'Reopen',
            key: '↵',
            run: () => deps.post({ type: 'reopen', bundle_id: row.bundle_id, pointer: row.pointer }),
          },
        ]
      }
      const wid = row.wid
      return [{ id: 'focus', label: 'Focus', key: '↵', run: () => deps.post({ type: 'focus', wid, space: row.space }) }]
    },

    unsortedCount() {
      return rows.filter((r) => r.node_id === null).length
    },

    row(key) {
      return byKey.get(key)
    },
  }
}
