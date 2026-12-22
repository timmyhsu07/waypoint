import { useCallback, useEffect, useRef, useState } from 'react'
import { connectGoogle, getGoogleStatus, getSettings, putSetting, syncGoogle, type GoogleStatus } from './api'
import { isoDate } from './calendar/week'
import Frame from './Frame'
import TimerCell from './TimerCell'
import { inField, isComposing } from './keys'
import type { View } from './nav'
import { cmdK, DEFAULT_PAGE, isPageId, onAppShow, onShow, pageEsc, syncLine, targetEvent, type PageId } from './pages'
import Calendar from './pages/Calendar'
import Inbox from './pages/Inbox'
import { MapPage } from './pages/Map'
import Models from './pages/Models'
import Notes from './pages/Notes'
import Prep from './pages/Prep'
import Today from './pages/Today'
import Workspaces from './pages/Workspaces'
import Palette from './Palette'
import { post, shellMode } from './shell'
import { rootClass } from './control'
import { THEMES } from './themes'
import { emit, onUi } from './ui'
import { useLook } from './useLook'
import { STYLES, nextStyle, styleRootClass } from './styles/styles'
import { useStyle } from './styles/useStyle'
import { StyleHost, warmDesign } from './styles/StyleHost'
import { useTimer } from './useTimer'

const BUILD = '0.10'
const STATUS_MS = 4000
/** On show, sync Google if the last sync is older than this (seconds). */
const SHOW_SYNC_AGE_S = 60
const SYNC_POLL_MS = 1500
/** M11: Waypoint.app (`?shell=app`) or a browser tab; the popup renders SwitcherApp instead. */
const IN_APP = shellMode() === 'app'

/**
 * K7: the app frame. The page (Today, Inbox, Calendar) fills it; the palette (the M2-M4 switcher) opens over
 * the page with ⌘K. In Waypoint.app (M11) each activation reloads the pages, a deep link from the popup opens
 * its page, and the first show of a day lands on Today (A1); Esc on a page only leaves a field. In a browser tab
 * (dev, the demo) the palette starts open, as the old hotkey frame did.
 */
