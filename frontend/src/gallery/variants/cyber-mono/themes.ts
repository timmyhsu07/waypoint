// Cyber mono: every color of every theme, in one place. A theme sets the whole set: ground, grays, bars, wires and
// glow move together. Urgent is always a solid block; where red is already the theme's color, it turns white.

export const TOKENS = [
  'bg', 'panel', 'text', 'title', 'bright', 'num', 'soft', 'off', 'link', // grounds and text
  'line', 'hair', 'rule', 'head', 'dash', 'grid', 'wire', 'col', 'dot', 'dot-lo', // lines and dither
  'ink', 'ink-lo', 'on-ink', 'grey', 'grey-lo', 'on-grey', 'cell', // the lit bar, the quiet bar, a meter's cells
  'next', 'next-lo', 'on-next', 'now', 'on-now', 'urgent', 'on-urgent',
  'clock', 'clock-lo', 'on-clock', 'word', 'word-lo', 'depth', 'glow-c', 'scan', 'scrim',
] as const
export type Token = (typeof TOKENS)[number]
export type Tokens = Record<Token, string>

const MONO: Tokens = {
  bg: '#000000', panel: '#090909', text: '#ededed', title: '#ffffff', bright: '#ffffff', num: '#ffffff', soft: '#a8a8a8', off: '#868686', link: '#ffffff',
  line: '#3d3d3d', hair: '#2a2a2a', rule: '#6a6a6a', head: '#4c4c4c', dash: '#5c5c5c', grid: '#141414', wire: '#7d7d7d', col: '#757575', dot: '#4a4a4a', 'dot-lo': '#242424',
  ink: '#ffffff', 'ink-lo': '#f2f2f2', 'on-ink': '#000000', grey: '#b5b5b5', 'grey-lo': '#aeaeae', 'on-grey': '#000000', cell: '#b5b5b5',
  next: '#ffffff', 'next-lo': '#f2f2f2', 'on-next': '#000000', now: '#ff4545', 'on-now': '#000000', urgent: '#ff4545', 'on-urgent': '#000000',
  clock: '#ffffff', 'clock-lo': '#f2f2f2', 'on-clock': '#000000', word: '#ffffff', 'word-lo': '#8a8a8a', depth: '#555555', 'glow-c': '#ffffff', scan: 'rgba(0, 0, 0, 0.07)', scrim: 'rgba(0, 0, 0, 0.78)',
}

export type ThemeId = 'mono' | 'orbital' | 'arasaka'
export type Theme = {
  id: ThemeId
  label: string
  dark: boolean
  t: Tokens
  /** Workspace hues, for frames and names only; without them workspaces differ by fill alone. */
  hues?: Record<string, string>
}

export const THEMES: Theme[] = [
  { id: 'mono', label: 'Mono', dark: true, t: MONO },
  {
    id: 'orbital', label: 'Orbital', dark: true,
    t: {
      bg: '#05040a', panel: '#0a0713', text: '#f0b32a', title: '#f0b32a', bright: '#47ffa9', num: '#f0b32a', soft: '#a3852f', off: '#9c7f30', link: '#39d6c8',
      line: '#3d2e0e', hair: '#2a1f08', rule: '#6b5418', head: '#4d3c12', dash: '#6b5418', grid: '#120d1f', wire: '#8a6c1f', col: '#7d611c', dot: '#4d3c12', 'dot-lo': '#1d1530',
      ink: '#47ffa9', 'ink-lo': '#42f5a2', 'on-ink': '#05040a', grey: '#c89420', 'grey-lo': '#c18e1e', 'on-grey': '#05040a', cell: '#c89420',
      next: '#47ffa9', 'next-lo': '#42f5a2', 'on-next': '#05040a', now: '#f0b32a', 'on-now': '#05040a', urgent: '#ff4747', 'on-urgent': '#05040a',
      clock: '#f0b32a', 'clock-lo': '#e7ab26', 'on-clock': '#05040a', word: '#47ffa9', 'word-lo': '#8a6c1f', depth: '#3d2e0e', 'glow-c': '#47ffa9', scan: 'rgba(0, 0, 0, 0.08)', scrim: 'rgba(5, 4, 10, 0.82)',
    },
    hues: { research: '#39d6c8', academic: '#7d93ff', internships: '#ff5fd2', realtorch: '#ff6a1f', prep: '#47ffa9' },
  },
  {
    id: 'arasaka', label: 'Arasaka', dark: true,
    t: {
      bg: '#0a0a0b', panel: '#130f10', text: '#d0d0d4', title: '#ffffff', bright: '#ffffff', num: '#ffffff', soft: '#a09fa6', off: '#928b8f', link: '#39d6c8',
      line: '#4d1f26', hair: '#2e1a1e', rule: '#8f313a', head: '#6b2830', dash: '#6b2830', grid: '#1a1013', wire: '#8f313a', col: '#7a2a33', dot: '#5a222a', 'dot-lo': '#24161a',
      ink: '#e34c52', 'ink-lo': '#df4a50', 'on-ink': '#0a0a0b', grey: '#5a222a', 'grey-lo': '#562028', 'on-grey': '#ffffff', cell: '#b83e46',
      next: '#e34c52', 'next-lo': '#df4a50', 'on-next': '#0a0a0b', now: '#ffffff', 'on-now': '#0a0a0b', urgent: '#ffffff', 'on-urgent': '#0a0a0b',
      clock: '#e34c52', 'clock-lo': '#df4a50', 'on-clock': '#0a0a0b', word: '#ffffff', 'word-lo': '#a8343c', depth: '#6b2830', 'glow-c': '#e34c52', scan: 'rgba(0, 0, 0, 0.09)', scrim: 'rgba(6, 6, 7, 0.82)',
    },
  },
]

export const themeOf = (id: string): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0]

/** The theme as CSS variables on the root. */
export function cssVars(t: Theme): Record<string, string> {
  return {
    ...Object.fromEntries(TOKENS.map((k) => [`--${k}`, t.t[k]])),
    ...Object.fromEntries(Object.entries(t.hues ?? {}).map(([k, v]) => [`--ws-${k}`, v])),
  }
}

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
