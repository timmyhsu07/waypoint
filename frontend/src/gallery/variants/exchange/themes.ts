// Terminal: its nine colorways, picked for being serious. None glows. Amber is the first: the Orbital colors without
// the light around them. From 0.20: Cobalt, a blue text screen, and Ledger, green-bar printer paper. Every text role
// must reach 4.5:1 on the ground (code.test.ts checks it).

export const THEME_IDS = ['amber', 'crimson', 'midnight', 'steel', 'paper', 'bone', 'white', 'cobalt', 'ledger'] as const
export type ThemeId = (typeof THEME_IDS)[number]

/** Text roles: fg body, dim what matters less, hi names, am the present, go what is next or can be done, key links and the
 * first part of a note's line. A workspace's own color marks its name, its line and its events, nothing else. */
export const TEXT_ROLES = ['fg', 'dim', 'hi', 'am', 'go', 'key', 'research', 'academic', 'internships', 'realtorch', 'prep'] as const
type Role = (typeof TEXT_ROLES)[number]

/** Besides text: the ground, two hairlines, what is picked and its text, and what is late. */
export type Theme = Record<Role | 'bg' | 'line' | 'line2' | 'sel' | 'selFg' | 'hot', string> & { label: string }

export const THEMES: Record<ThemeId, Theme> = {
  amber: {
    label: 'Amber', bg: '#050506', fg: '#dba23c', dim: '#a07c31', hi: '#ffd98a', line: '#2c230f', line2: '#6b5418', am: '#f0b32a', go: '#47ffa9', sel: '#47ffa9', selFg: '#050506', key: '#39d6c8', hot: '#ff4d47',
    research: '#39d6c8', academic: '#8a9cff', internships: '#ff6fd6', realtorch: '#ff7a35', prep: '#47ffa9',
  },
  crimson: {
    label: 'Crimson', bg: '#060404', fg: '#cdc4bb', dim: '#95887f', hi: '#f6efe4', line: '#2b1a18', line2: '#6d3a34', am: '#e2352a', go: '#f6efe4', sel: '#cc241a', selFg: '#fff6ec', key: '#b9877b', hot: '#ff4b3b',
    research: '#f0e6d8', academic: '#e2564b', internships: '#d39a8c', realtorch: '#c9b08e', prep: '#a99c90',
  },
  midnight: {
    label: 'Midnight', bg: '#05070c', fg: '#bfc7d4', dim: '#7f8a9c', hi: '#f1f4f9', line: '#182030', line2: '#42506a', am: '#e4483a', go: '#9fc2ff', sel: '#dfe7f4', selFg: '#05070c', key: '#7fa3dc', hot: '#ff5a48',
    research: '#8fc3e8', academic: '#93a4f4', internships: '#d58fc0', realtorch: '#e29a72', prep: '#8fcbb8',
  },
  steel: {
    label: 'Steel', bg: '#0a0c0e', fg: '#b9c1c7', dim: '#828c94', hi: '#eef2f4', line: '#20262b', line2: '#4b565f', am: '#e2b04a', go: '#8fd0d8', sel: '#c9d4da', selFg: '#0a0c0e', key: '#84aebc', hot: '#ef5b45',
    research: '#8cc7cf', academic: '#9fb0d8', internships: '#c3a0bd', realtorch: '#d3a480', prep: '#9fc4a4',
  },
  paper: {
    label: 'Paper', bg: '#e6e1d6', fg: '#2b2824', dim: '#625c52', hi: '#0d0c0b', line: '#cdc6b8', line2: '#8a8376', am: '#b3231a', go: '#0d0c0b', sel: '#0d0c0b', selFg: '#f2ede2', key: '#4c4940', hot: '#bd2217',
    research: '#1f5f5a', academic: '#3a4696', internships: '#8c2f69', realtorch: '#99440f', prep: '#2f6136',
  },
  bone: {
    label: 'Bone', bg: '#050506', fg: '#cfcabd', dim: '#8d897e', hi: '#fbf6e8', line: '#262624', line2: '#5a5850', am: '#e0a63a', go: '#4fd796', sel: '#e9e3d3', selFg: '#050506', key: '#5fb8ae', hot: '#f2503f',
    research: '#56bdb2', academic: '#8f9bee', internships: '#d97fc0', realtorch: '#e98352', prep: '#63cf97',
  },
  white: {
    label: 'White', bg: '#050506', fg: '#c6c9cc', dim: '#868b90', hi: '#ffffff', line: '#222528', line2: '#565b60', am: '#eef0f2', go: '#ffffff', sel: '#ffffff', selFg: '#050506', key: '#9aa1a7', hot: '#ff4236',
    research: '#e6e8ea', academic: '#e6e8ea', internships: '#e6e8ea', realtorch: '#e6e8ea', prep: '#e6e8ea',
  },
  cobalt: {
    label: 'Cobalt', bg: '#0b1a5c', fg: '#ccd8ff', dim: '#97a9ea', hi: '#ffffff', line: '#23368a', line2: '#526bcf', am: '#ffe45c', go: '#86f7ff', sel: '#ffe45c', selFg: '#0b1a5c', key: '#86f7ff', hot: '#ff9d8f',
    research: '#86f7ff', academic: '#c0caff', internships: '#ffb3e2', realtorch: '#ffc480', prep: '#aaf5a4',
  },
  ledger: {
    label: 'Ledger', bg: '#dbeadb', fg: '#1f3326', dim: '#47604e', hi: '#08180e', line: '#bad2bd', line2: '#7a9a81', am: '#0d6438', go: '#08180e', sel: '#14532d', selFg: '#eef7ee', key: '#28557f', hot: '#b0231b',
    research: '#0d5b62', academic: '#33459a', internships: '#882a64', realtorch: '#87400f', prep: '#1a6034',
  },
}

export const themeOf = (id: string): ThemeId => THEME_IDS.find((t) => t === id) ?? 'amber'

/** The text on a filled red block. */
export const onHot = (t: Theme) => (contrast('#0a0302', t.hot) >= 4.5 ? '#0a0302' : '#fff6ec')

export function themeVars(t: Theme): Record<string, string> {
  const { label: _, ...colors } = t
  return Object.fromEntries(Object.entries({ ...colors, onHot: onHot(t) }).map(([k, v]) => [`--${k}`, v]))
}

const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2)

/** WCAG contrast ratio of two #rrggbb colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
