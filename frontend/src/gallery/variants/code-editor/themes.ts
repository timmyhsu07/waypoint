// Code editor direction: its eleven color schemes. Orbital is the user's portfolio palette (timothyhsu.dev,
// "THcode"), measured on the site; Ice and Arasaka start from .th-ice and .th-arasaka in src/theme.css. Every
// text role must reach 4.5:1 on every ground of its scheme (themes.test.ts checks it).

export type ThemeId =
  | 'orbital' | 'ice' | 'arasaka' | 'scarlet' | 'tokyo' | 'phosphor' | 'amber'
  | 'mono' | 'mono-red' | 'mono-blue' | 'daylight'

type PerWs<T> = { research: T; academic: T; internships: T; realtorch: T; prep: T }

export type Theme = {
  id: ThemeId
  /** The name the status bar shows, as in the draft ("Orbital HUD"). */
  label: string
  dark: boolean
  /** One ink: workspaces differ by value and weight, and the only hue (if any) is the accent. */
  oneInk?: boolean
  bg: string
  side: string
  hover: string
  /** The status bar's ground. */
  bar: string
  /** Panel borders, and the fainter line under the breadcrumbs. */
  bd: string
  bd2: string
  /** Text roles. */
  fg: string
  br: string
  dim: string
  com: string
  done: string
  key: string
  kw: string
  str: string
  num: string
  hot: string
  link: string
  /** Where red is already the scheme's color (or there is one ink), urgent text is a filled block instead. */
  hotFill?: { bg: string; fg: string }
  /** Decoration only (line numbers, the empty half of a bar): no contrast rule. */
  gutter: string
  faint: string
  /** The status bar's first block and the selected explorer row. */
  root: string
  rootFg: string
  sel: string
  selFg: string
  ws: PerWs<string>
  wsWeight?: PerWs<number>
  /** Tube: glow radius (px) and strength (%) on bright text, a faint halo on all code (%), scanline darkness
   * and pitch (px), and the light behind the editor (a color no brighter than the text can stand). */
  crt: { glow: number; glowPct: number; halo?: number; scan: number; pitch: number; bloom?: string }
}

const HEAVY: PerWs<number> = { research: 700, academic: 400, internships: 700, realtorch: 400, prep: 700 }

