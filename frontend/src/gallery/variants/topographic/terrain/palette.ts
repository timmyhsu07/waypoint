// Topographic: the curated palettes. Each one colors the land by the same rules (elevation for the ramp,
// slope for bare rock, pale only on the highest gentle ground, distinct blues for water by depth) and sets
// the light, sky, haze and the UI chrome that sits over it.

import { WATER, Z_PEAK, smoothstep } from './world'

export type RGB = [number, number, number]

export type Palette = {
  id: PaletteId
  name: string
  note: string
  /** Land albedo by normalized elevation (0 at the water line, 1 at the peaks). */
  stops: [number, RGB][]
  rockLow: RGB
  rockHigh: RGB
  peak: RGB
  waterShallow: RGB
  waterDeep: RGB
  shore: RGB
  skyTop: RGB
  skyHorizon: RGB
  haze: RGB
  /** How strongly distance fades toward the haze, 0 to 1. */
  hazeStrength: number
  ambient: RGB
  sun: RGB
  sunElevation: number
  contour: RGB
  contourAlpha: number
  building: RGB
  buildingFill: RGB
  window: RGB
  windowOff: RGB
  /** Glow around lit windows, in px (0 for none). */
  glow: number
  ui: Record<string, string>
}

export type PaletteId = 'alpine' | 'dusk' | 'overcast' | 'night'

