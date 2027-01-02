import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { connectGoogle, getSettings, putSetting, syncGoogle } from './api'
import { isComposing } from './keys'
import { appTarget } from './pages'
import Palette from './Palette'
import { useSpotify } from './panels/useSpotify'
import { colorOf, lookOf } from './popup/looks'
import { songKey } from './popup/Song'
import { inShell, post } from './shell'
import { connectPrefs, loadPrefs, setPopupZoom, usePrefs, zoomKey, zoomStep } from './prefs'
import { PopupMark, PopupSkin } from './styles/PopupSkin'
import { FRAME, styleFrom, STYLES, themeIds, themeKey } from './styles/styles'
import { applyTheme, DEFAULT_THEME, THEMES, themeFrom, type ThemeId } from './themes'
import { emit, onUi } from './ui'

/** On show, sync Google if the last sync is older than this (seconds), as the app frame did (O1). */
const SHOW_SYNC_AGE_S = 60

/** How long a show waits for the settings before it is drawn as it was. */
const LOOK_WAIT_MS = 120

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/**
 * M11: the switcher popup (Hammerspoon's webview, `?shell=switcher`): the palette alone, filling the popup. A row
 * that leads to a page (a page command, a mail thread, Today, Log in Prep) opens Waypoint.app on that page, and
 * Open Waypoint (⌘O) opens the app as it is. Esc at the empty root hides the popup.
 * Its look is the design's own and its color the app's, or what Settings says (popup/looks.ts), read again at each
 * show before anything is drawn, so the last color never flashes. ⌘[, ⌘P and ⌘] are the song's.
 * ⌘+, ⌘− and ⌘0 zoom it; that zoom is its own, not the app's.
 * 0.22: a window's row can be dragged to a box, ⌘1 to ⌘9 file the selected one, ⌘S sorts Unsorted, ⌘Z undoes the last move.
 */
export default function SwitcherApp() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME)
  const [look, setLook] = useState(() => styleFrom({ style: FRAME }))
  const design = look.style
  const { popup: zoom, popupLook: lookPick, popupColor } = usePrefs()
  const popupLook = lookOf(design, lookPick)
  const [colorStyle, color] = colorOf(popupColor, design, look.themes[design] ?? '')
  // What is playing is only asked for while the popup is up.
  const [up, setUp] = useState(() => !inShell())
  const { st, press } = useSpotify(up)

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

  useEffect(() => post({ type: 'look', look: popupLook }), [popupLook])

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
      setUp(true)
      // The settings answer in a few ms; if they don't, it shows as it was.
      const draw = () => document.documentElement.classList.remove('pop-wait')
      window.setTimeout(draw, LOOK_WAIT_MS)
      emit({ type: 'palette' })
      syncGoogle(SHOW_SYNC_AGE_S).catch(() => false)
      // Waypoint.app may have picked another theme since the popup loaded.
      getSettings()
        .then((s) =>
          flushSync(() => {
            setTheme(themeFrom(s.colorway))
            setLook(styleFrom(s))
            loadPrefs(s)
          }),
        )
        .catch(() => {})
        .finally(draw)
    }
    window.waypointHidden = () => {
      emit({ type: 'popup-hidden' })
      setUp(false)
      document.documentElement.classList.add('pop-wait')
    }
    return () => {
      delete window.waypointHidden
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
      const song = songKey(e)
      if (song) {
        e.preventDefault()
        press(song)
        return
      }
      if (e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        post({ type: 'open_app' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <PopupSkin style={colorStyle} theme={color} design={design} zoom={zoom} look={popupLook}>
      <Palette open switcher look={popupLook} zoom={zoom / 100} song={{ st, press }} mark={<PopupMark />} onClose={() => post({ type: 'hide' })} />
    </PopupSkin>
  )
}
