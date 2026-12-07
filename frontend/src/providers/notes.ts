// P10: Notes pages in the palette's Notes tab (and in a search of everything), by name. Nothing typed lists the
// newest pages; Enter opens the page in Notes.

import type { NotePage } from '../api'
import { score } from '../search/fuzzy'
import type { Action, Item, Provider } from './types'

type Deps = {
  fetchPages: () => Promise<NotePage[]>
  open: (path: string) => void
}

const MAX_ROWS = 20

function toItem(p: NotePage): Item {
  return { key: `note:${p.path}`, kind: 'note', code: 'NOTE', title: p.path.replace(/\.md$/, '') }
}

export function notesProvider(deps: Deps): Provider {
  let rows: NotePage[] = []

  return {
    id: 'notes',
    label: 'NOTES',

    async refresh() {
      rows = await deps.fetchPages()
    },

    search(query, scope) {
      if (scope !== null) return []
      return rows
        .map((p) => ({ p, s: score(query, p.path.replace(/\.md$/, '')) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s || b.p.mtime_ms - a.p.mtime_ms)
        .slice(0, MAX_ROWS)
        .map((x) => toItem(x.p))
    },

    actions(item): Action[] {
      if (!item.key.startsWith('note:')) return []
      const path = item.key.slice('note:'.length)
      return [{ id: 'open-note', label: 'Open in Notes', key: '↵', run: () => deps.open(path) }]
    },
  }
}
