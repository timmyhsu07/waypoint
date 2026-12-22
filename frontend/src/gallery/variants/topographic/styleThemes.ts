// Build 0.10 (CP-2): the themes the style settings offer this design, and what the Theme row shows.

import { STYLES } from '../../../styles/styles'

export type ThemeChoice = { id: string; label: string }

/** What the Theme row shows: the current theme's label and whether there is another to switch to. */
export function themeRow(themes: readonly ThemeChoice[], theme: string): { label: string; single: boolean } {
  return { label: (themes.find((t) => t.id === theme) ?? themes[0])?.label ?? theme, single: themes.length < 2 }
}

export const ONE_THEME = 'Topographic has one theme'

/** The live app's themes for this design, from the one list the style settings use. */
export const THEME_CHOICES: readonly ThemeChoice[] = STYLES.find((s) => s.id === 'topographic')?.themes ?? []
