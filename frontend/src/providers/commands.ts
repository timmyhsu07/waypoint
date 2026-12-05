// Palette commands: sweep every Space to find windows Hammerspoon has not seen yet (M2), make a new box
// (N1), go to a page (K7), and pick a theme (until Control [+] exists, themes are commands found by typing).

import type { View } from '../nav'
import { PAGES, type PageId } from '../pages'
import { score } from '../search/fuzzy'
import type { ShellMessage } from '../shell'
import { THEMES, type ThemeId } from '../themes'
import type { Item, Provider } from './types'

const SWEEP: Item = {
  key: 'cmd:sweep',
  kind: 'command',
  code: 'COMMAND',
  title: 'Sweep all Spaces',
  sub: 'find windows on every Space; flips through them',
}

const NEW_NODE: Item = {
  key: 'cmd:new-node',
  kind: 'command',
  code: 'COMMAND',
  title: 'New box',
  sub: 'name it, then move windows into it',
}

const THEME_ITEMS: Item[] = THEMES.map((t) => ({
  key: `cmd:theme:${t.id}`,
  kind: 'command',
  code: 'COMMAND',
  title: `Theme: ${t.label}`,
  sub: 'colors only; saved on this Mac',
}))

const PAGE_ITEMS: Item[] = PAGES.map((p) => ({
  key: `cmd:page:${p.id}`,
  kind: 'command',
  code: 'COMMAND',
  title: p.label,
  sub: 'go to the page',
}))

type Deps = {
  post: (m: ShellMessage) => void
  open: (view: View) => void
  pickTheme: (id: ThemeId) => void
  goPage: (id: PageId) => void
}

export function commandsProvider(deps: Deps): Provider {
  return {
    id: 'commands',
    label: 'COMMANDS',
    refresh: async () => {},
    search: (query, scope) => {
      if (scope !== null) return []
      // Themes only when typing, so the empty root stays short.
      const pool = query.trim() === '' ? [NEW_NODE, SWEEP] : [...PAGE_ITEMS, NEW_NODE, SWEEP, ...THEME_ITEMS]
      return pool.filter((c) => score(query, c.title) > 0)
    },
    actions: (item) => {
      const page = PAGES.find((p) => item.key === `cmd:page:${p.id}`)
      if (page) return [{ id: 'page', label: 'Open', key: '↵', run: () => deps.goPage(page.id) }]
      const theme = THEMES.find((t) => item.key === `cmd:theme:${t.id}`)
      if (theme) return [{ id: 'theme', label: 'Apply', key: '↵', run: () => deps.pickTheme(theme.id) }]
      if (item.key === SWEEP.key) return [{ id: 'run', label: 'Run', key: '↵', run: () => deps.post({ type: 'sweep' }) }]
      if (item.key === NEW_NODE.key) {
        return [
          {
            id: 'new-node',
            label: 'Create',
            key: '↵',
            run: () => deps.open({ kind: 'prompt', purpose: 'new-node', title: '' }),
          },
        ]
      }
      return []
    },
  }
}
