import type { VariantMeta } from '../../types'

const meta: VariantMeta = {
  id: 'contour',
  name: 'Contour',
  tagline: 'Topographic’s land drawn only as contour lines, inside Abstract’s instrument frame.',
  description:
    'The Map is a contour map: each workspace is a summit as tall as its live memory, ringed around a lake where Today sits; sleep a window and its summit sinks. The day, the week and pattern coverage are cross-sections; reading screens stay plain.',
  lineage: 'New: Topographic and Abstract, white on black',
}

export const orbitalMeta: VariantMeta = {
  id: 'contour-orbital',
  name: 'Contour, Orbital HUD',
  tagline: 'The same contour instrument in the app’s Orbital colors, with HUD brackets, glow and scanlines.',
  description:
    'Same screens and controls as Contour, retro-futuristic: amber frame on violet-black, bright amber readings, green for selection and start, red for urgent, and each summit in its workspace’s color. Glow and scanlines can be turned off.',
  lineage: 'New: Contour in the Orbital theme',
}

export default meta
