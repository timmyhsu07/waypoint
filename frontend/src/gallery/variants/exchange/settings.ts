// Terminal: what is saved for it (Control, the Colors panel in Notes), per browser in the gallery and as settings live.

import type { useCustomize } from '../../customize'
import { INKS_DEFAULT, TEMPLATE } from '../../kit/inks'

export const ID = 'exchange'
export const DEFAULTS = {
  theme: 'amber',
  /** The sun, the water, the stars and Earth move. */
  motion: true,
  wordmark: 'full',
  timer: true,
  stats: true,
  tokens: true,
  playing: true,
  status: true,
  log: true,
  /** The bar under the Map with tokens, status and log is open. */
  system: true,
  /** Notes: the line Add template puts in, and the colors of its words (inks.ts), as JSON. */
  template: TEMPLATE,
  inks: INKS_DEFAULT,
}
/** The colors of the notes are mine, not a look: resetting the look leaves them. */
export const KEPT = ['template', 'inks'] as const
export type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

export const PANELS = [
  { id: 'stats', label: 'Stats' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'playing', label: 'Now playing' },
  { id: 'status', label: 'Status' },
  { id: 'log', label: 'Log' },
] as const
export type PanelId = (typeof PANELS)[number]['id']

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
