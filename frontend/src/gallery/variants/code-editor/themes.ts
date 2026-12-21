// Code editor direction: its three color themes. Orbital is the user's portfolio palette (timothyhsu.dev,
// "THcode"), measured on the site; Mono and Daylight keep the same roles. Every text role must reach 4.5:1 on
// the editor, the side panels and the hover color (themes.test.ts checks it).

export type ThemeId = 'orbital' | 'mono' | 'ice' | 'arasaka' | 'daylight'

export type Theme = {
  id: ThemeId
  /** The name the status bar shows, as in the draft ("Orbital HUD"). */
  label: string
  dark: boolean
  bg: string
  side: string
  hover: string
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
  str: string
  num: string
  hot: string
  link: string
  /** Decoration only (line numbers, the empty half of a bar): no contrast rule. */
  gutter: string
  faint: string
  /** The red status bar item and the selected explorer row. */
  root: string
  rootFg: string
  sel: string
  selFg: string
  ws: { research: string; academic: string; internships: string; realtorch: string; prep: string }
}

export const THEMES: Record<ThemeId, Theme> = {
  orbital: {
    id: 'orbital', label: 'Orbital HUD', dark: true,
    bg: '#05040a', side: '#0a0713', hover: '#17112a', bd: '#2a1f08', bd2: '#140f05',
    fg: '#f0b32a', br: '#47ffa9', dim: '#a3852f', com: '#9c7f30', done: '#9a7d2e',
    key: '#39d6c8', str: '#47ffa9', num: '#ff6a1f', hot: '#ff4747', link: '#39d6c8',
    gutter: '#4d3c12', faint: '#6b5418',
    root: '#ff4747', rootFg: '#05040a', sel: '#f0b32a', selFg: '#05040a',
    ws: { research: '#39d6c8', academic: '#7d93ff', internships: '#ff5fd2', realtorch: '#ff6a1f', prep: '#47ffa9' },
  },
  mono: {
    id: 'mono', label: 'Mono', dark: true,
    bg: '#0b0b0c', side: '#121214', hover: '#1f1f23', bd: '#2c2c30', bd2: '#19191c',
    fg: '#e4e4e0', br: '#ffffff', dim: '#a4a49e', com: '#9b9b95', done: '#9b9b95',
    key: '#cfcfca', str: '#f4f4f1', num: '#c6c6c1', hot: '#ff6b6b', link: '#d6d6d2',
    gutter: '#46464b', faint: '#5a5a5f',
    root: '#e4e4e0', rootFg: '#0b0b0c', sel: '#e4e4e0', selFg: '#0b0b0c',
    ws: { research: '#f4f4f1', academic: '#cfcfca', internships: '#b9b9b4', realtorch: '#dadad6', prep: '#c4c4bf' },
  },
  ice: {
    id: 'ice', label: 'Ice', dark: true,
    bg: '#06121c', side: '#0a1b2a', hover: '#12293d', bd: '#1c3a54', bd2: '#10243a',
    fg: '#cfe9ff', br: '#ffffff', dim: '#8fb4d4', com: '#86abc9', done: '#86abc9',
    key: '#7fe0ff', str: '#9ff0d0', num: '#ffd37a', hot: '#ff8696', link: '#7fe0ff',
    gutter: '#35566f', faint: '#4a6c86',
    root: '#7fe0ff', rootFg: '#06121c', sel: '#cfe9ff', selFg: '#06121c',
    ws: { research: '#7fe0ff', academic: '#a3b8ff', internships: '#ff9fe0', realtorch: '#ffb27a', prep: '#9ff0d0' },
  },
  arasaka: {
    id: 'arasaka', label: 'Arasaka', dark: true,
    bg: '#0a0505', side: '#130808', hover: '#241010', bd: '#3a1414', bd2: '#1d0a0a',
    fg: '#f2d6d2', br: '#ffffff', dim: '#c9908a', com: '#bd8782', done: '#bd8782',
    key: '#ff7a6c', str: '#ffb9a3', num: '#ffd9ad', hot: '#ff5656', link: '#ff8f80',
    gutter: '#5a2a2a', faint: '#7a3a3a',
    root: '#ff5656', rootFg: '#0a0505', sel: '#f2d6d2', selFg: '#0a0505',
    ws: { research: '#ff8f80', academic: '#f2d6d2', internships: '#ffb9a3', realtorch: '#ffd9ad', prep: '#ff7a6c' },
  },
  daylight: {
    id: 'daylight', label: 'Daylight', dark: false,
    bg: '#fbf9f4', side: '#f2eee4', hover: '#e7e0cf', bd: '#d9cfb8', bd2: '#e9e3d4',
    fg: '#4a3500', br: '#0b6a44', dim: '#6a5619', com: '#6e5a22', done: '#6e5a22',
    key: '#006a65', str: '#0b6a44', num: '#a83800', hot: '#c0102c', link: '#006a65',
    gutter: '#b3a684', faint: '#cbbf9e',
    root: '#c0102c', rootFg: '#ffffff', sel: '#4a3500', selFg: '#fbf9f4',
    ws: { research: '#006a65', academic: '#3346c2', internships: '#a8107a', realtorch: '#a83800', prep: '#0b6a44' },
  },
}

export const TEXT_ROLES = ['fg', 'br', 'dim', 'com', 'done', 'key', 'str', 'num', 'hot', 'link'] as const

/** CSS variables for the root element. */
export function themeVars(t: Theme): Record<string, string> {
  const v: Record<string, string> = {}
  for (const k of ['bg', 'side', 'hover', 'bd', 'bd2', ...TEXT_ROLES, 'gutter', 'faint', 'root', 'rootFg', 'sel', 'selFg'] as const) {
    v[`--${k}`] = t[k]
  }
  for (const [id, c] of Object.entries(t.ws)) v[`--w-${id}`] = c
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
