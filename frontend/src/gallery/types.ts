// Design gallery: what a variant is. Each lives in src/gallery/variants/<id>/ with index.tsx (the default
// export, the whole app in that direction) and meta.ts (its name and the line the gallery shows).

import type { Screen } from './demo'

export type VariantProps = {
  /** The screen it opens on; every preview starts on the same one. */
  initialScreen: Screen
  /** True inside a gallery tile: same app, drawn at the tile's fixed preview size. */
  embed: boolean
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
