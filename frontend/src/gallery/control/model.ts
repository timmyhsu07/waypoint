// Three candidate control panels, drawn in each of the four designs (gallery only, until Tim picks one):
// 1 tabs, 2 a picture of the page to click, 3 a dock along the bottom. A design hands over one model; the panels never
// touch its settings. What was wrong with the first panel: every design's colors showed at once, a switch looked like a
// button, nothing said what it did, and it lay over the page it was changing.

import { useState } from 'react'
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
  zoom: number
  setZoom: (z: number) => void
  isDefault: boolean
  reset: () => void
}
export type Skin = 'code' | 'wire' | 'mono' | 'cyco'
export type Option = 0 | 1 | 2 | 3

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
  timer: 'The 25 minute focus timer',
  wordmark: 'The whole name, not just the W',
  split: 'A second file beside the first',
  terminal: 'The command line at the bottom',
}
export const flip = (id: string, label: string, on: boolean, set: (on: boolean) => void): Flip => ({ id, label, hint: HINT[id] ?? '', on, flip: () => set(!on) })

/** Ground, main ink, bright, second hue: enough to draw a theme in small. From each design's own themes. */
export const SWATCH: Partial<Record<StyleId, Record<string, [string, string, string, string]>>> = {
  code_editor: {
    orbital: ['#05040a', '#f0b32a', '#47ffa9', '#39d6c8'], tokyo: ['#1a1b26', '#c0caf5', '#7dcfff', '#bb9af7'], mono: ['#0b0b0c', '#e4e4e0', '#ffffff', '#8b8b86'],
    'mono-red': ['#0b0b0c', '#e4e4e0', '#ff4a52', '#8b8b86'], 'mono-blue': ['#0a0c12', '#e4e6ec', '#4d8dff', '#868c9c'], daylight: ['#fbf7ea', '#4a3300', '#0d6b45', '#b3123c'],
  },
  wireframe: { orbital: ['#05040a', '#f0b32a', '#47ffa9', '#39d6c8'], night: ['#0c0405', '#e23b46', '#5ef0f5', '#f5e63d'], 'mono-blue': ['#070707', '#d8d8d8', '#5b8cff', '#7a7a7a'], ice: ['#050708', '#b9d3df', '#eaf8ff', '#6f9fc4'] },
  cyber: { mono: ['#000000', '#ededed', '#ffffff', '#868686'], orbital: ['#05040a', '#f0b32a', '#47ffa9', '#c89420'], arasaka: ['#0a0a0b', '#ffffff', '#e34c52', '#8f313a'] },
  cyber_code: { orbital: ['#05040a', '#f0b32a', '#47ffa9', '#39d6c8'], glow: ['#0c0607', '#daf2fa', '#45ff7a', '#ff5c9a'], mono: ['#0b0b0c', '#e4e4e0', '#ffffff', '#9b9b95'], steel: ['#0e1318', '#c3ced9', '#a9d6ff', '#79b0e8'] },
}

/** Where things sit on each design's Map, in tenths of a 1440 x 980 px page: x, y, w, h. Only what a click can turn on or off. */
export const PLACES: Partial<Record<StyleId, Record<string, [number, number, number, number]>>> = {
  code_editor: { wordmark: [1, 0.6, 15, 3], stats: [100, 13, 43, 8.5], tokens: [100, 22.5, 43, 6], playing: [100, 44, 43, 8.5], status: [100, 54, 43, 13], log: [100, 68, 43, 9], terminal: [26, 80.5, 117, 14], timer: [40, 95.4, 14, 2.4] },
  wireframe: { wordmark: [2.8, 2.6, 13, 4.4], stats: [103, 41, 38, 11], tokens: [103, 53, 38, 4], playing: [103, 58, 38, 4], status: [103, 63, 38, 4], log: [103, 68, 38, 4], timer: [112, 94, 14, 3] },
  cyber: { timer: [2.8, 1.6, 17, 6.4], wordmark: [55, 1, 32, 8], tokens: [105, 52, 32, 26], stats: [37, 80, 31, 11], playing: [70, 80, 33, 11], status: [105, 79.5, 15.5, 11.5], log: [121.5, 79.5, 15.5, 11.5] },
  cyber_code: { timer: [2.4, 1.2, 17, 4], wordmark: [57, 1.2, 26, 4.4], stats: [106, 44, 31, 6.5], tokens: [106, 52, 31, 24], playing: [106, 78, 31, 9], status: [37, 74, 32, 15], log: [71, 74, 32, 15] },
}

const KEY = 'waypoint.gallery.control'
const isOption = (x: string | null): x is '0' | '1' | '2' | '3' => x !== null && /^[0-3]$/.test(x)

/** Which panel the gallery shows: ?control=1 to 3, else the last one tried. The app keeps the panel it has (0). */
export function useControlOption(live: boolean): [Option, (o: Option) => void, boolean] {
  const params = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
  const [o, set] = useState<Option>(() => {
    if (live || typeof window === 'undefined') return 0
    const asked = params.get('control')
    if (isOption(asked)) return Number(asked) as Option
    try {
      const last = window.localStorage.getItem(KEY)
      return isOption(last) ? (Number(last) as Option) : 1
    } catch {
      return 1
    }
  })
  const pick = (next: Option) => {
    set(next)
    try {
      window.localStorage.setItem(KEY, String(next))
    } catch {
      // Storage can be off; the choice then lasts until a reload.
    }
  }
  return [o, pick, !live && params.get('open') === 'control']
}
