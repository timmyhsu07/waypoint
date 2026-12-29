// Code editor direction: its fifteen color schemes, nine from before 0.20 and six editor schemes after them. Orbital is the user's portfolio palette (timothyhsu.dev,
// "THcode"), measured on the site. Every text role must reach 4.5:1 on every ground of its scheme (themes.test.ts
// checks it).

export type ThemeId = 'orbital' | 'tokyo' | 'mono' | 'mono-red' | 'mono-blue' | 'daylight' | 'sumi' | 'wangan' | 'ghostwire'
  | 'gruvbox' | 'nord' | 'rose-pine' | 'solarized' | 'blueprint' | 'merge'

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
  gruvbox: {
    // Gruvbox's dark palette (MIT), with red and the grays a step lighter so small text stays readable.
    id: 'gruvbox', label: 'Gruvbox', dark: true,
    bg: '#282828', side: '#1d2021', hover: '#32302f', bar: '#1d2021', bd: '#504945', bd2: '#35322f',
    fg: '#ebdbb2', br: '#fbf1c7', dim: '#b8a992', com: '#a99a86', done: '#a99a86',
    key: '#8ec07c', kw: '#ff7a68', str: '#b8bb26', num: '#fabd2f', hot: '#ff7a68', link: '#9dbfb0',
    gutter: '#665c54', faint: '#665c54', root: '#fe8019', rootFg: '#1d2021', sel: '#fabd2f', selFg: '#282828',
    ws: { research: '#9dbfb0', academic: '#e0a0b4', internships: '#fabd2f', realtorch: '#fe9a45', prep: '#b8bb26' },
    crt: { glow: 0, glowPct: 0, scan: 0, pitch: 3 },
  },
  nord: {
    // Nord's palette (MIT): slate blue ground, frost for keys, aurora for the rest.
    id: 'nord', label: 'Nord', dark: true,
    bg: '#2e3440', side: '#292e39', hover: '#353c4a', bar: '#292e39', bd: '#4c566a', bd2: '#3b4252',
    fg: '#d8dee9', br: '#eceff4', dim: '#b0bacb', com: '#a3aec0', done: '#a3aec0',
    key: '#88c0d0', kw: '#9db9d6', str: '#a3be8c', num: '#ebcb8b', hot: '#ee99a0', link: '#8fbcbb',
    gutter: '#56627a', faint: '#56627a', root: '#88c0d0', rootFg: '#2e3440', sel: '#88c0d0', selFg: '#2e3440',
    ws: { research: '#88c0d0', academic: '#a9bfe0', internships: '#cfa9c8', realtorch: '#e0a48f', prep: '#a3be8c' },
    crt: { glow: 0, glowPct: 0, scan: 0, pitch: 3 },
  },
  'rose-pine': {
    // Rosé Pine's palette (MIT): muted violet ground, rose, gold and foam.
    id: 'rose-pine', label: 'Rosé Pine', dark: true,
    bg: '#191724', side: '#1f1d2e', hover: '#26233a', bar: '#1f1d2e', bd: '#403d52', bd2: '#2a273f',
    fg: '#e0def4', br: '#ebbcba', dim: '#a5a1bf', com: '#9893b3', done: '#9893b3',
    key: '#9ccfd8', kw: '#c4a7e7', str: '#f6c177', num: '#ebbcba', hot: '#f07f9e', link: '#9ccfd8',
    gutter: '#524f67', faint: '#524f67', root: '#c4a7e7', rootFg: '#191724', sel: '#ebbcba', selFg: '#191724',
    ws: { research: '#9ccfd8', academic: '#c4a7e7', internships: '#f49ab4', realtorch: '#f6c177', prep: '#7fb8cc' },
    crt: { glow: 0, glowPct: 0, scan: 0, pitch: 3 },
  },
  solarized: {
    // Solarized's light ground (MIT) with its accents darkened: the originals are too pale for small text.
    id: 'solarized', label: 'Solarized', dark: false,
    bg: '#fdf6e3', side: '#eee8d5', hover: '#e8e1cc', bar: '#eee8d5', bd: '#cfc8b2', bd2: '#e6dfca',
    fg: '#3f5259', br: '#073642', dim: '#52646a', com: '#55666b', done: '#55666b',
    key: '#1a659c', kw: '#5a6100', str: '#0f6f67', num: '#a83c0c', hot: '#c0211e', link: '#1a659c',
    gutter: '#a9b0a8', faint: '#b8bcae', root: '#1a659c', rootFg: '#fdf6e3', sel: '#1f6fa8', selFg: '#ffffff',
    ws: { research: '#0f6f67', academic: '#5257ac', internships: '#b02a70', realtorch: '#a83c0c', prep: '#5a6100' },
    crt: { glow: 0, glowPct: 0, scan: 0, pitch: 3 },
  },
  blueprint: {
    // A drafting sheet: white line on Prussian blue, yellow pencil for numbers.
    id: 'blueprint', label: 'Blueprint', dark: true,
    bg: '#0b2b4c', side: '#08233f', hover: '#10365d', bar: '#08233f', bd: '#3a6694', bd2: '#1d4470',
    fg: '#d7e7f7', br: '#ffffff', dim: '#a3c1dd', com: '#93b4d3', done: '#93b4d3',
    key: '#8fd6ff', kw: '#ffffff', str: '#bfe6d6', num: '#ffdc6b', hot: '#ff9d8c', link: '#8fd6ff',
    gutter: '#3f6c9a', faint: '#3f6c9a', root: '#ffffff', rootFg: '#0b2b4c', sel: '#ffffff', selFg: '#0b2b4c',
    ws: { research: '#8fd6ff', academic: '#c2c6ff', internships: '#ffb3d1', realtorch: '#ffc58a', prep: '#a8ecc4' },
    crt: { glow: 0, glowPct: 0, scan: 0, pitch: 3 },
  },
  merge: {
    // A pull request: gray text, green for what was added, red for what was removed, blue for the lines about lines.
    id: 'merge', label: 'Merge', dark: true,
    bg: '#0c0f13', side: '#12161c', hover: '#1b222b', bar: '#12161c', bd: '#2b343f', bd2: '#1a2028',
    fg: '#c3ccd6', br: '#4fd675', dim: '#919ca9', com: '#8a95a2', done: '#8a95a2',
    key: '#7cb7ff', kw: '#ff8a8a', str: '#8be3a3', num: '#d9b8ff', hot: '#ff6f6b', link: '#7cb7ff',
    gutter: '#46515e', faint: '#46515e', root: '#2f9e4f', rootFg: '#04120a', sel: '#2b5fa8', selFg: '#ffffff',
    ws: { research: '#7cb7ff', academic: '#b7b0ff', internships: '#ff9ec4', realtorch: '#ffb27a', prep: '#4fd675' },
    crt: { glow: 0, glowPct: 0, scan: 0, pitch: 3 },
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
