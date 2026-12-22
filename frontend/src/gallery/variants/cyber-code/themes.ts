// Cyber code: its three themes. Orbital's colors are the code editor's; Glow is the old HUD's pale blue; Mono is
// one ink. Every text role must reach 4.5:1 on the background and on a panel (code.test.ts checks it).

export const THEME_IDS = ['orbital', 'glow', 'mono'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export const DEFAULTS = { theme: 'orbital', scanlines: true, bloom: 'full' }
export type Settings = typeof DEFAULTS

/** Text roles: fg body, hi headings, com comments, gut line numbers, key names, str strings, num numbers, hot urgent, osd the VHS line, now the sun and what is next. */
export const TEXT_ROLES = ['fg', 'hi', 'com', 'gut', 'key', 'str', 'num', 'hot', 'osd', 'now', 'research', 'academic', 'internships', 'realtorch', 'prep'] as const
type Role = (typeof TEXT_ROLES)[number]

export type Theme = Record<Role, string> & {
  label: string
  bg: string
  panel: string
  line: string
  focal: string
  hover: string
  extrude: string
  sunTop: string
  sunLow: string
}

export const THEMES: Record<ThemeId, Theme> = {
  orbital: {
    label: 'Orbital', bg: '#05040a', panel: '#0a0713', line: '#6b5418', focal: '#f0b32a', hover: '#17112a', extrude: '#6a1258',
    fg: '#f0b32a', hi: '#ffd577', com: '#a3852f', gut: '#9a7d3c', key: '#39d6c8', str: '#47ffa9', num: '#ff8fe0', hot: '#ff5a5a', osd: '#47ffa9', now: '#ff5fd2',
    research: '#39d6c8', academic: '#8c9fff', internships: '#ff5fd2', realtorch: '#ff7a33', prep: '#47ffa9',
    sunTop: '#ffc04a', sunLow: '#ff3fae',
  },
  glow: {
    label: 'Glow', bg: '#0c0607', panel: '#111726', line: '#3b578c', focal: '#8fb4e6', hover: '#1b2740', extrude: '#1d3a78',
    fg: '#daf2fa', hi: '#f2fbff', com: '#86a6d6', gut: '#7d97c0', key: '#8fc4f0', str: '#d3c6ff', num: '#ff8fba', hot: '#ff6b6b', osd: '#45ff7a', now: '#ff5c9a',
    research: '#7fdcff', academic: '#9fb4ff', internships: '#ff8fba', realtorch: '#d0b0ff', prep: '#8ff0d0',
    sunTop: '#ff5c9a', sunLow: '#d8106a',
  },
  mono: {
    label: 'Mono', bg: '#0b0b0c', panel: '#121214', line: '#55555b', focal: '#e4e4e0', hover: '#1f1f23', extrude: '#45454a',
    fg: '#e4e4e0', hi: '#ffffff', com: '#9b9b95', gut: '#8b8b86', key: '#b9b9b4', str: '#f4f4f1', num: '#dadad6', hot: '#ff6b6b', osd: '#ffffff', now: '#ffffff',
    research: '#f4f4f1', academic: '#cfcfca', internships: '#b9b9b4', realtorch: '#dadad6', prep: '#c4c4bf',
    sunTop: '#ffffff', sunLow: '#a4a49e',
  },
}

export const themeOf = (id: string): ThemeId => THEME_IDS.find((t) => t === id) ?? 'orbital'

export function themeVars(t: Theme): Record<string, string> {
  return Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'label').map(([k, v]) => [`--${k}`, v]))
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
