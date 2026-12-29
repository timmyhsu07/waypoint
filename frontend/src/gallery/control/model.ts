// What the quick control panel (Dock.tsx) and the Settings page read and set. Each design hands over one model of its own
// look; neither one touches a design's settings itself.

import type { StyleId } from '../../styles/styles'

export type Flip = { id: string; label: string; hint: string; on: boolean; flip: () => void }
export type Choice = { id: string; label: string; hint: string; value: string; of: { id: string; label: string }[]; pick: (id: string) => void }
export type ControlModel = {
  style: StyleId
  theme: string
  pick: (style: StyleId, theme?: string) => void
  panels: Flip[]
  allPanels: (on: boolean) => void
  screen: Flip[]
  choices: Choice[]
  /** Whether a box on the Map or a board was moved, and putting them all back. */
  moved: boolean
  putBack: () => void
  isDefault: boolean
  reset: () => void
}
export type Skin = 'code' | 'wire' | 'grid'

export const HINT: Record<string, string> = {
  stats: 'Free time, load, to dos',
  tokens: 'Model tokens, day by day',
  playing: 'Spotify and its buttons',
  status: 'What is up and what is down',
  log: 'What Waypoint did last',
  glow: 'Light around bright text',
  scanlines: 'Fine dark lines, like a tube',
  texture: 'Small dots behind the page',
  todos_on_map: 'Low blocks for open to dos',
  detail: 'Signs, lamps and skylines',
  towers: 'On trial: each window its own building, in a city without an end',
  cars: 'Cars and flyers on the Map’s roads',
  motion: 'Moving pictures, pulses and sweeps',
  tips: 'Short lines that explain a page',
  timer: 'The 25 minute focus timer',
  wordmark: 'The name beside the icon',
  split: 'A second file beside the first',
  terminal: 'The command line at the bottom',
}
export const flip = (id: string, label: string, on: boolean, set: (on: boolean) => void): Flip => ({ id, label, hint: HINT[id] ?? '', on, flip: () => set(!on) })

/** The three colorways both terminals have. */
const SHARED = { sumi: ['#f2ece0', '#1c1b19', '#121212', '#bc102c'], wangan: ['#0a0b0e', '#8fc4e8', '#4fb4ff', '#f2353e'], ghostwire: ['#020706', '#8fb5ae', '#17e5c8', '#ff4a82'] } satisfies Record<string, [string, string, string, string]>

/** Ground, main ink, bright, second hue: enough to draw a theme in small. From each design's own themes. */
export const SWATCH: Partial<Record<StyleId, Record<string, [string, string, string, string]>>> = {
  code_editor: {
    orbital: ['#05040a', '#f0b32a', '#47ffa9', '#39d6c8'], tokyo: ['#1a1b26', '#c0caf5', '#7dcfff', '#bb9af7'],
    'mono-red': ['#0b0b0c', '#e4e4e0', '#ff4a52', '#8b8b86'], ...SHARED,
    solarized: ['#fdf6e3', '#3f5259', '#1a659c', '#a83c0c'], merge: ['#0c0f13', '#c3ccd6', '#7cb7ff', '#d9b8ff'],
  },
  wireframe: { orbital: ['#05040a', '#f0b32a', '#47ffa9', '#39d6c8'], night: ['#0c0405', '#e23b46', '#5ef0f5', '#f5e63d'], ice: ['#050708', '#b9d3df', '#eaf8ff', '#6f9fc4'], ...SHARED,
    sodium: ['#0c0806', '#ffa14a', '#ff9a3c', '#ffdca8'], blackout: ['#060607', '#a3a6ac', '#ffd98a', '#a6a9b0'] },
  exchange: { amber: ['#050506', '#dba23c', '#47ffa9', '#f0b32a'], crimson: ['#060404', '#cdc4bb', '#f6efe4', '#e2352a'], midnight: ['#05070c', '#bfc7d4', '#9fc2ff', '#e4483a'], steel: ['#0a0c0e', '#b9c1c7', '#8fd0d8', '#e2b04a'],
    paper: ['#e6e1d6', '#2b2824', '#0d0c0b', '#b3231a'], bone: ['#050506', '#cfcabd', '#4fd796', '#e0a63a'], white: ['#050506', '#c6c9cc', '#ffffff', '#eef0f2'],
    cobalt: ['#0b1a5c', '#ccd8ff', '#86f7ff', '#ffe45c'], ledger: ['#dbeadb', '#1f3326', '#08180e', '#0d6438'] },
}

export const colorsOf = (style: StyleId, theme: string) => SWATCH[style]?.[theme] ?? Object.values(SWATCH[style] ?? {})[0] ?? ['#000000', '#ffffff', '#ffffff', '#888888']

/** What a design looks like, in a line under its picture. */
export const ABOUT: Partial<Record<StyleId, string>> = {
  code_editor: 'A code editor. Your workspaces are boxes in a file, with a terminal under it.',
  wireframe: 'A line-drawn city. Every workspace is a district, and its towers are its windows.',
  exchange: 'One grid from edge to edge. The day is a sun over water, and pictures are dots.',
}

/** Where things sit on each design's Map, in tenths of a 1440 x 980 px page: x, y, w, h. Only what a click can turn on or off. */
export const PLACES: Partial<Record<StyleId, Record<string, [number, number, number, number]>>> = {
  code_editor: { wordmark: [1, 0.6, 15, 3], stats: [100, 13, 43, 8.5], tokens: [100, 22.5, 43, 6], playing: [100, 44, 43, 8.5], status: [100, 54, 43, 13], log: [100, 68, 43, 9], terminal: [26, 80.5, 117, 14], timer: [40, 95.4, 14, 2.4] },
  wireframe: { wordmark: [2.8, 2.6, 13, 4.4], stats: [103, 41, 38, 11], tokens: [103, 53, 38, 4], playing: [103, 58, 38, 4], status: [103, 63, 38, 4], log: [103, 68, 38, 4], timer: [112, 94, 14, 3] },
  exchange: { wordmark: [1.8, 1, 23, 2.6], timer: [111, 1, 11, 2.6], playing: [1.6, 71, 25.6, 9], stats: [0.6, 81, 27.6, 4.6], tokens: [1.6, 87.5, 45, 5], status: [49, 87.5, 45, 5], log: [97, 87.5, 45, 5] },
}
