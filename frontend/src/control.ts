// O12: what Control [+] sets, and how each setting is saved (one settings row per field, through
// PUT /api/settings/{key}). Defaults are the Map draft's (proposed-designs/canvas/Terminal.dc.html SETDEF and
// panels): ASCII wordmark, timer shown, scanlines and glow on; Stats, Tokens, Search and Now playing on.

import { DEFAULT_THEME, themeFrom, type ThemeId } from './themes'

export type PanelId = 'stats' | 'tokens' | 'search' | 'music' | 'status' | 'log'

/** The Map's right panels, in the draft's order and numbering. */
export const PANELS: { id: PanelId; ix: string; label: string }[] = [
  { id: 'stats', ix: '06', label: 'Stats' },
  { id: 'tokens', ix: '07', label: 'Tokens' },
  { id: 'search', ix: '08', label: 'Search' },
  { id: 'music', ix: '09', label: 'Now playing' },
  { id: 'status', ix: '10', label: 'Status' },
  { id: 'log', ix: '11', label: 'Log' },
]

export type Panels = Record<PanelId, boolean>
export type Wordmark = 'ascii' | 'led'

export type Look = {
  theme: ThemeId
  wordmark: Wordmark
  timerShown: boolean
  scanlines: boolean
  glow: boolean
  panels: Panels
}

const DEFAULT_PANELS: Panels = { stats: true, tokens: true, search: true, music: true, status: false, log: false }

export const DEFAULT_LOOK: Look = {
  theme: DEFAULT_THEME,
  wordmark: 'ascii',
  timerShown: true,
  scanlines: true,
  glow: true,
  panels: DEFAULT_PANELS,
}

/** The settings key each field is saved under (colorway is the name the themes had before Control [+]). */
export const LOOK_KEYS: Record<keyof Look, string> = {
  theme: 'colorway',
  wordmark: 'wordmark',
  timerShown: 'timer_shown',
  scanlines: 'scanlines',
  glow: 'glow',
  panels: 'panels',
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback
}

function panelsFrom(v: unknown): Panels {
  const saved = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  const out = { ...DEFAULT_PANELS }
  for (const p of PANELS) out[p.id] = bool(saved[p.id], DEFAULT_PANELS[p.id])
  return out
}

/** The look from GET /api/settings; a missing or broken value takes its default. */
export function lookFrom(settings: Record<string, unknown>): Look {
  const w = settings[LOOK_KEYS.wordmark]
  return {
    theme: themeFrom(settings[LOOK_KEYS.theme]),
    wordmark: w === 'led' || w === 'ascii' ? w : DEFAULT_LOOK.wordmark,
    timerShown: bool(settings[LOOK_KEYS.timerShown], DEFAULT_LOOK.timerShown),
    scanlines: bool(settings[LOOK_KEYS.scanlines], DEFAULT_LOOK.scanlines),
    glow: bool(settings[LOOK_KEYS.glow], DEFAULT_LOOK.glow),
    panels: panelsFrom(settings[LOOK_KEYS.panels]),
  }
}

export function anyPanel(p: Panels): boolean {
  return PANELS.some((x) => p[x.id])
}

export function allPanels(on: boolean): Panels {
  return Object.fromEntries(PANELS.map((p) => [p.id, on])) as Panels
}

/** The root element's classes: the theme, and fx-glow while glow is on. */
export function rootClass(look: Look): string {
  return look.glow ? `th-${look.theme} fx-glow` : `th-${look.theme}`
}

/** O11: a click on the wordmark switches it. */
export function nextWordmark(w: Wordmark): Wordmark {
  return w === 'ascii' ? 'led' : 'ascii'
}
