// Build 0.10 (DEC1, DEC5, DEC7): each style except Mono is a gallery design mounted on the real data.
// One useLive() serves all of them, so switching style keeps the page, the selection and the loaded data;
// each design loads only when it is first shown.

import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react'
import type { Screen } from '../gallery/demo'
import type { VariantProps } from '../gallery/types'
import { putSetting } from '../api'
import { CustomStoreContext, useSettingsStore, type CustomValue } from '../gallery/customize'
import { useDesignSelections } from './selections'
import { StyleBoundary } from './StyleBoundary'
import { loaders } from './loaders'
import { useLive } from '../live/useLive'
import { STYLES, type StyleId } from './styles'

type DesignId = Exclude<StyleId, 'terminal'>
const DESIGNS: Record<DesignId, LazyExoticComponent<ComponentType<VariantProps>>> = {
  code_editor: lazy(loaders.code_editor),
  wireframe: lazy(loaders.wireframe),
  cyber: lazy(loaders.cyber),
  cyber_code: lazy(loaders.cyber_code),
  contour: lazy(loaders.contour),
}

const EMPTY: Record<string, unknown> = {}

export function StyleHost(props: {
  customRows?: Record<string, unknown>
  style: DesignId
  theme: string
  page: Screen
  onTheme: (theme: string) => void
  onStyle: (id: StyleId, theme?: string) => void
  onPage: (page: Screen) => void
}) {
  const { style, theme, page, onTheme, onStyle, onPage } = props
  const live = useLive(page)
  useDesignSelections(live)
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
  const [designs, setDesigns] = useState(DESIGNS)
  const Design = designs[style]
  const retry = () => setDesigns(prev => ({ ...prev, [style]: lazy(loaders[style]) }))
  const label = STYLES.find((s) => s.id === style)?.label ?? style
  return (
    <div className="style-host">
      <StyleBoundary key={style} style={{ label, id: style, pick: onStyle }} theme={theme} retry={retry}>
        <Suspense fallback={<div role="status">Loading {label}…</div>}>
          <CustomStoreContext.Provider value={store}>
            <Design
              key={style}
              initialScreen={screen}
              embed={false}
              useData={() => live}
              theme={theme}
              onTheme={onTheme}
              style={{ label, id: style, pick: onStyle }}
            />
          </CustomStoreContext.Provider>
        </Suspense>
      </StyleBoundary>
    </div>
  )
}
