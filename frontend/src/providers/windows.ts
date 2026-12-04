// N9 + N3: every open window, from the backend's inventory. Enter asks the shell to focus it.

import type { WindowRow } from '../api'
import { score } from '../search/fuzzy'
import type { ShellMessage } from '../shell'
import type { Item, Provider } from './types'

type Deps = { fetchWindows: () => Promise<WindowRow[]>; post: (m: ShellMessage) => void }

function toItem(r: WindowRow): Item {
  const titled = r.title.trim() !== ''
  return {
    key: `win:${r.wid}`,
    kind: 'window',
    title: titled ? r.title : r.app,
    sub: titled ? r.app : undefined,
    tag: r.fullscreen ? 'FULL' : undefined,
    hint: r.space_index == null ? undefined : `S${r.space_index}`,
  }
}

export function windowsProvider(deps: Deps): Provider {
  let rows: WindowRow[] = []
  let items: Item[] = []
  let byKey = new Map<string, WindowRow>()

  return {
    id: 'windows',
    label: 'WINDOWS',

    async refresh() {
      const fresh = await deps.fetchWindows()
      rows = fresh
      items = fresh.map(toItem)
      byKey = new Map(fresh.map((r) => [`win:${r.wid}`, r]))
    },

    search(query) {
      if (query.trim() === '') return items
      const hits: { s: number; focused: number; item: Item }[] = []
      for (let i = 0; i < items.length; i++) {
        const s = score(query, `${items[i].title} ${rows[i].app}`)
        if (s > 0) hits.push({ s, focused: rows[i].focused_ms ?? -1, item: items[i] })
      }
      hits.sort((a, b) => b.s - a.s || b.focused - a.focused)
      return hits.map((h) => h.item)
    },

    actions(item) {
      const row = byKey.get(item.key)
      if (!row) return []
      return [{ id: 'focus', label: 'Focus', run: () => deps.post({ type: 'focus', wid: row.wid, space: row.space }) }]
    },
  }
}
