// Switcher commands. M2 has one: sweep every Space to find windows Hammerspoon has not seen yet.

import { score } from '../search/fuzzy'
import type { ShellMessage } from '../shell'
import type { Item, Provider } from './types'

const SWEEP: Item = {
  key: 'cmd:sweep',
  kind: 'command',
  code: 'CMD',
  title: 'Sweep all Spaces',
  sub: 'find windows on every Space; flips through them',
}

export function commandsProvider(deps: { post: (m: ShellMessage) => void }): Provider {
  return {
    id: 'commands',
    label: 'COMMANDS',
    refresh: async () => {},
    search: (query, scope) => (scope === null && score(query, SWEEP.title) > 0 ? [SWEEP] : []),
    actions: (item) =>
      item.key === SWEEP.key ? [{ id: 'run', label: 'Run', key: '↵', run: () => deps.post({ type: 'sweep' }) }] : [],
  }
}
