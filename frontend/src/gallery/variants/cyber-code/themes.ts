// Cyber code: its seven themes. Orbital has Cyber mono's Orbital colors, role by role; Glow is the old HUD's pale blue; Mono is one
// ink; Steel is blue, white and gray; Sumi is ink on warm paper; Wangan is a night expressway, blue with red for what
// is selected; Ghostwire is sea-green gray on black glass. Every text role must reach 4.5:1 on the background and on a
// panel (code.test.ts checks it).

export const THEME_IDS = ['orbital', 'glow', 'mono', 'steel', 'sumi', 'wangan', 'ghostwire'] as const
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
  /** Only where a theme sets them apart: a panel's title and the clock (else hi), what is next (else now), the
   * light around the sun, the water under it and its lower half on open water (else sunLow, or com for open water). */
  title?: string
  next?: string
  corona?: string
  water?: string
  dusk?: string
}

export const THEMES: Record<ThemeId, Theme> = {
  // Every value is one of Cyber mono's Orbital (cyber-mono/themes.ts; themes.test there and code.test here keep them
  // together): green is what is lit, selected or next, amber is the text and the present, and each workspace has its hue.
  orbital: {
    label: 'Orbital', bg: '#05040a', panel: '#0a0713', hover: '#17112a', haze: '#17112a', line: '#6b5418', focal: '#47ffa9', sel: '#47ffa9', selFg: '#05040a', extrude: '#3d2e0e',
    fg: '#f0b32a', hi: '#47ffa9', title: '#f0b32a', com: '#a3852f', gut: '#9c7f30', key: '#39d6c8', str: '#47ffa9', num: '#f0b32a', hot: '#ff4747', hotBg: 'transparent', osd: '#47ffa9', now: '#f0b32a', next: '#47ffa9',
    research: '#39d6c8', academic: '#7d93ff', internships: '#ff5fd2', realtorch: '#ff6a1f', prep: '#47ffa9',
    sunOn: '#f0b32a', sunTop: '#c89420', sunLow: '#6b5418', corona: '#7d93ff', water: '#39d6c8', dusk: '#ff5fd2',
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
  // The last three are measured from their approved pictures.
  sumi: {
    label: 'Sumi', bg: '#f2ece0', panel: '#faf5ec', hover: '#e8e2d4', haze: '#e8e2d2', line: '#6b655a', focal: '#121212', sel: '#121212', selFg: '#f2ece0', extrude: '#a29d92',
    fg: '#1c1b19', hi: '#121212', com: '#5a554c', gut: '#666055', key: '#bc102c', str: '#1c1b19', num: '#1c1b19', hot: '#bc102c', hotBg: 'transparent', osd: '#111111', now: '#bc102c',
    research: '#121212', academic: '#4f4a3e', internships: '#bc102c', realtorch: '#625c4f', prep: '#45413a',
    sunOn: '#bc102c', sunTop: '#45423c', sunLow: '#8f8b82',
  },
  wangan: {
    label: 'Wangan', bg: '#0a0b0e', panel: '#101216', hover: '#1a2230', haze: '#152538', line: '#2b5078', focal: '#f2353e', sel: '#f2353e', selFg: '#0a0b0e', extrude: '#2b5078',
    fg: '#8fc4e8', hi: '#dcecf7', com: '#6d90ab', gut: '#6d90ab', key: '#8fc4e8', str: '#dcecf7', num: '#8fc4e8', hot: '#f5eaa8', hotBg: 'transparent', osd: '#4fb4ff', now: '#ff5a5f',
    research: '#4fb4ff', academic: '#99a6ea', internships: '#ff737a', realtorch: '#e6dfa8', prep: '#94d0d2',
    sunOn: '#f5eaa8', sunTop: '#3788ce', sunLow: '#1d4d78',
  },
  ghostwire: {
    label: 'Ghostwire', bg: '#020706', panel: '#060d0c', hover: '#0d1f1c', haze: '#0a211e', line: '#23504b', focal: '#17c4ad', sel: '#17c4ad', selFg: '#020706', extrude: '#23504b',
    fg: '#8fb5ae', hi: '#cfe0dc', com: '#6f948e', gut: '#6f948e', key: '#8abfca', str: '#96c6b6', num: '#8fb5ae', hot: '#ff4a82', hotBg: 'transparent', osd: '#17e5c8', now: '#e6f4f0',
    research: '#2cc4ae', academic: '#83aaca', internships: '#a79dbe', realtorch: '#b9b095', prep: '#8fc2a3',
    sunOn: '#19c6ad', sunTop: '#15756a', sunLow: '#0e4a43',
  },
}

export const themeOf = (id: string): ThemeId => THEME_IDS.find((t) => t === id) ?? 'orbital'

export function themeVars(t: Theme): Record<string, string> {
  const all = { title: t.hi, next: t.now, corona: t.sunLow, dusk: t.sunLow, sea: t.water ?? t.com, ...t }
  return Object.fromEntries(Object.entries(all).filter(([k]) => k !== 'label').map(([k, v]) => [`--${k}`, v]))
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
