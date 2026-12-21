// Build 0.10 (DEC1, DEC5, DEC7): every style but Terminal is a gallery design mounted on the real data.
// One useLive() serves all of them, so switching style keeps the page, the selection and the loaded data;
// each design loads only when it is first shown.

import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react'
import type { Screen } from '../gallery/demo'
import type { VariantProps } from '../gallery/types'
import { getSettings, putSetting } from '../api'
import { CustomStoreContext, useSettingsStore, type CustomValue } from '../gallery/customize'
import { useLive } from '../live/useLive'
import { STYLES, type StyleId } from './styles'

type DesignId = Exclude<StyleId, 'terminal'>

const DESIGNS: Record<DesignId, LazyExoticComponent<ComponentType<VariantProps>>> = {
  code_editor: lazy(() => import('../gallery/variants/code-editor/index')),
  topographic: lazy(() => import('../gallery/variants/topographic/index')),
  abstract: lazy(() => import('../gallery/variants/abstract-dark/index')),
  contour: lazy(() => import('../gallery/variants/contour/index')),
}

const EMPTY: Record<string, unknown> = {}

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
  // DEC4: a design's Customize options are settings rows; read once, before the design shows.
  const [rows, setRows] = useState<Record<string, unknown> | null>(null)
  useEffect(() => {
    let live = true
    getSettings().then(
      (r) => live && setRows({ ...r }),
      () => live && setRows({}),
    )
    return () => {
      live = false
    }
  }, [])
  const write = useCallback((key: string, value: CustomValue) => void putSetting(key, value).catch(() => {}), [])
  const store = useSettingsStore(style, rows ?? EMPTY, write)
  const Design = DESIGNS[style]
  const label = STYLES.find((s) => s.id === style)?.label ?? style
  return (
    <div className="style-host">
      <Suspense fallback={null}>
        {rows && (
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
        )}
      </Suspense>
    </div>
  )
}
