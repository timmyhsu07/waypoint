// N9 + N3 + N5: every window in the inventory, open, hidden or closed. Enter focuses one, or reopens a
// Closed one, through the shell.

import { windowActions, type ActionDeps } from '../actions'
import type { WindowRow } from '../api'
import { modeLabel } from '../map/boxes'
import { score } from '../search/fuzzy'
import type { Action, Item, Provider, Scope } from './types'

type Deps = {
  fetchWindows: () => Promise<WindowRow[]>
  /** Category names by id, for each row's sub. */
  nodeNames: () => Map<number, string>
  /** What the row actions do (actions.ts). */
  act: ActionDeps
}

export function windowTitle(r: WindowRow): string {
  return r.title.trim() === '' ? r.app : `${r.app} · ${r.title}`
}

function toItem(r: WindowRow, names: Map<number, string>): Item {
  return {
    key: `win:${r.id}`,
    kind: 'window',
    code: 'WINDOW',
    title: windowTitle(r),
    sub: r.node_id === null ? 'Unsorted' : (names.get(r.node_id) ?? 'Unsorted'),
    tag: r.locked ? `${modeLabel(r.mode)} · LOCK` : modeLabel(r.mode),
    hint: r.mode === 'closed' || r.space_index == null ? undefined : `S${r.space_index}`,
  }
}

function inScope(r: WindowRow, scope: Scope): boolean {
  return scope.node === 'unsorted' ? r.node_id === null : r.node_id === scope.node
}

export type WindowsProvider = Provider & {
  rowsIn(node: number | null): WindowRow[]
  unsortedCount(): number
  row(key: string): WindowRow | undefined
  /** 0.22: shows a window in a box before that is saved; settle says how the save went. */
  place(id: number, node: number | null): void
  settle(id: number, saved: boolean): void
}

export function windowsProvider(deps: Deps): WindowsProvider {
  // What the server last said, and over it the moves it may not know yet.
  let requested = 0
  let applied = 0
  let read: WindowRow[] = []
  let rows: WindowRow[] = []
  let unsorted: WindowRow[] = []
  let byKey = new Map<string, WindowRow>()
  const placed = new Map<number, { node: number | null; saved: boolean }>()
  const lay = () => {
    rows = read.map((r) => {
      const p = placed.get(r.id)
      return p ? { ...r, node_id: p.node } : r
    })
    unsorted = rows.filter(r => r.node_id === null)
    byKey = new Map(rows.map((r) => [`win:${r.id}`, r]))
  }

  return {
    id: 'windows',
    label: 'WINDOWS',

    async refresh() {
      // Only a list asked for after a save knows of it.
      const known = [...placed].filter(([, p]) => p.saved)
      const version = ++requested
      const fresh = await deps.fetchWindows()
      if (version < applied) return
      applied = version
      read = fresh
      for (const [id, p] of known) if (placed.get(id) === p) placed.delete(id)
      lay()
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
      return row ? windowActions(row, deps.act) : []
    },

    rowsIn: node => node === null ? unsorted : rows.filter(r => r.node_id === node),

    unsortedCount() {
      return unsorted.length
    },

    row(key) {
      return byKey.get(key)
    },

    place(id, node) {
      placed.set(id, { node, saved: false })
      lay()
    },

    settle(id, saved) {
      const p = placed.get(id)
      if (!p) return
      if (saved) placed.set(id, { ...p, saved: true })
      else placed.delete(id)
      lay()
    },
  }
}
