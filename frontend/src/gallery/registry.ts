// Design gallery: the directions being compared, in the gallery's order. Each variant owns its folder;
// this list only names them and loads each one when it is shown. Retired directions (Block grid, Abstract
// black on white, 2026-12-20; Cybersigil, Purple brutalism, Sigil brutalism, 2026-12-21) are kept in proposed-designs/retired/.

import { lazy, type ComponentType } from 'react'
import type { VariantMeta, VariantProps } from './types'
import codeEditor from './variants/code-editor/meta'
import topographic from './variants/topographic/meta'
import abstractDark from './variants/abstract-dark/meta'
import contour, { orbitalMeta as contourOrbital } from './variants/contour/meta'
import topoDrift from './variants/topo-drift/meta'
import topoExpedition from './variants/topo-expedition/meta'
import topoSurvey from './variants/topo-survey/meta'
import cyberHud from './variants/cyber-hud/meta'
import contourCyber from './variants/contour-cyber/meta'
import waveformCyber from './variants/waveform-cyber/meta'
import cyberMono from './variants/cyber-mono/meta'
import cyberWave from './variants/cyber-wave/meta'
import cyberCode from './variants/cyber-code/meta'
import phosphorTerminal from './variants/phosphor-terminal/meta'

export type VariantEntry = { meta: VariantMeta; Component: ComponentType<VariantProps> }

export const VARIANTS: VariantEntry[] = [
  { meta: codeEditor, Component: lazy(() => import('./variants/code-editor/index')) },
  { meta: topographic, Component: lazy(() => import('./variants/topographic/index')) },
  { meta: abstractDark, Component: lazy(() => import('./variants/abstract-dark/index')) },
  { meta: contour, Component: lazy(() => import('./variants/contour/index')) },
  { meta: contourOrbital, Component: lazy(() => import('./variants/contour/orbital')) },
  // Gallery round 3 drafts (2026-12-21)
  { meta: topoDrift, Component: lazy(() => import('./variants/topo-drift/index')) },
  { meta: topoExpedition, Component: lazy(() => import('./variants/topo-expedition/index')) },
  { meta: topoSurvey, Component: lazy(() => import('./variants/topo-survey/index')) },
  { meta: cyberHud, Component: lazy(() => import('./variants/cyber-hud/index')) },
  { meta: contourCyber, Component: lazy(() => import('./variants/contour-cyber/index')) },
  { meta: waveformCyber, Component: lazy(() => import('./variants/waveform-cyber/index')) },
  { meta: cyberMono, Component: lazy(() => import('./variants/cyber-mono/index')) },
  { meta: cyberWave, Component: lazy(() => import('./variants/cyber-wave/index')) },
  { meta: cyberCode, Component: lazy(() => import('./variants/cyber-code/index')) },
  { meta: phosphorTerminal, Component: lazy(() => import('./variants/phosphor-terminal/index')) },
]

export function variantById(id: string | null): VariantEntry | null {
  return VARIANTS.find((v) => v.meta.id === id) ?? null
}
