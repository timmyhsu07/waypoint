// Design gallery: the directions being compared, in the gallery's order. Each variant owns its folder;
// this list only names them and loads each one when it is shown.

import { lazy, type ComponentType } from 'react'
import type { VariantMeta, VariantProps } from './types'
import topographic from './variants/topographic/meta'
import abstractLight from './variants/abstract-light/meta'
import abstractDark from './variants/abstract-dark/meta'
import codeEditor from './variants/code-editor/meta'
import blockGrid from './variants/block-grid/meta'

export type VariantEntry = { meta: VariantMeta; Component: ComponentType<VariantProps> }

export const VARIANTS: VariantEntry[] = [
  { meta: topographic, Component: lazy(() => import('./variants/topographic/index')) },
  { meta: abstractLight, Component: lazy(() => import('./variants/abstract-light/index')) },
  { meta: abstractDark, Component: lazy(() => import('./variants/abstract-dark/index')) },
  { meta: codeEditor, Component: lazy(() => import('./variants/code-editor/index')) },
  { meta: blockGrid, Component: lazy(() => import('./variants/block-grid/index')) },
]

export function variantById(id: string | null): VariantEntry | null {
  return VARIANTS.find((v) => v.meta.id === id) ?? null
}
