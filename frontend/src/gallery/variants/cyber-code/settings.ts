// Cyber code: what the Control panel saves (per browser, through the gallery's customize store).

import type { useCustomize } from '../../customize'

export const ID = 'cyber-code'
export const DEFAULTS = {
  theme: 'orbital',
  scanlines: true,
  bloom: 'full',
  /** The sun, the other pictures in characters, pulses and sweeps move. */
  motion: true,
  wordmark: 'full',
  timer: true,
  zoom: 100,
  stats: true,
  tokens: true,
  playing: true,
  status: true,
  log: true,
  /** Moved places, as JSON: the Map's (columns and rows) and the Workspaces board's (px). */
  places: '{}',
  board: '{}',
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
