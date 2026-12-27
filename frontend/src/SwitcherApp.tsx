import { useEffect, useState } from 'react'
import { connectGoogle, getSettings, putSetting, syncGoogle } from './api'
import { isComposing } from './keys'
import { appTarget } from './pages'
import Palette from './Palette'
import { post } from './shell'
import { connectPrefs, loadPrefs, setPopupZoom, usePrefs, zoomKey, zoomStep } from './prefs'
import { PopupMark, PopupSkin } from './styles/PopupSkin'
import { FRAME, styleFrom, STYLES, themeIds, themeKey } from './styles/styles'
import { applyTheme, DEFAULT_THEME, THEMES, themeFrom, type ThemeId } from './themes'
import { emit, onUi } from './ui'

/** On show, sync Google if the last sync is older than this (seconds), as the app frame did (O1). */
const SHOW_SYNC_AGE_S = 60

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/**
 * M11: the switcher popup (Hammerspoon's webview, `?shell=switcher`): the palette alone, filling the popup. A row
 * that leads to a page (a page command, a mail thread, Today, Log in Prep) opens Waypoint.app on that page, and
 * Open Waypoint (⌘O) opens the app as it is. Esc at the empty root hides the popup.
 * It is drawn as Code terminal draws a file, in the color that is on (styles/PopupSkin.tsx), read again at each show.
 * ⌘+, ⌘− and ⌘0 zoom it; that zoom is its own, not the app's.
 */
export default function SwitcherApp() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)
  const [look, setLook] = useState(() => styleFrom({ style: FRAME }))
  const design = look.style
  const { popup: zoom } = usePrefs()

  useEffect(() => {
    getSettings()
      .then((s) => {
        setTheme(themeFrom(s.colorway))
        setLook(styleFrom(s))
        loadPrefs(s)
      })
      .catch(() => {})
      .finally(() => post({ type: 'ready' }))
  }, [])

  useEffect(() => applyTheme(document.documentElement, theme), [theme])

  // What the palette's rows ask for that the popup can't show itself.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type === 'page') {
          post({ type: 'open_app', ...appTarget(ev) })
        } else if (ev.type === 'open-app') {
          post({ type: 'open_app' })
        } else if (ev.type === 'theme') {
          const label = THEMES.find((t) => t.id === ev.id)?.label ?? ev.id
          if (!themeIds(design).includes(ev.id)) {
            emit({ type: 'fail', message: `${STYLES.find((s) => s.id === design)?.label} has no ${label} colors` })
            return
          }
          if (design === FRAME) setTheme(ev.id)
          setLook((l) => ({ ...l, themes: { ...l.themes, [design]: ev.id } }))
          putSetting(themeKey(design), ev.id).catch(() => {})
          emit({ type: 'done', status: `Theme: ${label}` })
        } else if (ev.type === 'style') {
          setLook((l) => ({ ...l, style: ev.id }))
        } else if (ev.type === 'sync') {
          syncGoogle()
            .then(() => emit({ type: 'done', status: 'Syncing mail and calendar' }))
            .catch((e: unknown) => emit({ type: 'fail', message: errorText(e) }))
        } else if (ev.type === 'connect') {
          connectGoogle()
            .then(() => emit({ type: 'done', status: 'Sign in to Google in the browser' }))
            .catch((e: unknown) => emit({ type: 'fail', message: errorText(e) }))
        }
      }),
    [design],
  )

  // The shell calls waypointShown after each show: the palette starts at its root with fresh lists.
  useEffect(() => {
    window.waypointShown = () => {
      // O9: the second frame after a show is the first one painted with this show's state.
      const t0 = performance.now()
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          window.waypointPaintMs = performance.now() - t0
          window.waypointPaintedAt = Date.now()
        }),
      )
      emit({ type: 'palette' })
      syncGoogle(SHOW_SYNC_AGE_S).catch(() => false)
      // Waypoint.app may have picked another theme since the popup loaded.
      getSettings()
        .then((st) => {
          setTheme(themeFrom(st.colorway))
          setLook(styleFrom(st))
          loadPrefs(st)
        })
        .catch(() => {})
    }
    return () => {
      delete window.waypointShown
    }
  }, [])

  // ⌘O from anywhere in the popup opens Waypoint.app; ⌘+, ⌘− and ⌘0 zoom the popup.
  useEffect(() => {
    connectPrefs((key, value) => void putSetting(key, value).catch(() => {}))
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      const dir = zoomKey(e)
      if (dir !== null) {
        e.preventDefault()
        const next = zoomStep(zoom, dir)
        setPopupZoom(next)
        emit({ type: 'note', text: `Zoom ${next}%` })
        return
      }
      if (e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        post({ type: 'open_app' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoom])

  return (
    <PopupSkin style={design} theme={look.themes[design]} zoom={zoom}>
      <Palette open switcher mark={<PopupMark />} onClose={() => post({ type: 'hide' })} />
    </PopupSkin>
  )
}