export const THEMES: Record<ThemeId, Theme> = {
  orbital: {
    id: 'orbital', label: 'Orbital HUD', dark: true,
    bg: '#05040a', side: '#0a0713', hover: '#17112a', bar: '#0a0713', bd: '#2a1f08', bd2: '#140f05',
    fg: '#f0b32a', br: '#47ffa9', dim: '#a3852f', com: '#9c7f30', done: '#9a7d2e',
    key: '#39d6c8', kw: '#ff4747', str: '#47ffa9', num: '#ff6a1f', hot: '#ff4747', link: '#39d6c8',
    gutter: '#4d3c12', faint: '#6b5418', root: '#ff4747', rootFg: '#05040a', sel: '#f0b32a', selFg: '#05040a',
    ws: { research: '#39d6c8', academic: '#7d93ff', internships: '#ff5fd2', realtorch: '#ff6a1f', prep: '#47ffa9' },
    crt: { glow: 6, glowPct: 100, scan: 0.22, pitch: 3 },
  },
  ice: {
    id: 'ice', label: 'Ice', dark: true,
    bg: '#0a0a0a', side: '#0a1226', hover: '#132042', bar: '#0c1836', bd: '#22397a', bd2: '#132042',
    fg: '#c9d6f2', br: '#ffffff', dim: '#8a9dcb', com: '#7f93c4', done: '#a98be0',
    key: '#6ea2ff', kw: '#b78bff', str: '#2ff3e0', num: '#ff7ac8', hot: '#ffffff', link: '#2ff3e0',
    hotFill: { bg: '#ffffff', fg: '#0a0a0a' },
    gutter: '#2c4fa3', faint: '#22397a', root: '#0f67f5', rootFg: '#ffffff', sel: '#0f67f5', selFg: '#ffffff',
    ws: { research: '#5b95ff', academic: '#b78bff', internships: '#ff7ac8', realtorch: '#2ff3e0', prep: '#dbe6ff' },
    crt: { glow: 7, glowPct: 80, scan: 0.16, pitch: 3 },
  },
  arasaka: {
    id: 'arasaka', label: 'Arasaka', dark: true,
    bg: '#0a0a0b', side: '#130f10', hover: '#24161a', bar: '#1a0d10', bd: '#5a222a', bd2: '#24161a',
    fg: '#d0d0d4', br: '#ffffff', dim: '#98989f', com: '#928b8f', done: '#928b8f',
    key: '#ff5f66', kw: '#ff5f66', str: '#39d6c8', num: '#ffd400', hot: '#ffffff', link: '#39d6c8',
    hotFill: { bg: '#ffffff', fg: '#0a0a0b' },
    gutter: '#5a2a31', faint: '#4d1f26', root: '#e34c52', rootFg: '#0a0a0b', sel: '#e34c52', selFg: '#0a0a0b',
    ws: { research: '#ff5f66', academic: '#c8c8cc', internships: '#ffd400', realtorch: '#ff9d5c', prep: '#39d6c8' },
    crt: { glow: 5, glowPct: 85, scan: 0.26, pitch: 3 },
  },
  scarlet: {
    id: 'scarlet', label: 'Scarlet', dark: true,
    bg: '#42060c', side: '#2c0307', hover: '#5e0c15', bar: '#1d0204', bd: '#8f1a26', bd2: '#5e0c15',
    fg: '#f6dfcd', br: '#ffffff', dim: '#dda596', com: '#d49c8e', done: '#d49c8e',
    key: '#ffb09f', kw: '#ffc861', str: '#fff0b8', num: '#ffc861', hot: '#fff3e2', link: '#9fd9cc',
    hotFill: { bg: '#fff3e2', fg: '#8a0713' },
    gutter: '#93333a', faint: '#8f2a33', root: '#e3202e', rootFg: '#ffffff', sel: '#d81a28', selFg: '#ffffff',
    ws: { research: '#fff3e2', academic: '#ffc861', internships: '#ff9f93', realtorch: '#9fd9cc', prep: '#e9b3e6' },
    crt: { glow: 8, glowPct: 45, scan: 0.14, pitch: 3, bloom: '#570911' },
  },
  tokyo: {
    id: 'tokyo', label: 'Tokyo', dark: true,
    bg: '#1a1b26', side: '#16161e', hover: '#292e42', bar: '#16161e', bd: '#3b4261', bd2: '#24283b',
    fg: '#c0caf5', br: '#7dcfff', dim: '#9aa5ce', com: '#8c96c4', done: '#8c96c4',
    key: '#7aa2f7', kw: '#bb9af7', str: '#9ece6a', num: '#e0af68', hot: '#ff8095', link: '#73daca',
    gutter: '#414868', faint: '#414868', root: '#7aa2f7', rootFg: '#15161e', sel: '#3d59a1', selFg: '#ffffff',
    ws: { research: '#7aa2f7', academic: '#bb9af7', internships: '#e0af68', realtorch: '#73daca', prep: '#9ece6a' },
    crt: { glow: 6, glowPct: 35, scan: 0.08, pitch: 3 },
  },
  phosphor: {
    id: 'phosphor', label: 'Phosphor', dark: true, oneInk: true,
    bg: '#020a05', side: '#031108', hover: '#0a2a15', bar: '#05200f', bd: '#1a5c31', bd2: '#0c2f18',
    fg: '#62ea8a', br: '#dcffe5', dim: '#3fb863', com: '#3bb05e', done: '#3bb05e',
    key: '#8ff5ac', kw: '#4fd077', str: '#c4ffd3', num: '#8ff5ac', hot: '#dcffe5', link: '#c4ffd3',
    hotFill: { bg: '#c4ffd3', fg: '#021006' },
    gutter: '#1f6638', faint: '#1a5c31', root: '#62ea8a', rootFg: '#021006', sel: '#43bf69', selFg: '#010602',
    ws: { research: '#f0fff3', academic: '#3bb05e', internships: '#82e39e', realtorch: '#50c675', prep: '#b4f6c5' },
    wsWeight: HEAVY,
    crt: { glow: 9, glowPct: 90, halo: 40, scan: 0.34, pitch: 4, bloom: '#06200f' },
  },
  amber: {
    id: 'amber', label: 'Amber', dark: true, oneInk: true,
    bg: '#0e0600', side: '#160900', hover: '#331700', bar: '#2a1200', bd: '#6b3205', bd2: '#351800',
    fg: '#ff9736', br: '#fff0dc', dim: '#dc7a1e', com: '#d2731a', done: '#d2731a',
    key: '#ffb870', kw: '#ee8420', str: '#ffd6a6', num: '#ffb870', hot: '#fff0dc', link: '#ffd6a6',
    hotFill: { bg: '#ffd9ad', fg: '#1a0a00' },
    gutter: '#7a3b08', faint: '#6b3205', root: '#ff8a1f', rootFg: '#1a0a00', sel: '#ee8420', selFg: '#0e0600',
    ws: { research: '#fff0dc', academic: '#d8741a', internships: '#ffb870', realtorch: '#ee8420', prep: '#ffd6a6' },
    wsWeight: HEAVY,
    crt: { glow: 9, glowPct: 80, halo: 35, scan: 0.3, pitch: 4, bloom: '#261000' },
  },
  mono: {
    id: 'mono', label: 'Mono', dark: true, oneInk: true,
    bg: '#0b0b0c', side: '#121214', hover: '#1f1f23', bar: '#121214', bd: '#2c2c30', bd2: '#19191c',
    fg: '#e4e4e0', br: '#ffffff', dim: '#a4a49e', com: '#9b9b95', done: '#9b9b95',
    key: '#cfcfca', kw: '#ff6b6b', str: '#f4f4f1', num: '#c6c6c1', hot: '#ff6b6b', link: '#d6d6d2',
    gutter: '#46464b', faint: '#5a5a5f', root: '#e4e4e0', rootFg: '#0b0b0c', sel: '#e4e4e0', selFg: '#0b0b0c',
    ws: { research: '#ffffff', academic: '#8d8d88', internships: '#d0d0cc', realtorch: '#a3a39e', prep: '#bcbcb7' },
    wsWeight: HEAVY,
    crt: { glow: 6, glowPct: 100, scan: 0.22, pitch: 3 },
  },
  'mono-red': {
    id: 'mono-red', label: 'Mono red', dark: true, oneInk: true,
    bg: '#0c0a0a', side: '#131010', hover: '#221c1c', bar: '#131010', bd: '#352c2c', bd2: '#1d1818',
    fg: '#dcd7d7', br: '#ffffff', dim: '#a09a9a', com: '#989292', done: '#989292',
    key: '#ff5a5f', kw: '#ffffff', str: '#ffb8ba', num: '#cdc8c8', hot: '#ff5a5f', link: '#ff5a5f',
    hotFill: { bg: '#ff3b41', fg: '#0c0a0a' },
    gutter: '#4c4343', faint: '#5c5252', root: '#ffffff', rootFg: '#0c0a0a', sel: '#6d1318', selFg: '#ffffff',
    ws: { research: '#ffffff', academic: '#918c8c', internships: '#d4cfcf', realtorch: '#a8a3a3', prep: '#bfbaba' },
    wsWeight: HEAVY,
    crt: { glow: 7, glowPct: 90, scan: 0.24, pitch: 3 },
  },
  'mono-blue': {
    id: 'mono-blue', label: 'Mono blue', dark: true, oneInk: true,
    bg: '#090b0f', side: '#0f1218', hover: '#1a1f29', bar: '#0f1218', bd: '#2a313d', bd2: '#171c24',
    fg: '#d8dde5', br: '#ffffff', dim: '#989fab', com: '#9097a3', done: '#9097a3',
    key: '#5f9dff', kw: '#ffffff', str: '#b5d1ff', num: '#c6ccd6', hot: '#ffffff', link: '#5f9dff',
    hotFill: { bg: '#ffffff', fg: '#090b0f' },
    gutter: '#3f4652', faint: '#505866', root: '#2f7bff', rootFg: '#04070d', sel: '#2f7bff', selFg: '#04070d',
    ws: { research: '#ffffff', academic: '#878d97', internships: '#ccd2da', realtorch: '#9fa5af', prep: '#b7bdc7' },
    wsWeight: HEAVY,
    crt: { glow: 7, glowPct: 90, scan: 0.18, pitch: 3 },
  },
  daylight: {
    id: 'daylight', label: 'Daylight', dark: false,
    bg: '#fbf9f4', side: '#f2eee4', hover: '#e7e0cf', bar: '#f2eee4', bd: '#d9cfb8', bd2: '#e9e3d4',
    fg: '#4a3500', br: '#0b6a44', dim: '#6a5619', com: '#6e5a22', done: '#6e5a22',
    key: '#006a65', kw: '#c0102c', str: '#0b6a44', num: '#a83800', hot: '#c0102c', link: '#006a65',
    gutter: '#b3a684', faint: '#cbbf9e', root: '#c0102c', rootFg: '#ffffff', sel: '#4a3500', selFg: '#fbf9f4',
    ws: { research: '#006a65', academic: '#3346c2', internships: '#a8107a', realtorch: '#a83800', prep: '#0b6a44' },
    crt: { glow: 3, glowPct: 35, scan: 0.05, pitch: 3 },
  },
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]

