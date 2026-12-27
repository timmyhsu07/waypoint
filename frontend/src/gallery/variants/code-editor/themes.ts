// Code editor direction: its nine color schemes. Orbital is the user's portfolio palette (timothyhsu.dev,
// "THcode"), measured on the site. Every text role must reach 4.5:1 on every ground of its scheme (themes.test.ts
// checks it).

export type ThemeId = 'orbital' | 'tokyo' | 'mono' | 'mono-red' | 'mono-blue' | 'daylight' | 'sumi' | 'wangan' | 'ghostwire'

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
  tokyo: {
    id: 'tokyo', label: 'Tokyo', dark: true,
    bg: '#1a1b26', side: '#16161e', hover: '#292e42', bar: '#16161e', bd: '#3b4261', bd2: '#24283b',
    fg: '#c0caf5', br: '#7dcfff', dim: '#9aa5ce', com: '#8c96c4', done: '#8c96c4',
    key: '#7aa2f7', kw: '#bb9af7', str: '#9ece6a', num: '#e0af68', hot: '#ff8095', link: '#73daca',
    gutter: '#414868', faint: '#414868', root: '#7aa2f7', rootFg: '#15161e', sel: '#3d59a1', selFg: '#ffffff',
    ws: { research: '#7aa2f7', academic: '#bb9af7', internships: '#e0af68', realtorch: '#73daca', prep: '#9ece6a' },
    crt: { glow: 6, glowPct: 35, scan: 0.08, pitch: 3 },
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
  sumi: {
    // Ink on warm paper: black does the work, red marks keys, numbers and what is urgent (urgent a shade brighter than the rest).
    id: 'sumi', label: 'Sumi', dark: false,
    bg: '#f2ece0', side: '#fbf7ee', hover: '#e7e0d0', bar: '#fbf7ee', bd: '#a8a296', bd2: '#cac4b8',
    fg: '#1c1b19', br: '#111111', dim: '#5a554c', com: '#5a554c', done: '#5a554c',
    key: '#aa0e28', kw: '#aa0e28', str: '#39352e', num: '#aa0e28', hot: '#bc102c', link: '#aa0e28',
    gutter: '#6b655a', faint: '#6b655a', root: '#121212', rootFg: '#f2ece0', sel: '#121212', selFg: '#f2ece0',
    ws: { research: '#121212', academic: '#5a554c', internships: '#bc102c', realtorch: '#6a6150', prep: '#3c4044' },
    crt: { glow: 0, glowPct: 0, scan: 0.05, pitch: 3 },
  },
  wangan: {
    // Night expressway: electric blue is live, red is what is selected, urgent is cream.
    id: 'wangan', label: 'Wangan', dark: true,
    bg: '#0a0b0e', side: '#101216', hover: '#182332', bar: '#101216', bd: '#1e344e', bd2: '#142030',
    fg: '#8fc4e8', br: '#4fb4ff', dim: '#6d90ab', com: '#6d90ab', done: '#6d90ab',
    key: '#93d0ea', kw: '#ff5a5f', str: '#aadcf4', num: '#e4cf86', hot: '#f5eaa8', link: '#4fb4ff',
    gutter: '#2b5078', faint: '#2b5078', root: '#f2353e', rootFg: '#0a0b0e', sel: '#f2353e', selFg: '#0a0b0e',
    ws: { research: '#4fb4ff', academic: '#8fa6ff', internships: '#ff6a70', realtorch: '#f0e4a4', prep: '#84d6da' },
    crt: { glow: 6, glowPct: 70, scan: 0.18, pitch: 3 },
  },
  ghostwire: {
    // Black glass: sea-green gray, one cold cyan, and urgent as the only warm color.
    id: 'ghostwire', label: 'Ghostwire', dark: true,
    bg: '#020706', side: '#060d0c', hover: '#0e1d1b', bar: '#060d0c', bd: '#142f2c', bd2: '#0c1d1b',
    fg: '#8fb5ae', br: '#17e5c8', dim: '#6f948e', com: '#6f948e', done: '#6f948e',
    key: '#80c8d6', kw: '#d98fa8', str: '#72d8b4', num: '#cfe0dc', hot: '#ff4a82', link: '#17e5c8',
    gutter: '#23504b', faint: '#23504b', root: '#17c4ad', rootFg: '#020706', sel: '#17c4ad', selFg: '#020706',
    ws: { research: '#17c4ad', academic: '#72a6d6', internships: '#ac93cb', realtorch: '#c3b384', prep: '#83c697' },
    crt: { glow: 6, glowPct: 70, scan: 0.18, pitch: 3 },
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
