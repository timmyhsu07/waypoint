// Design gallery: the directions being compared, in the gallery's order. Each variant owns its folder;
// this list only names them and loads each one when it is shown. Retired directions (Block grid, Abstract
// black on white, 2026-12-20) are kept in proposed-designs/retired/.

import { lazy, type ComponentType } from 'react'
import { themeIds, type StyleId } from '../styles/styles'
import type { VariantMeta, VariantProps } from './types'
import codeEditor from './variants/code-editor/meta'
import contour from './variants/contour/meta'
import cyberCode from './variants/cyber-code/meta'
import cyberMono from './variants/cyber-mono/meta'
import phosphorTerminal from './variants/phosphor-terminal/meta'

export type VariantEntry = {
  meta: VariantMeta
  Component: ComponentType<VariantProps>
  /** The style id in styles/styles.ts: its theme list is the gallery's Theme button. */
  style: StyleId
}

export const VARIANTS: VariantEntry[] = [
  { meta: codeEditor, style: 'code_editor', Component: lazy(() => import('./variants/code-editor/index')) },
  // Build 0.11: the three round 5 picks, in the live app as Terminal, Cyber and Cyber code.
  { meta: phosphorTerminal, style: 'wireframe', Component: lazy(() => import('./variants/phosphor-terminal/index')) },
  { meta: cyberMono, style: 'cyber', Component: lazy(() => import('./variants/cyber-mono/index')) },
  { meta: cyberCode, style: 'cyber_code', Component: lazy(() => import('./variants/cyber-code/index')) },
  // Build 0.10 (DEC8): one Contour with two themes (abstract, orbital HUD).
  { meta: contour, style: 'contour', Component: lazy(() => import('./variants/contour/index')) },
]

const THEME_KEY = (id: string) => `waypoint.gallery.theme.${id}`

/** The theme the gallery last chose for a design (its own localStorage), else the design's first. */
export function savedTheme(entry: VariantEntry): string {
  const ids = themeIds(entry.style)
  try {
    const v = window.localStorage.getItem(THEME_KEY(entry.meta.id))
    if (v && ids.includes(v)) return v
  } catch {
    // Storage off: the first theme.
  }
  return ids[0]
}

export function saveTheme(entry: VariantEntry, theme: string) {
  try {
    window.localStorage.setItem(THEME_KEY(entry.meta.id), theme)
  } catch {
    // Lasts until reload.
  }
}

export function variantById(id: string | null): VariantEntry | null {
  return VARIANTS.find((v) => v.meta.id === id) ?? null
}
