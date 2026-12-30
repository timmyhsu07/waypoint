// Palette commands: open Waypoint.app (M11, in the popup only), sweep every Space to find windows Hammerspoon has not seen yet (M2), make a new box
// (N1), go to a page (K7), sync mail and calendar or connect Google (C5), show Google Calendar in Chrome (B4),
// and pick a theme (until Control [+] exists, themes are commands found by typing).

import type { View } from '../nav'
import { PAGES, type PageId } from '../pages'
import { score } from '../search/fuzzy'
import type { ShellMessage } from '../shell'
import { STYLES, type StyleId } from '../styles/styles'
import { THEMES, type ThemeId } from '../themes'
import type { Item, Provider } from './types'

const SWEEP: Item = {
  key: 'cmd:sweep',
  kind: 'command',
  code: 'COMMAND',
  title: 'Sweep all Spaces',
  sub: 'find windows on every Space; flips through them',
}

const OPEN_APP: Item = {
  key: 'cmd:open-app',
  kind: 'command',
  code: 'COMMAND',
  title: 'Open Waypoint',
  sub: 'the app window, with every page · ⌘O',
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

const STYLE_ITEMS: Item[] = STYLES.map((s) => ({
  key: `cmd:style:${s.id}`,
  kind: 'command',
  code: 'COMMAND',
  title: `Style: ${s.label}`,
  sub: 'the look of the whole app; saved on this Mac',
}))

const PAGE_ITEMS: Item[] = PAGES.map((p) => ({
  key: `cmd:page:${p.id}`,
  kind: 'command',
  code: 'COMMAND',
  title: p.label,
  sub: 'go to the page',
}))

const SYNC: Item = {
  key: 'cmd:sync',
  kind: 'command',
  code: 'COMMAND',
  title: 'Sync mail and calendar',
  sub: 'fetch what changed in Gmail and Google Calendar',
}

const CONNECT: Item = {
  key: 'cmd:connect-google',
  kind: 'command',
  code: 'COMMAND',
  title: 'Connect Google',
  sub: 'sign in in the browser; mail and calendar read-only, and your Sheet',
}

const GOOGLE_CALENDAR: Item = {
  key: 'cmd:google-calendar',
  kind: 'command',
  code: 'COMMAND',
  title: 'Google Calendar',
  sub: 'show it in Chrome, in its tab or a new one',
}

/** 0.21, in the popup only: the song, by name. */
const SONG: [string, string, 'next' | 'prev' | 'toggle', string][] = [
  ['cmd:song:next', 'Next song', 'next', 'Spotify · ⌘]'],
  ['cmd:song:prev', 'Previous song', 'prev', 'Spotify · ⌘['],
  ['cmd:song:toggle', 'Play or pause the song', 'toggle', 'Spotify · ⌘P'],
]
const SONG_ITEMS: Item[] = SONG.map(([key, title, , sub]) => ({ key, kind: 'command', code: 'COMMAND', title, sub }))

type Deps = {
  post: (m: ShellMessage) => void
  open: (view: View) => void
  pickTheme: (id: ThemeId) => void
  pickStyle?: (id: StyleId) => void
  goPage: (id: PageId) => void
  sync: () => void
  connectGoogle: () => void
  /** Asked on each refresh (each time the palette opens). */
  googleConnected: () => Promise<boolean>
  googleCalendar: () => Promise<void>
  /** M11: the popup opens Waypoint.app. Given only in the popup, where it adds the Open Waypoint row. */
  openApp?: () => void
  song?: (action: 'next' | 'prev' | 'toggle') => void
}

export function commandsProvider(deps: Deps): Provider {
  // Hidden until the first answer says Google is not connected.
  let connected = true
  return {
    id: 'commands',
    label: 'COMMANDS',
    refresh: async () => {
      connected = await deps.googleConnected()
    },
    search: (query, scope) => {
      if (scope !== null) return []
      // Themes only when typing, so the empty root stays short.
      const google = connected ? [SYNC] : [SYNC, CONNECT]
      const app = deps.openApp ? [OPEN_APP] : []
      const pool =
        query.trim() === ''
          ? [...app, NEW_NODE, SWEEP]
          : [...app, ...(deps.song ? SONG_ITEMS : []), ...PAGE_ITEMS, GOOGLE_CALENDAR, ...google, NEW_NODE, SWEEP, ...THEME_ITEMS, ...STYLE_ITEMS]
      return pool.filter((c) => score(query, c.title) > 0)
    },
    actions: (item) => {
      const openApp = deps.openApp
      if (item.key === OPEN_APP.key && openApp) {
        return [{ id: 'open-app', label: 'Open', key: '↵', run: () => openApp() }]
      }
      const song = SONG.find(([key]) => key === item.key)
      if (song) return [{ id: 'song', label: song[2] === 'toggle' ? 'Play or pause' : 'Skip', key: '↵', run: () => deps.song?.(song[2]) }]
      const page = PAGES.find((p) => item.key === `cmd:page:${p.id}`)
      if (page) return [{ id: 'page', label: 'Open', key: '↵', run: () => deps.goPage(page.id) }]
      const theme = THEMES.find((t) => item.key === `cmd:theme:${t.id}`)
      if (theme) return [{ id: 'theme', label: 'Apply', key: '↵', run: () => deps.pickTheme(theme.id) }]
      const style = STYLES.find((s) => item.key === `cmd:style:${s.id}`)
      if (style) return [{ id: 'style', label: 'Apply', key: '↵', run: () => deps.pickStyle?.(style.id) }]
      if (item.key === GOOGLE_CALENDAR.key) {
        return [{ id: 'run', label: 'Open', key: '↵', run: () => deps.googleCalendar() }]
      }
      if (item.key === SYNC.key) return [{ id: 'sync', label: 'Run', key: '↵', run: () => deps.sync() }]
      if (item.key === CONNECT.key) return [{ id: 'connect', label: 'Run', key: '↵', run: () => deps.connectGoogle() }]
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
