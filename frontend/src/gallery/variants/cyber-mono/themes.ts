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

export type ThemeId = 'mono' | 'orbital' | 'arasaka' | 'sumi' | 'wangan' | 'ghostwire'
export type Theme = {
  id: ThemeId
  label: string
  dark: boolean
  t: Tokens
  /** The pictures' five inks: the sun, its low light, the distance, water and what is near, and stars. */
  art: [string, string, string, string, string]
  /** Workspace hues, for frames and names only; without them workspaces differ by fill alone. */
  hues?: Record<string, string>
}

export const THEMES: Theme[] = [
  { id: 'mono', label: 'Mono', dark: true, t: MONO, art: ['#ffb03b', '#ff4f9a', '#8a6bff', '#2fd9e8', '#f3ecd2'] },
  {
    id: 'orbital', label: 'Orbital', dark: true,
    art: ['#f0b32a', '#ff5fd2', '#7d93ff', '#39d6c8', '#47ffa9'],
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
    art: ['#e34c52', '#ff8a5c', '#8f313a', '#39d6c8', '#ffffff'],
    t: {
      bg: '#0a0a0b', panel: '#130f10', text: '#d0d0d4', title: '#ffffff', bright: '#ffffff', num: '#ffffff', soft: '#a09fa6', off: '#928b8f', link: '#39d6c8',
      line: '#4d1f26', hair: '#2e1a1e', rule: '#8f313a', head: '#6b2830', dash: '#6b2830', grid: '#1a1013', wire: '#8f313a', col: '#7a2a33', dot: '#5a222a', 'dot-lo': '#24161a',
      ink: '#e34c52', 'ink-lo': '#df4a50', 'on-ink': '#0a0a0b', grey: '#5a222a', 'grey-lo': '#562028', 'on-grey': '#ffffff', cell: '#b83e46',
      next: '#e34c52', 'next-lo': '#df4a50', 'on-next': '#0a0a0b', now: '#ffffff', 'on-now': '#0a0a0b', urgent: '#ffffff', 'on-urgent': '#0a0a0b',
      clock: '#e34c52', 'clock-lo': '#df4a50', 'on-clock': '#0a0a0b', word: '#ffffff', 'word-lo': '#a8343c', depth: '#6b2830', 'glow-c': '#e34c52', scan: 'rgba(0, 0, 0, 0.09)', scrim: 'rgba(6, 6, 7, 0.82)',
    },
  },
  {
    // Ink on warm paper: black does the work, one red marks the time and what is urgent.
    id: 'sumi', label: 'Sumi', dark: false,
    art: ['#bc102c', '#5a554c', '#a9a49a', '#3b3833', '#6b655a'],
    t: {
      bg: '#f2ece0', panel: '#f8f4eb', text: '#1c1b19', title: '#111111', bright: '#111111', num: '#111111', soft: '#5a554c', off: '#6b655a', link: '#121212',
      line: '#a9a49a', hair: '#d1c9c1', rule: '#6b655a', head: '#8f8a80', dash: '#928c83', grid: '#eae5d9', wire: '#797468', col: '#847e75', dot: '#8b857c', 'dot-lo': '#ddd8ce',
      ink: '#121212', 'ink-lo': '#171716', 'on-ink': '#f2ece0', grey: '#464541', 'grey-lo': '#4b4a45', 'on-grey': '#f2ece0', cell: '#47453e',
      next: '#111111', 'next-lo': '#171716', 'on-next': '#f2ece0', now: '#bc102c', 'on-now': '#f2ece0', urgent: '#bc102c', 'on-urgent': '#f2ece0',
      clock: '#1c1b19', 'clock-lo': '#21201d', 'on-clock': '#f2ece0', word: '#121212', 'word-lo': '#6b6860', depth: '#a8a296', 'glow-c': '#6b655a', scan: 'rgba(90, 74, 44, 0.04)', scrim: 'rgba(242, 236, 224, 0.82)',
    },
    hues: { research: '#1c1b19', academic: '#5a554c', internships: '#bc102c', realtorch: '#5a554c', prep: '#3b3833' },
  },
  {
    // Night expressway: charcoal, electric blue, red for what is selected.
    id: 'wangan', label: 'Wangan', dark: true,
    art: ['#f2353e', '#ff8a8e', '#2b5078', '#4fb4ff', '#f5eaa8'],
    t: {
      bg: '#0a0b0e', panel: '#101216', text: '#8fc4e8', title: '#dcecf7', bright: '#4fb4ff', num: '#dcecf7', soft: '#6d90ab', off: '#6d90ab', link: '#4fb4ff',
      line: '#222c36', hair: '#181b21', rule: '#2b5078', head: '#2b5078', dash: '#34506c', grid: '#0e1318', wire: '#5a7086', col: '#4f6779', dot: '#2d3d50', 'dot-lo': '#131a24',
      ink: '#f2353e', 'ink-lo': '#ee333c', 'on-ink': '#0a0b0e', grey: '#6b93ae', 'grey-lo': '#678ea8', 'on-grey': '#0a0b0e', cell: '#6b93ae',
      next: '#4fb4ff', 'next-lo': '#4aacf5', 'on-next': '#0a0b0e', now: '#ff5a5f', 'on-now': '#0a0b0e', urgent: '#f5eaa8', 'on-urgent': '#0a0b0e',
      clock: '#8fc4e8', 'clock-lo': '#88bbde', 'on-clock': '#0a0b0e', word: '#4fb4ff', 'word-lo': '#a82a34', depth: '#1d3f66', 'glow-c': '#4fb4ff', scan: 'rgba(0, 0, 0, 0.09)', scrim: 'rgba(6, 7, 10, 0.82)',
    },
    hues: { research: '#4fb4ff', academic: '#93a6f0', internships: '#ee7a7f', realtorch: '#e8e2b4', prep: '#8fd0d4' },
  },
  {
    // Black glass: sea-green gray and one cold cyan; urgent is the only warm color.
    id: 'ghostwire', label: 'Ghostwire', dark: true,
    art: ['#cfe0dc', '#7da8cb', '#2c645d', '#17e5c8', '#a69cc4'],
    t: {
      bg: '#020706', panel: '#060d0c', text: '#8fb5ae', title: '#cfe0dc', bright: '#17e5c8', num: '#cfe0dc', soft: '#6f948e', off: '#6f948e', link: '#17e5c8',
      line: '#192823', hair: '#142220', rule: '#23504b', head: '#23504b', dash: '#2f4c47', grid: '#071210', wire: '#5d7671', col: '#4f6a65', dot: '#243a37', 'dot-lo': '#0c1716',
      ink: '#17c4ad', 'ink-lo': '#15bda7', 'on-ink': '#020706', grey: '#68847f', 'grey-lo': '#647f7a', 'on-grey': '#020706', cell: '#6b8782',
      next: '#17e5c8', 'next-lo': '#15dcc0', 'on-next': '#020706', now: '#e6f4f0', 'on-now': '#020706', urgent: '#ff4a82', 'on-urgent': '#020706',
      clock: '#8fb5ae', 'clock-lo': '#88ada6', 'on-clock': '#020706', word: '#17e5c8', 'word-lo': '#178070', depth: '#0c4a42', 'glow-c': '#17e5c8', scan: 'rgba(0, 0, 0, 0.09)', scrim: 'rgba(2, 7, 6, 0.82)',
    },
    hues: { research: '#2fc4b0', academic: '#7da8cb', internships: '#a69cc4', realtorch: '#bbb596', prep: '#8cc4a0' },
  },
]

export const themeOf = (id: string): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0]

/** The theme as CSS variables on the root. */
export function cssVars(t: Theme): Record<string, string> {
  return {
    ...Object.fromEntries(TOKENS.map((k) => [`--${k}`, t.t[k]])),
    ...Object.fromEntries(t.art.map((c, i) => [`--art-${i + 1}`, c])),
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
