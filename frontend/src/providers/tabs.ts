// L2 + L3: Chrome tabs, as the extension last reported them. They show only when typing, at the root;
// Enter shows the tab (actions.ts tabActions).

import { tabActions, type TabActionDeps } from '../actions'
import type { TabRow } from '../api'
import { score } from '../search/fuzzy'
import type { Action, Item, Provider } from './types'

type Deps = {
  fetchTabs: () => Promise<{ connected: boolean; tabs: TabRow[] }>
  act: TabActionDeps
}

const MAX_ROWS = 50

export function tabTitle(t: TabRow): string {
  return t.title.trim() === '' ? t.url : t.title
}

/** The URL's host, or its scheme when it has none (file); '' when it isn't a URL. */
export function tabHost(url: string): string {
  try {
    const u = new URL(url)
    return u.host || u.protocol.replace(/:$/, '')
  } catch {
    return ''
  }
}

function toItem(t: TabRow): Item {
  return {
    key: `tab:${t.id}`,
    kind: 'tab',
    code: 'TAB',
    title: tabTitle(t),
    sub: tabHost(t.url),
    tag: t.pinned ? 'PINNED' : undefined,
  }
}

export function tabsProvider(deps: Deps): Provider {
  let rows: TabRow[] = []
  let byKey = new Map<string, TabRow>()

  return {
    id: 'tabs',
    label: 'TABS',

    async refresh() {
      const { connected, tabs } = await deps.fetchTabs()
      rows = connected ? tabs : []
      byKey = new Map(rows.map((t) => [`tab:${t.id}`, t]))
    },

    search(query, scope) {
      if (scope !== null || query.trim() === '') return []
      const hits: { s: number; seen: number; tab: TabRow }[] = []
      for (const t of rows) {
        const s = score(query, `${tabTitle(t)} ${tabHost(t.url)}`)
        if (s > 0) hits.push({ s, seen: t.last_accessed ?? -1, tab: t })
      }
      hits.sort((a, b) => b.s - a.s || b.seen - a.seen)
      return hits.slice(0, MAX_ROWS).map((h) => toItem(h.tab))
    },

    actions(item): Action[] {
      const tab = byKey.get(item.key)
      return tab ? tabActions(tab, deps.act) : []
    },
  }
}
