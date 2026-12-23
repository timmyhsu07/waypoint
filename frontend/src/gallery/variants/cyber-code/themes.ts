// Cyber code: its six themes. Orbital is the code editor's reference; Glow is the old HUD's pale blue; Mono and Amber
// are one ink; Steel is blue, white and gray; Night map is red-black with cyan and yellow. Every text role must reach 4.5:1 on the background and on a panel (code.test.ts checks it).

export const THEME_IDS = ['orbital', 'glow', 'mono', 'steel', 'amber', 'night'] as const
export type ThemeId = (typeof THEME_IDS)[number]

/** Text roles: fg body, hi headings, com comments, gut line numbers, key names and links, str strings (what is
 * open), num numbers, osd live and selected, now the present and what is next. The five workspace colors mark a
 * box's title and its wire, nothing else. */
export const TEXT_ROLES = ['fg', 'hi', 'com', 'gut', 'key', 'str', 'num', 'osd', 'now', 'research', 'academic', 'internships', 'realtorch', 'prep'] as const
type Role = (typeof TEXT_ROLES)[number]

export type Theme = Record<Role, string> & {
  label: string
  bg: string
  panel: string
  hover: string
  /** The light behind the header. */
  haze: string
  /** Frames, and the frame that has the focus. */
  line: string
  focal: string
  /** A selected row: its ground and its text. */
  sel: string
  selFg: string
  extrude: string
  /** Urgent text. Where red is the scheme's own color, or there is one ink, it is a filled block (hotBg). */
  hot: string
  hotBg: string
  /** The sun, one ramp: an event's rows, then the rest from top to bottom. */
  sunOn: string
  sunTop: string
  sunLow: string
}

export const THEMES: Record<ThemeId, Theme> = {
  // bg to selFg are the Orbital reference's own values (code-editor's themes.ts); the workspace hues are its hues, a
  // step dimmer, and realtorch takes the amber so the Map never shows more than five.
  orbital: {
    label: 'Orbital', bg: '#05040a', panel: '#0a0713', hover: '#17112a', haze: '#17112a', line: '#6b5418', focal: '#f0b32a', sel: '#f0b32a', selFg: '#05040a', extrude: '#4d3c12',
    fg: '#f0b32a', hi: '#f0b32a', com: '#9c7f30', gut: '#9a7d2e', key: '#39d6c8', str: '#47ffa9', num: '#f0b32a', hot: '#ff4747', hotBg: 'transparent', osd: '#47ffa9', now: '#47ffa9',
    research: '#2fb0a5', academic: '#7384e6', internships: '#cb56aa', realtorch: '#c89423', prep: '#3acb88',
    sunOn: '#f0b32a', sunTop: '#b58318', sunLow: '#6b4c10',
  },
  glow: {
    label: 'Glow', bg: '#0c0607', panel: '#111726', hover: '#1b2740', haze: '#1d3a78', line: '#3b578c', focal: '#8fb4e6', sel: '#8fb4e6', selFg: '#0c0607', extrude: '#1d3a78',
    fg: '#daf2fa', hi: '#f2fbff', com: '#86a6d6', gut: '#7d97c0', key: '#8fc4f0', str: '#daf2fa', num: '#daf2fa', hot: '#ff6b6b', hotBg: 'transparent', osd: '#45ff7a', now: '#45ff7a',
    research: '#7fb6e0', academic: '#93a2e0', internships: '#d67a9e', realtorch: '#b4c6d6', prep: '#4fce78',
    sunOn: '#ff5c9a', sunTop: '#c23a70', sunLow: '#6d1540',
  },
  mono: {
    label: 'Mono', bg: '#0b0b0c', panel: '#121214', hover: '#1f1f23', haze: '#1f1f23', line: '#55555b', focal: '#e4e4e0', sel: '#e4e4e0', selFg: '#0b0b0c', extrude: '#45454a',
    fg: '#e4e4e0', hi: '#ffffff', com: '#9b9b95', gut: '#8b8b86', key: '#b9b9b4', str: '#f4f4f1', num: '#dadad6', hot: '#ff6b6b', hotBg: 'transparent', osd: '#ffffff', now: '#ffffff',
    research: '#d8d8d4', academic: '#c4c4bf', internships: '#b0b0ab', realtorch: '#cfcfca', prep: '#bababa',
    sunOn: '#ffffff', sunTop: '#a4a49e', sunLow: '#55555b',
  },
  steel: {
    label: 'Steel', bg: '#0e1318', panel: '#151c24', hover: '#202b37', haze: '#22384f', line: '#41566b', focal: '#7ea9d4', sel: '#7ea9d4', selFg: '#0e1318', extrude: '#2b4a69',
    fg: '#c3ced9', hi: '#ffffff', com: '#8d9cab', gut: '#8797a7', key: '#79b0e8', str: '#eef3f8', num: '#c3ced9', hot: '#ff7b72', hotBg: 'transparent', osd: '#a9d6ff', now: '#ffffff',
    research: '#79a9da', academic: '#a9b6c3', internships: '#8fa9c4', realtorch: '#c3ced9', prep: '#94c3ee',
    sunOn: '#ffffff', sunTop: '#6f9cc9', sunLow: '#2f4c69',
  },
  amber: {
    label: 'Amber', bg: '#0b0700', panel: '#120c02', hover: '#231803', haze: '#2a1c04', line: '#6e4c0c', focal: '#ffb000', sel: '#ffb000', selFg: '#0b0700', extrude: '#553a08',
    fg: '#eba51a', hi: '#ffc94d', com: '#ad7f27', gut: '#aa7d26', key: '#cf942a', str: '#ffc94d', num: '#eba51a', hot: '#0b0700', hotBg: '#ffb000', osd: '#ffd98a', now: '#ffd98a',
    research: '#e0a02a', academic: '#cc9026', internships: '#ba8323', realtorch: '#d69826', prep: '#c48a24',
    sunOn: '#ffc94d', sunTop: '#b87f12', sunLow: '#5e410a',
  },
  night: {
    label: 'Night map', bg: '#0c0405', panel: '#150709', hover: '#280c10', haze: '#3b0d13', line: '#8a222c', focal: '#e23b46', sel: '#5ef0f5', selFg: '#0c0405', extrude: '#6b1720',
    fg: '#f0c4bd', hi: '#ffe6e1', com: '#c07a76', gut: '#b57370', key: '#ff8079', str: '#5ef0f5', num: '#f0c4bd', hot: '#0c0405', hotBg: '#ff5a50', osd: '#5ef0f5', now: '#f5e63d',
    research: '#ee6d68', academic: '#d99a94', internships: '#e2706a', realtorch: '#d08079', prep: '#e88a80',
    sunOn: '#ff5a50', sunTop: '#a82a33', sunLow: '#571018',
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
