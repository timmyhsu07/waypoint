// Switcher commands: sweep every Space to find windows Hammerspoon has not seen yet (M2), and make a
// new category (N1).

import type { View } from '../nav'
import { score } from '../search/fuzzy'
import type { ShellMessage } from '../shell'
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

export function commandsProvider(deps: { post: (m: ShellMessage) => void; open: (view: View) => void }): Provider {
  return {
    id: 'commands',
    label: 'COMMANDS',
    refresh: async () => {},
    search: (query, scope) => (scope === null ? [NEW_NODE, SWEEP].filter((c) => score(query, c.title) > 0) : []),
    actions: (item) => {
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
