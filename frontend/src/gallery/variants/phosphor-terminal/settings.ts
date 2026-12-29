// Phosphor terminal: what the Control panel saves (module constants, as useCustomize needs), its color
// schemes by name (colors in theme.css) and the Map's panels.

import type { useCustomize } from '../../customize'

export const ID = 'phosphor-terminal'
export const DEFAULTS = {
  theme: 'orbital',
  texture: true,
  glow: true,
  scanlines: true,
  todos_on_map: true,
  /** The night city: neon, streets, traffic and skyline, on the Map and on every page. */
  detail: true,
  /** On trial (0.19): the Map's windows as the buildings of Workspaces, and a city that goes on around them. */
  towers: true,
  /** Cars and flyers on the Map's roads. The parked cars are saved tabs and stay. */
  cars: false,
  /** The Map's folders (Folders.tsx), on trial: how they look and what the line under one says. */
  folders: 'files',
  says: 'state',
  /** Traffic, lights and pulses move. Nothing with words on it does. */
  motion: true,
  wordmark: 'full',
  /** The name's letters, on trial: Waypoint's own (wide and cut), retro digital ones, or an open font's (kit/brandShapes.ts). */
  letters: 'corp',
  timer: true,
  stats: true,
  tokens: true,
  playing: true,
  status: true,
  log: true,
  /** Moved places, as JSON: the Map's boxes and the Workspaces board's folders. */
  places: '{}',
  board: '{}',
}
export type Settings = typeof DEFAULTS
export const FOLDERS = [
  { id: 'files', label: 'Files' },
  { id: 'sheets', label: 'Sheets' },
  { id: 'towers', label: 'Towers' },
  { id: 'shards', label: 'Shards' },
  { id: 'drawer', label: 'Drawer' },
]
export const NAMES = [
  { id: 'corp', label: 'Own' },
  { id: 'digital', label: 'Digital' },
  { id: 'round', label: 'Round' },
  { id: 'square', label: 'Square' },
  { id: 'wide', label: 'Wide' },
  { id: 'stencil', label: 'Stencil' },
] as const
export const SAYS = [
  { id: 'state', label: 'State' },
  { id: 'next', label: 'Next' },
  { id: 'memory', label: 'Memory' },
  { id: 'left', label: 'Left off' },
]
export type Custom = ReturnType<typeof useCustomize<Settings>>

export const THEMES = [
  { id: 'orbital', label: 'Orbital' },
  { id: 'night', label: 'Night map' },
  { id: 'mono-blue', label: 'Mono blue' },
  { id: 'ice', label: 'Ice' },
  { id: 'sumi', label: 'Sumi' },
  { id: 'wangan', label: 'Wangan' },
  { id: 'ghostwire', label: 'Ghostwire' },
  { id: 'kabukicho', label: 'Kabukicho' },
  { id: 'taxi', label: 'Taxi' },
  { id: 'sodium', label: 'Sodium' },
  { id: 'harbor', label: 'Harbor' },
  { id: 'blackout', label: 'Blackout' },
  { id: 'daybreak', label: 'Daybreak' },
]

export const PANELS = [
  { id: 'stats', label: 'Stats' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'playing', label: 'Now playing' },
  { id: 'status', label: 'Status' },
  { id: 'log', label: 'Log' },
] as const
export type PanelId = (typeof PANELS)[number]['id']

/** The tabs about the open note, keys 1 to 6. */
export const SIDE_TABS = [
  { id: 'links', label: 'Websites' },
  { id: 'outline', label: 'Outline' },
  { id: 'both', label: 'Linked notes' },
  { id: 'recent', label: 'Recent' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Stats' },
] as const
export type SideTab = (typeof SIDE_TABS)[number]['id']

export type Box = { x: number; y: number; w?: number; h?: number }
export function readPlaces(json: string): Record<string, Box> {
  try {
    const v: unknown = JSON.parse(json)
    if (!v || typeof v !== 'object') return {}
    return Object.fromEntries(Object.entries(v as Record<string, Box>).filter(([, p]) => p && Number.isFinite(p.x) && Number.isFinite(p.y)))
  } catch {
    return {}
  }
}

/** Small things remembered outside the settings: the last page and the last Notes tab. */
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
