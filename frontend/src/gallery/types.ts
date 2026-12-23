// Design gallery: what a variant is. Each lives in src/gallery/variants/<id>/ with index.tsx (the default
// export, the whole app in that direction) and meta.ts (its name and the line the gallery shows).

import type { StyleId } from '../styles/styles'
import type { Screen } from './demo'
import type { Demo } from './useDemo'

export type VariantProps = {
  /** The screen it opens on; every preview starts on the same one. */
  initialScreen: Screen
  /** True inside a gallery tile: same app, drawn at the tile's fixed preview size. */
  embed: boolean
  /** Build 0.10 (DEC1): the data hook. The gallery leaves it out (useDemo); the live app passes useLive. */
  useData?: (screen: Screen) => Demo
  /** Build 0.10 (CP-2): the theme the style settings chose, and how to change it. Left out in the gallery. */
  theme?: string
  onTheme?: (theme: string) => void
  /** Pick a layout with its remembered theme, or choose a specific combination. */
  style?: { gallery?: boolean; label: string; id: StyleId; pick: (id: StyleId, theme?: string) => void }
}

export type VariantMeta = {
  id: string
  /** The name to give feedback by. */
  name: string
  /** One line: what distinguishes it. */
  tagline: string
  /** Two or three sentences for the gallery tile. */
  description: string
  /** What it grew from (an earlier draft) or "New". */
  lineage: string
}
