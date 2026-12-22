// Build 0.10 (DEC1, DEC5, DEC7): every style but Terminal is a gallery design mounted on the real data.
// One useLive() serves all of them, so switching style keeps the page, the selection and the loaded data;
// each design loads only when it is first shown.

import { lazy, Suspense, useCallback, useEffect, useRef, type ComponentType, type LazyExoticComponent } from 'react'
import type { Screen } from '../gallery/demo'
import type { VariantProps } from '../gallery/types'
import { putSetting } from '../api'
import { CustomStoreContext, useSettingsStore, type CustomValue } from '../gallery/customize'
import { useLive } from '../live/useLive'
import { STYLES, type StyleId } from './styles'

type DesignId = Exclude<StyleId, 'terminal'>

const loaders = {
  code_editor: () => import('../gallery/variants/code-editor/index'),
  topographic: () => import('../gallery/variants/topographic/index'),
  abstract: () => import('../gallery/variants/abstract-dark/index'),
  contour: () => import('../gallery/variants/contour/index'),
}
const DESIGNS: Record<DesignId, LazyExoticComponent<ComponentType<VariantProps>>> = {
  code_editor: lazy(loaders.code_editor),
  topographic: lazy(loaders.topographic),
  abstract: lazy(loaders.abstract),
  contour: lazy(loaders.contour),
}

/** Warm the next local bundle without mounting its canvas or fetching data. */
export function warmDesign(style: StyleId) {
  if (style !== 'terminal') void loaders[style]().catch(() => {})
}

const EMPTY: Record<string, unknown> = {}

export function StyleHost(props: {
  customRows?: Record<string, unknown>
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
  // The shell can change page after mount (settings restore or a deep link).
  // Only report navigation originating in the design back to the shell.
  const lastPage = useRef(page)
  const { go } = live
  useEffect(() => {
    const fromShell = lastPage.current !== page
    lastPage.current = page
    if (screen === page) return
    if (fromShell) go(page)
    else onPage(screen)
  }, [page, screen, go, onPage])
  // Reuse the settings response that selected the style.
  const rows = props.customRows ?? EMPTY
  const write = useCallback((key: string, value: CustomValue) => void putSetting(key, value).catch(() => {}), [])
  const store = useSettingsStore(style, rows, write)
  const Design = DESIGNS[style]
  const label = STYLES.find((s) => s.id === style)?.label ?? style
  return (
    <div className="style-host">
      <Suspense fallback={null}>
        <CustomStoreContext.Provider value={store}>
          <Design
            key={style}
            initialScreen={screen}
            embed={false}
            useData={() => live}
            theme={theme}
            onTheme={onTheme}
            style={{ label, next: onStyle }}
          />
        </CustomStoreContext.Provider>
      </Suspense>
    </div>
  )
}
