// Cyber mono: what Control saves (a module constant, as useCustomize needs). `places` holds the Map's moved boxes as
// JSON ({ id: [dx, dy] }) and `cards` the Workspaces board's ({ id: [x, y, w, h] }); empty means none moved.

import type { useCustomize } from '../../customize'

export const ID = 'cyber-mono'
export const DEFAULTS = {
  theme: 'mono',
  motion: true,
  scanlines: true,
  glow: 'full',
  wordmark: 'full',
  timer: true,
  zoom: 100,
  stats: true,
  tokens: true,
  playing: true,
  status: false,
  log: false,
  places: '',
  cards: '',
}
export type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

export const PANELS = [
  { id: 'stats', label: 'Stats' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'playing', label: 'Now playing' },
  { id: 'status', label: 'Status' },
  { id: 'log', label: 'Log' },
] as const
export type PanelId = (typeof PANELS)[number]['id']

/** The six heads on the right of Notes. */
export const NOTE_TABS = [
  { id: 'links', label: 'Websites' },
  { id: 'outline', label: 'Outline' },
  { id: 'both', label: 'Linked notes' },
  { id: 'recent', label: 'Recent' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Stats' },
] as const
export type TabId = (typeof NOTE_TABS)[number]['id']

/** Small things remembered outside the settings: the last page, the last Notes tab. */
export const recall = (key: string): string | null => {
  try {
    return window.localStorage.getItem(`waypoint.${ID}.${key}`)
  } catch {
    return null
  }
}
export const remember = (key: string, value: string) => {
  try {
    window.localStorage.setItem(`waypoint.${ID}.${key}`, value)
  } catch {
    // Storage can be off; it is then forgotten on reload.
  }
}
