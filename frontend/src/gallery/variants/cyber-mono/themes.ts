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
  ink: '#ffffff', 'ink-lo': '#dedede', 'on-ink': '#000000', grey: '#b5b5b5', 'grey-lo': '#a3a3a3', 'on-grey': '#000000', cell: '#b5b5b5',
  next: '#ffffff', 'next-lo': '#dedede', 'on-next': '#000000', now: '#ff4545', 'on-now': '#000000', urgent: '#ff4545', 'on-urgent': '#000000',
  clock: '#ffffff', 'clock-lo': '#dedede', 'on-clock': '#000000', word: '#ffffff', 'word-lo': '#8a8a8a', depth: '#555555', 'glow-c': '#ffffff', scan: 'rgba(0, 0, 0, 0.2)', scrim: 'rgba(0, 0, 0, 0.78)',
}
const inkOf = (ink: string, lo: string): Partial<Tokens> => ({ ink, 'ink-lo': lo, next: ink, 'next-lo': lo, 'glow-c': ink })

export type ThemeId = 'mono' | 'blue' | 'red' | 'steel' | 'daylight-steel' | 'orbital' | 'arasaka' | 'night'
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
  { id: 'blue', label: 'Mono blue', dark: true, t: { ...MONO, ...inkOf('#7aa7ff', '#6996ee') } },
  { id: 'red', label: 'Mono red', dark: true, t: { ...MONO, ...inkOf('#ff5a5a', '#ee5050'), now: '#ffffff', urgent: '#ffffff' } },
  {
    id: 'steel', label: 'Steel', dark: true,
    t: {
      bg: '#0b0f14', panel: '#121920', text: '#d3dce6', title: '#f1f5f9', bright: '#ffffff', num: '#ffffff', soft: '#9dabbb', off: '#8292a4', link: '#a9c8ee',
      line: '#364453', hair: '#222d39', rule: '#5d6f83', head: '#48586a', dash: '#56687b', grid: '#161e27', wire: '#6f8398', col: '#5f7388', dot: '#3f5063', 'dot-lo': '#1f2934',
      ink: '#7fa6d6', 'ink-lo': '#6f96c6', 'on-ink': '#05090e', grey: '#aab8c6', 'grey-lo': '#98a7b6', 'on-grey': '#0b0f14', cell: '#aab8c6',
      next: '#7fa6d6', 'next-lo': '#6f96c6', 'on-next': '#05090e', now: '#ff5a52', 'on-now': '#0b0f14', urgent: '#ff5a52', 'on-urgent': '#0b0f14',
      clock: '#e6edf4', 'clock-lo': '#cbd6e1', 'on-clock': '#0b0f14', word: '#ffffff', 'word-lo': '#7089a4', depth: '#41556b', 'glow-c': '#7fa6d6', scan: 'rgba(3, 7, 12, 0.24)', scrim: 'rgba(5, 8, 12, 0.8)',
    },
  },
  {
    id: 'daylight-steel', label: 'Steel light', dark: false,
    t: {
      bg: '#d9e0e7', panel: '#e9eef3', text: '#22303f', title: '#12233a', bright: '#10294a', num: '#12233a', soft: '#475769', off: '#506174', link: '#1c4d86',
      line: '#a3b1bf', hair: '#c7d1da', rule: '#6b7f94', head: '#93a3b4', dash: '#8596a7', grid: '#cdd6de', wire: '#73869a', col: '#8396a9', dot: '#a9b7c5', 'dot-lo': '#cbd5de',
      ink: '#1f4675', 'ink-lo': '#2c5485', 'on-ink': '#ffffff', grey: '#9fb1c3', 'grey-lo': '#92a6b9', 'on-grey': '#0e1c2e', cell: '#5b7590',
      next: '#1f4675', 'next-lo': '#2c5485', 'on-next': '#ffffff', now: '#ad1a12', 'on-now': '#ffffff', urgent: '#ad1a12', 'on-urgent': '#ffffff',
      clock: '#10294a', 'clock-lo': '#1b3658', 'on-clock': '#ffffff', word: '#10294a', 'word-lo': '#7c93ab', depth: '#a9bacb', 'glow-c': '#7fa6d6', scan: 'rgba(28, 52, 84, 0.07)', scrim: 'rgba(120, 136, 152, 0.72)',
    },
  },
  {
    id: 'orbital', label: 'Orbital', dark: true,
    t: {
      bg: '#05040a', panel: '#0a0713', text: '#f0b32a', title: '#f0b32a', bright: '#47ffa9', num: '#f0b32a', soft: '#a3852f', off: '#9c7f30', link: '#39d6c8',
      line: '#3d2e0e', hair: '#2a1f08', rule: '#6b5418', head: '#4d3c12', dash: '#6b5418', grid: '#120d1f', wire: '#8a6c1f', col: '#7d611c', dot: '#4d3c12', 'dot-lo': '#1d1530',
      ink: '#47ffa9', 'ink-lo': '#3be596', 'on-ink': '#05040a', grey: '#c89420', 'grey-lo': '#b5851b', 'on-grey': '#05040a', cell: '#c89420',
      next: '#47ffa9', 'next-lo': '#3be596', 'on-next': '#05040a', now: '#f0b32a', 'on-now': '#05040a', urgent: '#ff4747', 'on-urgent': '#05040a',
      clock: '#f0b32a', 'clock-lo': '#d99f20', 'on-clock': '#05040a', word: '#47ffa9', 'word-lo': '#8a6c1f', depth: '#3d2e0e', 'glow-c': '#47ffa9', scan: 'rgba(0, 0, 0, 0.24)', scrim: 'rgba(5, 4, 10, 0.82)',
    },
    hues: { research: '#39d6c8', academic: '#7d93ff', internships: '#ff5fd2', realtorch: '#ff6a1f', prep: '#47ffa9' },
  },
  {
    id: 'arasaka', label: 'Arasaka', dark: true,
    t: {
      bg: '#0a0a0b', panel: '#130f10', text: '#d0d0d4', title: '#ffffff', bright: '#ffffff', num: '#ffffff', soft: '#a09fa6', off: '#928b8f', link: '#39d6c8',
      line: '#4d1f26', hair: '#2e1a1e', rule: '#8f313a', head: '#6b2830', dash: '#6b2830', grid: '#1a1013', wire: '#8f313a', col: '#7a2a33', dot: '#5a222a', 'dot-lo': '#24161a',
      ink: '#e34c52', 'ink-lo': '#d9484e', 'on-ink': '#0a0a0b', grey: '#5a222a', 'grey-lo': '#4f1e25', 'on-grey': '#ffffff', cell: '#b83e46',
      next: '#e34c52', 'next-lo': '#d9484e', 'on-next': '#0a0a0b', now: '#ffffff', 'on-now': '#0a0a0b', urgent: '#ffffff', 'on-urgent': '#0a0a0b',
      clock: '#e34c52', 'clock-lo': '#d9484e', 'on-clock': '#0a0a0b', word: '#ffffff', 'word-lo': '#a8343c', depth: '#6b2830', 'glow-c': '#e34c52', scan: 'rgba(0, 0, 0, 0.26)', scrim: 'rgba(6, 6, 7, 0.82)',
    },
  },
  {
    id: 'night', label: 'Night map', dark: true,
    t: {
      bg: '#0c0305', panel: '#160609', text: '#f2b8b0', title: '#ffd3cb', bright: '#5ff0f5', num: '#ffd3cb', soft: '#c47f7a', off: '#b0706c', link: '#5ff0f5',
      line: '#6e1a22', hair: '#3a1016', rule: '#a5262f', head: '#7d1f28', dash: '#7d1f28', grid: '#240a0f', wire: '#a5262f', col: '#8a222b', dot: '#6e1a22', 'dot-lo': '#2c0c12',
      ink: '#5ff0f5', 'ink-lo': '#4fdade', 'on-ink': '#0c0305', grey: '#7d1f28', 'grey-lo': '#701b24', 'on-grey': '#ffe4de', cell: '#c4303b',
      next: '#f7e34a', 'next-lo': '#e6d23c', 'on-next': '#0c0305', now: '#f7e34a', 'on-now': '#0c0305', urgent: '#fff8f2', 'on-urgent': '#0c0305',
      clock: '#f7e34a', 'clock-lo': '#e6d23c', 'on-clock': '#0c0305', word: '#5ff0f5', 'word-lo': '#a5262f', depth: '#7d1f28', 'glow-c': '#5ff0f5', scan: 'rgba(0, 0, 0, 0.24)', scrim: 'rgba(12, 3, 5, 0.82)',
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
