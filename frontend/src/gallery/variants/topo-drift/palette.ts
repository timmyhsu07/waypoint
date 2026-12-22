// Topo drift: the four themes. Alpine (light, hypsometric tint), Night (relief like moonlight), Dusk (plum
// ground, the high faces still catching the sun) and Mono (black, white lines, brighter as they climb). Text
// holds 4.5:1 on the ground and on plates (field.test.ts). Orange and red mean urgent and nothing else.

export type ThemeId = 'alpine' | 'night' | 'dusk' | 'mono'

export type Palette = {
  id: ThemeId
  name: string
  dark: boolean
  ground: string
  raised: string
  /** Chrome hairlines and stronger edges. */
  line: string
  index: string
  /** Selection, focus, now, the lit contour. */
  accent: string
  /** Text on a solid accent. */
  onAccent: string
  urgent: string
  text: string
  text2: string
  text3: string
  /** The solid ground of a card on the land. */
  plate: string
  land: {
    /** Ground color by elevation, low to high. */
    ramp: string[]
    /** How strongly slopes catch light and fall into shade, 0 to 1. */
    light: number
    shade: number
    lightColor: string
    /** Contour lines, low ground to high. */
    line: [string, string]
    index: [string, string]
    label: string
    water: string
    waterLine: string
  }
}

export const PALETTES: Record<ThemeId, Palette> = {
  alpine: {
    id: 'alpine',
    name: 'Alpine',
    dark: false,
    ground: '#e8efec',
    raised: '#f6f9f7',
    line: '#bccdc7',
    index: '#7fa39a',
    accent: '#0f6e82',
    onAccent: '#ffffff',
    urgent: '#b0401a',
    text: '#0b2b2a',
    text2: '#3f5a56',
    text3: '#4f6661',
    plate: '#f1f6f4',
    land: {
      ramp: ['#dfeae4', '#e8efe4', '#f1f0e0', '#f5efe0', '#fbf8f1'],
      light: 0.5,
      shade: 0.13,
      lightColor: '#ffffff',
      line: ['#a3beb5', '#93a08a'],
      index: ['#64918a', '#5f7060'],
      label: '#3f5a56',
      water: '#cbe0e8',
      waterLine: '#5f9bb3',
    },
  },
  night: {
    id: 'night',
    name: 'Night',
    dark: true,
    ground: '#0e1514',
    raised: '#1a2725',
    line: '#2a3d39',
    index: '#4f6f68',
    accent: '#8fe3d0',
    onAccent: '#06201b',
    urgent: '#ff8f5c',
    text: '#e6efec',
    text2: '#a7bab4',
    text3: '#8a9f99',
    plate: '#111a18',
    land: {
      ramp: ['#0b1211', '#0f1a18', '#142522', '#1a312c', '#234039'],
      light: 0.16,
      shade: 0.45,
      lightColor: '#a9d8cc',
      line: ['#263b37', '#52776d'],
      index: ['#466962', '#8dbdb0'],
      label: '#a7c4bc',
      water: '#0a1b24',
      waterLine: '#2f6a80',
    },
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk',
    dark: true,
    ground: '#1c1624',
    raised: '#2c2236',
    line: '#40334c',
    index: '#78617f',
    accent: '#f2ce7e',
    onAccent: '#2a1c08',
    urgent: '#ff8d78',
    text: '#f6ece9',
    text2: '#cbb8c4',
    text3: '#a998aa',
    plate: '#201929',
    land: {
      ramp: ['#17121f', '#221a2c', '#352436', '#4f3040', '#6f4246'],
      light: 0.3,
      shade: 0.42,
      lightColor: '#ffb98a',
      line: ['#41344e', '#a06c6c'],
      index: ['#6d5876', '#e0a58d'],
      label: '#f0dcd6',
      water: '#1b2140',
      waterLine: '#5b6bb0',
    },
  },
  mono: {
    id: 'mono',
    name: 'Mono',
    dark: true,
    ground: '#000000',
    raised: '#1a1a1a',
    line: '#333333',
    index: '#707070',
    accent: '#ffffff',
    onAccent: '#000000',
    urgent: '#ff7d62',
    text: '#ffffff',
    text2: '#bdbdbd',
    text3: '#969696',
    plate: '#050505',
    land: {
      ramp: ['#000000', '#000000'],
      light: 0,
      shade: 0,
      lightColor: '#ffffff',
      line: ['#3c3c3c', '#a6a6a6'],
      index: ['#7c7c7c', '#ffffff'],
      label: '#d6d6d6',
      water: '#0d0d0d',
      waterLine: '#8a8a8a',
    },
  },
}

export const THEME_IDS: ThemeId[] = ['alpine', 'night', 'dusk', 'mono']

/** The palette as CSS variables on the variant's root. */
export function cssVars(p: Palette): Record<string, string> {
  return {
    '--td-ground': p.ground,
    '--td-raised': p.raised,
    '--td-line': p.line,
    '--td-index': p.index,
    '--td-accent': p.accent,
    '--td-on-accent': p.onAccent,
    '--td-urgent': p.urgent,
    '--td-text': p.text,
    '--td-text2': p.text2,
    '--td-text3': p.text3,
    '--td-plate': p.plate,
    '--td-land0': p.land.ramp[0],
    '--td-land1': p.land.ramp[p.land.ramp.length - 1],
    '--td-contour': p.land.line[0],
    '--td-contour-hi': p.land.line[1],
    '--td-contour-index': p.land.index[0],
    '--td-crest': p.land.index[1],
    '--td-water': p.land.water,
    '--td-shore': p.land.waterLine,
  }
}

export type RGB = [number, number, number]

export function hex(c: string): RGB {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Mix two hex colors, t from 0 (a) to 1 (b). */
export function mix(a: string, b: string, t: number): RGB {
  const A = hex(a)
  const B = hex(b)
  return [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t)) as RGB
}
export const rgb = (c: RGB) => `rgb(${c[0]} ${c[1]} ${c[2]})`

/** The ground's color at an elevation, 0 (low) to 1 (high). */
export function rampAt(p: Palette, t: number): RGB {
  const r = p.land.ramp
  const x = Math.max(0, Math.min(1, t)) * (r.length - 1)
  const i = Math.min(r.length - 2, Math.floor(x))
  return mix(r[i], r[i + 1], x - i)
}

function lum([r, g, b]: RGB): number {
  const ch = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

export function contrast(a: string | RGB, b: string | RGB): number {
  const [x, y] = [a, b].map((c) => lum(typeof c === 'string' ? hex(c) : c)).sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
