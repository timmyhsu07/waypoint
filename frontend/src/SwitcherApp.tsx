import { useEffect, useState } from 'react'
import { connectGoogle, getSettings, putSetting, syncGoogle } from './api'
import { isComposing } from './keys'
import { appTarget } from './pages'
import Palette from './Palette'
import { post } from './shell'
import { applyTheme, DEFAULT_THEME, isThemeId, THEMES, type ThemeId } from './themes'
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
 */
export default function SwitcherApp() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)

  useEffect(() => {
    getSettings()
      .then((s) => {
        if (isThemeId(s.colorway)) setTheme(s.colorway)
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
          setTheme(ev.id)
          putSetting('colorway', ev.id).catch(() => {})
          emit({ type: 'done', status: `Theme: ${THEMES.find((t) => t.id === ev.id)?.label ?? ev.id}` })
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
    [],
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
          if (isThemeId(st.colorway)) setTheme(st.colorway)
        })
        .catch(() => {})
    }
    return () => {
      delete window.waypointShown
    }
  }, [])

  // ⌘O from anywhere in the popup opens Waypoint.app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      if (e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        post({ type: 'open_app' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return <Palette open switcher onClose={() => post({ type: 'hide' })} />
}
