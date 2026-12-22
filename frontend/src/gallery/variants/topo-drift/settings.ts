// Topo drift: what the Control panel saves (per browser, through the gallery's customize store).

import type { useCustomize } from '../../customize'
import type { Place } from './model'

export const ID = 'topo-drift'
export const DEFAULTS = {
  theme: 'alpine',
  drift: true,
  relief: true,
  half: true,
  wordmark: 'full',
  timer: true,
  zoom: 100,
  windows: false,
  stats: true,
  tokens: true,
  playing: true,
  status: false,
  log: false,
  /** Moved places, as JSON: the Map's and the Workspaces board's. */
  places: '{}',
  board: '{}',
}
export type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>
export type Opts = { drift: boolean; relief: boolean; half: boolean }

export const PANELS = [
  { id: 'stats', label: 'Stats' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'playing', label: 'Now playing' },
  { id: 'status', label: 'Status' },
  { id: 'log', label: 'Log' },
] as const
export type PanelId = (typeof PANELS)[number]['id']

export type Box = Place & { w?: number; h?: number }
export function readPlaces(json: string): Record<string, Box> {
  try {
    const v: unknown = JSON.parse(json)
    if (!v || typeof v !== 'object') return {}
    return Object.fromEntries(Object.entries(v as Record<string, Box>).filter(([, p]) => p && Number.isFinite(p.x) && Number.isFinite(p.y)))
  } catch {
    return {}
  }
}

/** Small things remembered outside the settings (the last page, the last Notes tab). */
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