const hex = (s: string): RGB => {
  const n = parseInt(s.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export const PALETTES: Record<PaletteId, Palette> = {
  alpine: {
    id: 'alpine',
    name: 'Alpine',
    note: 'Clear daylight: blue-green lowland, sage and olive foothills, stone and slate slopes.',
    stops: [
      [0.0, hex('#4f8279')],
      [0.08, hex('#6a9283')],
      [0.2, hex('#8fa47f')],
      [0.34, hex('#a2a171')],
      [0.5, hex('#ab9878')],
      [0.66, hex('#928b85')],
      [0.82, hex('#7b838c')],
      [1.0, hex('#8d949b')],
    ],
    rockLow: hex('#9a8a7a'),
    rockHigh: hex('#717a83'),
    peak: hex('#eceee9'),
    waterShallow: hex('#4f91b8'),
    waterDeep: hex('#1f4e78'),
    shore: hex('#d8d2b4'),
    skyTop: hex('#a9c3d3'),
    skyHorizon: hex('#e3e9e7'),
    haze: hex('#dbe3e2'),
    hazeStrength: 0.9,
    ambient: [0.36, 0.39, 0.45],
    sun: [0.95, 0.9, 0.8],
    sunElevation: 0.5,
    contour: hex('#5b4630'),
    contourAlpha: 0.3,
    building: hex('#ece4d6'),
    buildingFill: hex('#c9c0b2'),
    window: hex('#f6c35a'),
    windowOff: hex('#3b4248'),
    glow: 0,
    ui: {
      '--panel': 'rgba(249, 249, 245, 0.9)',
      '--panel-solid': '#f9f9f5',
      '--ink': '#16201c',
      '--ink-2': '#3f4944',
      '--ink-3': '#59625d',
      '--line': 'rgba(22, 32, 28, 0.12)',
      '--fill': 'rgba(22, 32, 28, 0.06)',
      '--accent': '#1d5d55',
      '--on-accent': '#ffffff',
      '--urgent': '#b0341b',
      '--lit': '#d99a22',
      '--halo': 'rgba(236, 241, 239, 0.85)',
      '--veil': 'rgba(230, 236, 234, 0.62)',
      '--scrim': 'rgba(20, 28, 26, 0.28)',
      '--chart-lo': '#6a9283',
      '--chart-mid': '#a2a171',
      '--chart-hi': '#928b85',
    },
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk',
    note: 'Low warm sun from the side, a peach sky, rosy stone and violet shadows.',
    stops: [
      [0.0, hex('#3e6a6b')],
      [0.08, hex('#557668')],
      [0.2, hex('#7f8a62')],
      [0.34, hex('#968a5e')],
      [0.5, hex('#a9806a')],
      [0.66, hex('#8c6f6c')],
      [0.82, hex('#6f6273')],
      [1.0, hex('#7d7080')],
    ],
    rockLow: hex('#a17a68'),
    rockHigh: hex('#6a5e70'),
    peak: hex('#f6dccb'),
    waterShallow: hex('#3f78a0'),
    waterDeep: hex('#1d3559'),
    shore: hex('#e7c4a4'),
    skyTop: hex('#8d86a8'),
    skyHorizon: hex('#f1c3a4'),
    haze: hex('#e9bfa6'),
    hazeStrength: 0.62,
    ambient: [0.3, 0.29, 0.44],
    sun: [1.0, 0.76, 0.56],
    sunElevation: 0.36,
    contour: hex('#3a2626'),
    contourAlpha: 0.3,
    building: hex('#f0d9c4'),
    buildingFill: hex('#bfa496'),
    window: hex('#ffc66b'),
    windowOff: hex('#2e2832'),
    glow: 5,
    ui: {
      '--panel': 'rgba(253, 246, 240, 0.9)',
      '--panel-solid': '#fdf6f0',
      '--ink': '#2a1c24',
      '--ink-2': '#56434b',
      '--ink-3': '#6e5a61',
      '--line': 'rgba(42, 28, 36, 0.13)',
      '--fill': 'rgba(42, 28, 36, 0.06)',
      '--accent': '#9c4426',
      '--on-accent': '#ffffff',
      '--urgent': '#a8321f',
      '--lit': '#e39a2d',
      '--halo': 'rgba(248, 222, 204, 0.85)',
      '--veil': 'rgba(246, 226, 214, 0.8)',
      '--scrim': 'rgba(40, 24, 34, 0.3)',
      '--chart-lo': '#557668',
      '--chart-mid': '#968a5e',
      '--chart-hi': '#a9806a',
    },
  },
  overcast: {
    id: 'overcast',
    name: 'Overcast',
    note: 'Soft, even light under cloud: muted greens, cool slate, a heavier haze.',
    stops: [
      [0.0, hex('#628580')],
      [0.08, hex('#75907f')],
      [0.2, hex('#8f9a84')],
      [0.34, hex('#9a9b84')],
      [0.5, hex('#9d958b')],
      [0.66, hex('#8b8a8a')],
      [0.82, hex('#7d838a')],
      [1.0, hex('#8e9398')],
    ],
    rockLow: hex('#958d84'),
    rockHigh: hex('#767d85'),
    peak: hex('#eef0f1'),
    waterShallow: hex('#5e8aa8'),
    waterDeep: hex('#2f4d68'),
    shore: hex('#cfd0c4'),
    skyTop: hex('#b7bec4'),
    skyHorizon: hex('#d9dddd'),
    haze: hex('#d2d7d8'),
    hazeStrength: 1,
    ambient: [0.62, 0.64, 0.67],
    sun: [0.42, 0.42, 0.42],
    sunElevation: 0.85,
    contour: hex('#3f4549'),
    contourAlpha: 0.26,
    building: hex('#e7e6e1'),
    buildingFill: hex('#bdbcb6'),
    window: hex('#efc15e'),
    windowOff: hex('#40464b'),
    glow: 0,
    ui: {
      '--panel': 'rgba(246, 247, 247, 0.92)',
      '--panel-solid': '#f6f7f7',
      '--ink': '#1a1f23',
      '--ink-2': '#40474d',
      '--ink-3': '#5a6268',
      '--line': 'rgba(26, 31, 35, 0.12)',
      '--fill': 'rgba(26, 31, 35, 0.06)',
      '--accent': '#2f4a63',
      '--on-accent': '#ffffff',
      '--urgent': '#ad3424',
      '--lit': '#c99520',
      '--halo': 'rgba(226, 230, 231, 0.85)',
      '--veil': 'rgba(222, 226, 228, 0.62)',
      '--scrim': 'rgba(20, 24, 28, 0.28)',
      '--chart-lo': '#75907f',
      '--chart-mid': '#9a9b84',
      '--chart-hi': '#8b8a8a',
    },
  },
  night: {
    id: 'night',
    name: 'Night',
    note: 'Moonlit and dark, so the lit windows of live apps stand out.',
    stops: [
      [0.0, hex('#1f3a3a')],
      [0.08, hex('#26403a')],
      [0.2, hex('#334636')],
      [0.34, hex('#3d4434')],
      [0.5, hex('#4a443b')],
      [0.66, hex('#434349')],
      [0.82, hex('#3c4350')],
      [1.0, hex('#4a5260')],
    ],
    rockLow: hex('#4d4640'),
    rockHigh: hex('#3a404b'),
    peak: hex('#c3ccd4'),
    waterShallow: hex('#1f4a70'),
    waterDeep: hex('#0b1c33'),
    shore: hex('#56606a'),
    skyTop: hex('#060a12'),
    skyHorizon: hex('#1c2833'),
    haze: hex('#1a2630'),
    hazeStrength: 0.85,
    ambient: [0.36, 0.42, 0.52],
    sun: [0.62, 0.72, 0.9],
    sunElevation: 0.55,
    contour: hex('#e0a256'),
    contourAlpha: 0.26,
    building: hex('#8b8f98'),
    buildingFill: hex('#5d626b'),
    window: hex('#ffbf5e'),
    windowOff: hex('#1b2027'),
    glow: 7,
    ui: {
      '--panel': 'rgba(13, 18, 25, 0.88)',
      '--panel-solid': '#0d1219',
      '--ink': '#eef1f3',
      '--ink-2': '#bcc4ca',
      '--ink-3': '#939ca3',
      '--line': 'rgba(238, 241, 243, 0.13)',
      '--fill': 'rgba(238, 241, 243, 0.07)',
      '--accent': '#f2b25c',
      '--on-accent': '#1b1408',
      '--urgent': '#ff8796',
      '--lit': '#ffbf5e',
      '--halo': 'rgba(8, 12, 18, 0.85)',
      '--veil': 'rgba(6, 10, 15, 0.55)',
      '--scrim': 'rgba(2, 4, 8, 0.5)',
      '--chart-lo': '#3f6a62',
      '--chart-mid': '#7b7a5c',
      '--chart-hi': '#8a8f9c',
    },
  },
}

export const PALETTE_IDS: PaletteId[] = ['alpine', 'dusk', 'overcast', 'night']

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export function luminance(c: RGB): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
}

/** Normalized elevation: 0 at the water line, 1 at the peaks. */
export function elevation(z: number): number {
  return Math.max(0, Math.min(1, (z - WATER) / (Z_PEAK - WATER)))
}

function ramp(stops: [number, RGB][], e: number): RGB {
  if (e <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) {
    if (e <= stops[i][0]) {
      const [e0, c0] = stops[i - 1]
      const [e1, c1] = stops[i]
      return mix(c0, c1, (e - e0) / (e1 - e0))
    }
  }
  return stops[stops.length - 1][1]
}

/** Water albedo for a depth below the water line, in world units: darker with depth. */
export function waterColor(p: Palette, depth: number): RGB {
  return mix(p.waterShallow, p.waterDeep, smoothstep(0.05, 1.6, depth))
}

/**
 * Albedo before lighting. Below the water line: water by depth. Above it: the elevation ramp, bare rock on
 * steep faces (slope = rise over run), and the pale tone only near the top on gentler ground.
 */
export function landColor(p: Palette, z: number, slope: number): RGB {
  if (z < WATER) return waterColor(p, WATER - z)
  const e = elevation(z)
  let c = ramp(p.stops, e)
  const rock = smoothstep(0.55, 1.35, slope) * smoothstep(0.02, 0.14, e)
  if (rock > 0) c = mix(c, mix(p.rockLow, p.rockHigh, smoothstep(0.2, 0.8, e)), rock)
  const pale = smoothstep(0.8, 0.95, e) * (1 - smoothstep(0.7, 1.4, slope))
  if (pale > 0) c = mix(c, p.peak, pale * 0.9)
  return c
}

export type SunSide = 'morning' | 'evening'

/** Unit light direction (toward the sun). Morning light comes from the east (+x), evening from the west. */
export function sunVector(p: Palette, side: SunSide): [number, number, number] {
  const el = p.sunElevation
  const x = side === 'morning' ? 0.85 : -0.85
  const v: [number, number, number] = [x * (1 - el), -0.22 * (1 - el), el + 0.2]
  const n = Math.hypot(v[0], v[1], v[2])
  return [v[0] / n, v[1] / n, v[2] / n]
}

export function css(c: RGB, a = 1): string {
  const r = Math.round(Math.max(0, Math.min(1, c[0])) * 255)
  const g = Math.round(Math.max(0, Math.min(1, c[1])) * 255)
  const b = Math.round(Math.max(0, Math.min(1, c[2])) * 255)
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`
}
