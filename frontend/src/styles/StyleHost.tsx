// Build 0.10 (DEC1, DEC5, DEC7): every style but Terminal is a gallery design mounted on the real data.
// One useLive() serves all of them, so switching style keeps the page, the selection and the loaded data;
// each design loads only when it is first shown.

import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react'
import type { Screen } from '../gallery/demo'
import type { VariantProps } from '../gallery/types'
import { useLive } from '../live/useLive'
import { STYLES, type StyleId } from './styles'

type DesignId = Exclude<StyleId, 'terminal'>

const DESIGNS: Record<DesignId, LazyExoticComponent<ComponentType<VariantProps>>> = {
  code_editor: lazy(() => import('../gallery/variants/code-editor/index')),
  topographic: lazy(() => import('../gallery/variants/topographic/index')),
  abstract: lazy(() => import('../gallery/variants/abstract-dark/index')),
  contour: lazy(() => import('../gallery/variants/contour/index')),
}

export function StyleHost(props: {
  style: DesignId
  theme: string
  page: Screen
  onTheme: (theme: string) => void
  onStyle: () => void
  onPage: (page: Screen) => void
}) {
  const { style, theme, page, onTheme, onStyle, onPage } = props
  const live = useLive(page)
  const screen = live.state.screen
  useEffect(() => onPage(screen), [screen, onPage])
  const Design = DESIGNS[style]
  const label = STYLES.find((s) => s.id === style)?.label ?? style
  return (
    <div className="style-host">
      <Suspense fallback={null}>
        <Design
          key={style}
          initialScreen={screen}
          embed={false}
          useData={() => live}
          theme={theme}
          onTheme={onTheme}
          style={{ label, next: onStyle }}
        />
      </Suspense>
    </div>
  )
}