export default function App() {
  const { look, change: changeLook, reset: resetLook, reload: reloadLook } = useLook()
  const { style, customRows, theme: styleTheme, setTheme: setStyleTheme, setStyle, cycleStyle, reload: reloadStyle } = useStyle(look, changeLook)
  useEffect(() => {
    const id = window.setTimeout(() => warmDesign(nextStyle(style)), 120)
    return () => window.clearTimeout(id)
  }, [style])
  const [page, setPage] = useState<PageId>(DEFAULT_PAGE)
  const [paletteOpen, setPaletteOpen] = useState(!IN_APP)
  const [google, setGoogle] = useState<GoogleStatus | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const pageNow = useRef<PageId>(DEFAULT_PAGE)
  // Set by a page's hand-off to Chrome (Original, Google Calendar): the next show returns to the page.
  const handoff = useRef(false)
  // The local date of the last show: the first show of a new day (or after a load) lands on Today.
  const lastDay = useRef<string | null>(null)
  // Counts shows, so Today reloads its day on each one.
  const [shown, setShown] = useState(0)
  const messageTimer = useRef<number | undefined>(undefined)

  const flash = useCallback((text: string) => {
    window.clearTimeout(messageTimer.current)
    setMessage(text)
    messageTimer.current = window.setTimeout(() => setMessage(null), STATUS_MS)
  }, [])

  // O10: the footer timer; the status line says when it ends.
  const timerDone = useCallback(() => flash('Timer done'), [flash])
  const timer = useTimer(timerDone)
  const startTimer = timer.startTask

  const openPalette = useCallback(() => {
    setPaletteOpen(true)
    emit({ type: 'palette' })
  }, [])

  const closePalette = useCallback(() => setPaletteOpen(false), [])

  // N1: a box's header on the Map opens the palette inside that box.
  const openBox = useCallback(
    (view: View) => {
      openPalette()
      emit({ type: 'open', view })
    },
    [openPalette],
  )

  const goPage = useCallback((id: PageId) => {
    pageNow.current = id
    setPage(id)
    setPaletteOpen(false)
    putSetting('page', id).catch(() => {})
  }, [])

  const refreshGoogle = useCallback(() => {
    getGoogleStatus()
      .then(setGoogle)
      .catch(() => setGoogle(null))
  }, [])

  // Sync if stale (O1), then show where it stands.
  const syncIfStale = useCallback(() => {
    syncGoogle(SHOW_SYNC_AGE_S)
      .catch(() => false)
      .finally(refreshGoogle)
  }, [refreshGoogle])

  // On load: the saved page, then tell the shell (useLook reads the look).
  useEffect(() => {
    getSettings()
      .then((s) => {
        if (isPageId(s.page)) {
          pageNow.current = s.page
          setPage(s.page)
        }
      })
      .catch(() => {})
      .finally(() => post({ type: 'ready' }))
    syncIfStale()
  }, [syncIfStale])

  // Themes and pages, asked for by the palette's commands.
  useEffect(
    () =>
      onUi((ev) => {
        if (ev.type === 'theme') {
          changeLook({ theme: ev.id })
          flash(`Theme: ${THEMES.find((t) => t.id === ev.id)?.label ?? ev.id}`)
        } else if (ev.type === 'style') {
          setStyle(ev.id)
          flash(`Style: ${STYLES.find((s) => s.id === ev.id)?.label ?? ev.id}`)
        } else if (ev.type === 'page') {
          goPage(ev.page)
        } else if (ev.type === 'sync') {
          setPaletteOpen(false)
          syncGoogle()
            .catch((e: unknown) => flash(e instanceof Error ? e.message : String(e)))
            .finally(refreshGoogle)
        } else if (ev.type === 'handoff') {
          handoff.current = true
          flash(ev.status)
        } else if (ev.type === 'status') {
          flash(ev.text)
        } else if (ev.type === 'timer') {
          setPaletteOpen(false)
          startTimer(ev.task)
          flash('Timer · 25 min')
        } else if (ev.type === 'connect') {
          setPaletteOpen(false)
          connectGoogle()
            .catch((e: unknown) => flash(e instanceof Error ? e.message : String(e)))
            .finally(refreshGoogle)
        }
      }),
    [changeLook, flash, goPage, refreshGoogle, setStyle, startTimer],
  )

  // The shell calls waypointShown after each show; Waypoint.app on each activation, with a deep link's page.
  useEffect(() => {
    window.waypointShown = (target) => {
      // O9: the second frame after a show is the first one painted with this show's state.
      const t0 = performance.now()
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          window.waypointPaintMs = performance.now() - t0
          window.waypointPaintedAt = Date.now()
        }),
      )
      const today = isoDate(new Date())
      if (IN_APP) {
        // The popup may have picked another theme since this window loaded.
        reloadLook()
        reloadStyle()
        const link = targetEvent(target)
        const page = onAppShow({ page: pageNow.current, lastDay: lastDay.current, today, target: link })
        lastDay.current = today
        // A link's event also tells its page what to open (a thread, a Prep slug, a box).
        if (link) emit(link)
        else if (page !== pageNow.current) goPage(page)
        setShown((n) => n + 1)
        syncIfStale()
        return
      }
      const next = onShow({ page: pageNow.current, handoff: handoff.current, lastDay: lastDay.current, today })
      lastDay.current = today
      handoff.current = false
      if (next.page !== pageNow.current) goPage(next.page)
      if (next.palette) openPalette()
      else setPaletteOpen(false)
      setShown((n) => n + 1)
      syncIfStale()
    }
    return () => {
      delete window.waypointShown
    }
  }, [goPage, openPalette, reloadLook, reloadStyle, syncIfStale])

  // While a sync or a sign-in runs, look again until it is done.
  useEffect(() => {
    if (!google?.syncing && !google?.connecting) return
    const t = window.setTimeout(refreshGoogle, SYNC_POLL_MS)
    return () => window.clearTimeout(t)
  }, [google, refreshGoogle])

  // Page keys (the palette has its own while it is open): Esc hides, ⌘K opens the palette. Other styles have their own.
  useEffect(() => {
    if (paletteOpen || style !== 'terminal') return
    const onKey = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (cmdK(false) === 'open-palette') openPalette()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        const what = pageEsc(false, true, true, inField(e))
        if (what === 'blur') (e.target as HTMLElement).blur()
        else if (what === 'hide' && !IN_APP) post({ type: 'hide' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openPalette, paletteOpen, style])

  useEffect(() => {
    document.documentElement.className =
      style === 'terminal' ? rootClass(look) + ' st-terminal' : styleRootClass(style, styleTheme)
  }, [look, style, styleTheme])

  useEffect(() => {
    document.documentElement.style.zoom = look.zoom === 100 ? '' : String(look.zoom / 100)
  }, [look.zoom])

  const line = syncLine(google)
  const user = google?.connected && google.email ? google.email.split('@')[0] : null

  if (style !== 'terminal') {
    return (
      <StyleHost
        customRows={customRows}
        style={style}
        theme={styleTheme}
        page={page}
        onTheme={setStyleTheme}
        onStyle={cycleStyle}
        onPage={goPage}
      />
    )
  }

  return (
    <Frame
      page={page}
      onPage={goPage}
      build={BUILD}
      user={user}
      status={message ?? line.text}
      statusDown={message === null && line.down}
      look={look}
      onLook={changeLook}
      onReset={resetLook}
      styleLabel={STYLES.find((s) => s.id === style)?.label ?? 'Terminal'}
      onStyle={cycleStyle}
      onSearch={openPalette}
      timer={
        look.timerShown ? (
          <TimerCell timer={timer.timer} now={timer.now} onToggle={timer.toggle} onReset={timer.reset} />
        ) : null
      }
    >
      {/* The pages stay mounted (their lists warm, a page switch instant); the others are hidden. */}
      <div className="pg" hidden={page !== 'map'}>
        <MapPage
          active={page === 'map' && !paletteOpen}
          shown={shown}
          onOpenBox={openBox}
          panels={look.panels}
          onHidePanel={(id) => changeLook({ panels: { ...look.panels, [id]: false } })}
        />
      </div>
      <div className="pg" hidden={page !== 'today'}>
        <Today active={page === 'today' && !paletteOpen} lastSync={google?.last_sync ?? null} shown={shown} />
      </div>
      <div className="pg" hidden={page !== 'workspaces'}>
        <Workspaces active={page === 'workspaces' && !paletteOpen} shown={shown} />
      </div>
      <div className="pg" hidden={page !== 'inbox'}>
        <Inbox active={page === 'inbox' && !paletteOpen} lastSync={google?.last_sync ?? null} />
      </div>
      <div className="pg" hidden={page !== 'calendar'}>
        <Calendar active={page === 'calendar' && !paletteOpen} lastSync={google?.last_sync ?? null} />
      </div>
      <div className="pg" hidden={page !== 'prep'}>
        <Prep active={page === 'prep' && !paletteOpen} shown={shown} />
      </div>
      <div className="pg" hidden={page !== 'notes'}>
        <Notes active={page === 'notes' && !paletteOpen} shown={shown} />
      </div>
      <div className="pg" hidden={page !== 'models'}>
        <Models active={page === 'models' && !paletteOpen} shown={shown} />
      </div>
      <Palette open={paletteOpen} onClose={closePalette} />
    </Frame>
  )
}
