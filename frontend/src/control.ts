// O12: what Control [+] sets, and how each setting is saved (one settings row per field, through
// PUT /api/settings/{key}). Defaults are the Map draft's (proposed-designs/canvas/Terminal.dc.html SETDEF and
// panels): the full wordmark, timer shown, scanlines and glow on; Stats, Tokens and Now playing on. Search moved to
// the footer (P10).

import { DEFAULT_THEME, themeFrom, type ThemeId } from './themes'

export type PanelId = 'stats' | 'tokens' | 'music' | 'status' | 'log'

/** The Map's right panels, in the draft's order and numbering. */
export const PANELS: { id: PanelId; ix: string; label: string }[] = [
  { id: 'stats', ix: '06', label: 'Stats' },
  { id: 'tokens', ix: '07', label: 'Tokens' },
  { id: 'music', ix: '08', label: 'Now playing' },
  { id: 'status', ix: '09', label: 'Status' },
  { id: 'log', ix: '10', label: 'Log' },
]

export type Panels = Record<PanelId, boolean>
export type Wordmark = 'full' | 'w'

export type Look = {
  theme: ThemeId
  wordmark: Wordmark
  timerShown: boolean
  scanlines: boolean
  glow: boolean
  zoom: number
  panels: Panels
}

const DEFAULT_PANELS: Panels = { stats: true, tokens: true, music: true, status: false, log: false }

export const DEFAULT_LOOK: Look = {
  theme: DEFAULT_THEME,
  wordmark: 'full',
  timerShown: true,
  scanlines: true,
  glow: true,
  zoom: 100,
  panels: DEFAULT_PANELS,
}

/** The settings key each field is saved under (colorway is the name the themes had before Control [+]). */
export const LOOK_KEYS: Record<keyof Look, string> = {
  theme: 'colorway',
  wordmark: 'wordmark',
  timerShown: 'timer_shown',
  scanlines: 'scanlines',
  glow: 'glow',
  zoom: 'app_zoom',
  panels: 'panels',
}

/** The whole-app zoom, in percent (DEC10). */
export const ZOOM = { min: 70, max: 130, step: 10 }

function zoomValue(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 100
  const clamped = Math.min(ZOOM.max, Math.max(ZOOM.min, v))
  return ZOOM.min + Math.round((clamped - ZOOM.min) / ZOOM.step) * ZOOM.step
}

export function zoomStep(z: number, dir: 1 | -1): number {
  return Math.min(ZOOM.max, Math.max(ZOOM.min, z + dir * ZOOM.step))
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
    wordmark: w === 'w' ? 'w' : 'full', // an old ascii or led look reads as full
    timerShown: bool(settings[LOOK_KEYS.timerShown], DEFAULT_LOOK.timerShown),
    scanlines: bool(settings[LOOK_KEYS.scanlines], DEFAULT_LOOK.scanlines),
    glow: bool(settings[LOOK_KEYS.glow], DEFAULT_LOOK.glow),
    zoom: zoomValue(settings[LOOK_KEYS.zoom]),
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

/** O11: a click on the wordmark hides it to its W, or shows it again. */
export function nextWordmark(w: Wordmark): Wordmark {
  return w === 'full' ? 'w' : 'full'
}

// The wordmark from the T-* drafts' header (ASCII style).
export const LOGO = [
  '█   █  ███  █   █ ████   ███  ███ █   █ █████',
  '█░  █░█ ░░█ █░  █░█░░░█ █ ░░█  █░░██  █░ ░█░░░',
  '█░█ █░█░  █░ █ █ ░████ ░█░  █░ █░ █░█ █░  █░',
  '█░█░█░█████░  █ ░ █░░░░ █░  █░ █░ █░ ██░  █░',
  '██ ██░█░░░█░  █░  █░    █░  █░ █░ █░  █░  █░',
  '█░░ █░█░  █░  █░  █░     ███ ░███ █░  █░  █░',
  ' ░   ░ ░   ░   ░   ░      ░░░  ░░░ ░   ░   ░',
].join('\n')

/** O11: the header's wordmark: the whole logo, or only its W (its first 6 columns). */
export function wordmarkText(w: Wordmark): string {
  if (w === 'full') return LOGO
  return LOGO.split('\n')
    .map((line) => line.slice(0, 6).trimEnd())
    .join('\n')
}
