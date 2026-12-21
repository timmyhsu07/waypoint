// Topo drift: the two themes. Alpine (light) and Night (dark), refined from ref-topographic.md: text 3 is
// darker (light) and lighter (dark) than the sheet so it holds 4.5:1 on the ground; accentInk is the accent
// dark enough for text on Alpine.

export type ThemeId = 'alpine' | 'night'

export type Palette = {
  id: ThemeId
  name: string
  ground: string
  raised: string
  line: string
  index: string
  water: string
  accent: string
  accentInk: string
  text: string
  text2: string
  text3: string
  plate: string
}

export const PALETTES: Record<ThemeId, Palette> = {
  alpine: {
    id: 'alpine',
    name: 'Alpine',
    ground: '#e8efec',
    raised: '#f6f9f7',
    line: '#a9bfb8',
    index: '#7fa39a',
    water: '#3d7f99',
    accent: '#e0592a',
    accentInk: '#b0401a',
    text: '#0b2b2a',
    text2: '#3f5a56',
    text3: '#526964',
    plate: 'rgba(240, 245, 243, 0.94)',
  },
  night: {
    id: 'night',
    name: 'Night',
    ground: '#0e1514',
    raised: '#1a2725',
    line: '#314843',
    index: '#4f6f68',
    water: '#2f6f86',
    accent: '#ff7a3d',
    accentInk: '#ff8f5c',
    text: '#e6efec',
    text2: '#a7bab4',
    text3: '#7d928c',
    plate: 'rgba(16, 24, 23, 0.92)',
  },
}

export const THEME_IDS: ThemeId[] = ['alpine', 'night']

/** The palette as CSS variables on the variant's root. */
export function cssVars(p: Palette): Record<string, string> {
  return {
    '--td-ground': p.ground,
    '--td-raised': p.raised,
    '--td-line': p.line,
    '--td-index': p.index,
    '--td-water': p.water,
    '--td-accent': p.accent,
    '--td-accent-ink': p.accentInk,
    '--td-text': p.text,
    '--td-text2': p.text2,
    '--td-text3': p.text3,
    '--td-plate': p.plate,
  }
}

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Mix two hex colors, t from 0 (a) to 1 (b), as rgb(). */
export function mix(a: string, b: string, t: number): [number, number, number] {
  const A = hex(a)
  const B = hex(b)
  return [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t)) as [number, number, number]
}

function lum(c: string): number {
  const ch = hex(c).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