/** "Mono Red", "mono red" and "mono-red" all name the same scheme. */
export function themeFor(word: string): ThemeId | null {
  const w = word.trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/\.json$/, '')
  return THEME_IDS.find((id) => id === w || THEMES[id].label.toLowerCase().replace(/\s+/g, '-') === w) ?? null
}

/** The colors a scheme's swatch shows, on its own ground. */
export function swatch(t: Theme): string[] {
  return [t.sel, t.fg, t.key, t.str, t.num, t.hotFill?.bg ?? t.hot]
}

export const TEXT_ROLES = ['fg', 'br', 'dim', 'com', 'done', 'key', 'kw', 'str', 'num', 'hot', 'link'] as const

/** Every color text sits on: the editor, side panels, hovered rows, the status bar, the lit screen. */
export function grounds(t: Theme): string[] {
  return [t.bg, t.side, t.hover, t.bar, ...(t.crt.bloom ? [t.crt.bloom] : [])]
}

/** CSS variables for the root element. */
export function themeVars(t: Theme): Record<string, string> {
  const v: Record<string, string> = {}
  for (const k of ['bg', 'side', 'hover', 'bar', 'bd', 'bd2', ...TEXT_ROLES, 'gutter', 'faint', 'root', 'rootFg', 'sel', 'selFg'] as const) {
    v[`--${k}`] = t[k]
  }
  for (const [id, c] of Object.entries(t.ws)) v[`--w-${id}`] = c
  for (const [id, n] of Object.entries(t.wsWeight ?? {})) v[`--ww-${id}`] = String(n)
  v['--hotBg'] = t.hotFill?.bg ?? 'transparent'
  v['--hotInk'] = t.hotFill?.fg ?? t.hot
  v['--glow'] = `0 0 ${t.crt.glow}px color-mix(in srgb, currentColor ${t.crt.glowPct}%, transparent)`
  v['--halo'] = t.crt.halo ? `0 0 5px color-mix(in srgb, currentColor ${t.crt.halo}%, transparent)` : 'none'
  v['--scan'] = `repeating-linear-gradient(0deg, rgba(0, 0, 0, ${t.crt.scan}) 0 1px, transparent 1px ${t.crt.pitch}px)`
  v['--bloom'] = t.crt.bloom ? `radial-gradient(ellipse 70% 75% at 50% 45%, ${t.crt.bloom}, transparent)` : 'none'
  return v
}

function channel(hex: string, i: number): number {
  const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2)
}

/** WCAG contrast ratio of two #rrggbb colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
