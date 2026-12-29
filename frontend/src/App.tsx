import { useCallback, useEffect, useRef, useState } from 'react'
import { connectGoogle, getGoogleStatus, getSettings, putSetting, syncGoogle, type GoogleStatus } from './api'
import { isoDate } from './calendar/week'
import Frame from './Frame'
import { flusher } from './flush'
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
import Sync from './pages/Sync'
import Today from './pages/Today'
import Workspaces from './pages/Workspaces'
import Palette from './Palette'
import { post, shellMode } from './shell'
import { rootClass } from './control'
import { THEMES, isThemeId } from './themes'
import { showOver } from './gallery/nav/model'
import { ZoomBox } from './gallery/control/Zoom'
import { canZoom, connectPrefs, loadPrefs, zoomBy, zoomKey } from './prefs'
import { emit, onUi, type UiEvent } from './ui'
import { useLook } from './useLook'
import { PICKS, STYLES, type StyleId, styleRootClass } from './styles/styles'
import { useStyle } from './styles/useStyle'
import { warmDesign } from './styles/loaders'
import { StyleBoundary } from './styles/StyleBoundary'
import { StyleHost } from './styles/StyleHost'
import SaveNotice from './styles/SaveNotice'
import { createSelections, pageTarget, SelectionContext, ToolsContext } from './styles/selections'
import { useTimer } from './useTimer'
import { BUILD } from './build'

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
  const { style, known, customRows, theme: styleTheme, setTheme: setStyleTheme, setStyle, reload: reloadStyle, saves } = useStyle()
  useEffect(() => {
    const id = window.setTimeout(() => PICKS.forEach(s => { if (s.id !== style) warmDesign(s.id) }), 120)
    return () => window.clearTimeout(id)
  }, [style])
  const [page, setPage] = useState<PageId>(DEFAULT_PAGE)
  const [selections] = useState(createSelections)
  const [tools, setTools] = useState(false)
  // A link to Settings or Sync waits here for the design it opens in.
  const [overIn, setOverIn] = useState<{ style: StyleId; what: 'settings' | 'sync' } | null>(null)
  const fullPage = style === 'terminal' || tools
  // S2: the frame and its pages (Mono, Page tools) are made the first time they are shown, and stay. Under another
  // design they would only ask for what nobody sees: 42 requests at each load.
  const [framed, setFramed] = useState(false)
  if (known && fullPage && !framed) setFramed(true)
  const waits = useRef<UiEvent[]>([])
  /** An event for one of the frame's pages; it waits until they are there to hear it. */
  const tell = useCallback((ev: UiEvent) => void (framed ? emit(ev) : waits.current.push(ev)), [framed])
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

  const openTools = useCallback(() => {
    setTools(true)
    setPaletteOpen(false)
    tell(pageTarget(pageNow.current, selections.values))
    setShown(n => n + 1)
  }, [selections, tell])

  const backToDesign = useCallback(() => {
    setPaletteOpen(false)
    setTools(false)
  }, [])

  const changeStyle = useCallback((id: StyleId, theme?: string) => {
    setOverIn(null)
    if (id === 'terminal') {
      if (style !== 'terminal' && !tools) tell(pageTarget(pageNow.current, selections.values))
      if (isThemeId(theme)) changeLook({ theme })
    }
    backToDesign()
    setStyle(id, id === 'terminal' ? undefined : theme)
  }, [backToDesign, changeLook, selections, setStyle, style, tell, tools])

  /** Y2: the design's own Sync; Mono, Contour and Page tools have it as a page. */
  const openSync = useCallback(() => {
    if (!tools && PICKS.some((s) => s.id === style)) return showOver('sync')
    setTools(style !== 'terminal')
    goPage('sync')
  }, [goPage, style, tools])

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
          changeStyle(ev.id)
          flash(`Style: ${STYLES.find((s) => s.id === ev.id)?.label ?? ev.id}`)
        } else if (ev.type === 'page') {
          if (ev.page === 'sync') openSync()
          else goPage(ev.page)
        } else if (ev.type === 'sync') {
          openSync()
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
    [changeStyle, changeLook, flash, goPage, openSync, refreshGoogle, startTimer],
  )

  // After the listener above: this same change can make that listener anew, and it must hear these.
  useEffect(() => {
    if (framed) waits.current.splice(0).forEach(emit)
  }, [framed])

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
        const saved = reloadStyle()
        const link = targetEvent(target)
        const over = link?.type === 'settings' ? 'settings' : link?.page === 'sync' ? 'sync' : null
        const page = over ? pageNow.current : onAppShow({ page: pageNow.current, lastDay: lastDay.current, today, target: link })
        lastDay.current = today
        // A link's event also tells its page what to open (a thread, a Prep slug, a box).
        if (over) {
          // Which design is saved decides: the older layouts have no Settings, so they open the Map, and Sync is a page there.
          void saved.then(async (id) => {
            const to = id ?? style
            if (!PICKS.some((s) => s.id === to)) {
              if (over === 'settings') return goPage('map')
              setTools(to !== 'terminal')
              return goPage('sync')
            }
            await flusher.all()
            backToDesign()
            setOverIn({ style: to, what: over })
          })
        } else if (link?.type === 'page') {
          setOverIn(null)
          showOver(null)
          const forFrame = !!link.thread || link.box !== undefined || !!link.prefill
          if (forFrame) setTools(style !== 'terminal')
          ;(forFrame ? tell : emit)(link)
        }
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
  }, [backToDesign, goPage, openPalette, reloadLook, reloadStyle, style, syncIfStale, tell])

  // A design the popup picked is on screen a moment after the link: the one it replaces would take the event with it.
  useEffect(() => {
    if (overIn?.style !== style) return
    setOverIn(null)
    showOver(overIn.what)
  }, [overIn, style])

  // While a sync or a sign-in runs, look again until it is done.
  useEffect(() => {
    if (!google?.syncing && !google?.connecting) return
    const t = window.setTimeout(refreshGoogle, SYNC_POLL_MS)
    return () => window.clearTimeout(t)
  }, [google, refreshGoogle])

  // Page keys (the palette has its own while it is open): Esc hides, ⌘K opens the palette. Other styles have their own.
  useEffect(() => {
    if (!fullPage || paletteOpen) return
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
  }, [openPalette, paletteOpen, fullPage])

  useEffect(() => {
    document.documentElement.className =
      style === 'terminal' ? rootClass(look) + ' st-terminal' : styleRootClass(style, styleTheme)
  }, [look, style, styleTheme])

  // 0.18: one zoom for the whole app, like a browser tab's; Waypoint.app does it. A browser tab zooms by itself.
  useEffect(() => {
    connectPrefs((key, value) => void saves.save(key, value))
  }, [saves])
  useEffect(() => {
    if (Object.keys(customRows).length) loadPrefs(customRows)
  }, [customRows])
  useEffect(() => {
    if (!canZoom()) return
    window.waypointZoom = zoomBy
    // First, so a page's own keys never see it.
    const onKey = (e: KeyboardEvent) => {
      const dir = zoomKey(e)
      if (dir === null) return
      e.preventDefault()
      e.stopPropagation()
      zoomBy(dir)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      delete window.waypointZoom
      window.removeEventListener('keydown', onKey, true)
    }
  }, [])

  const line = syncLine(google)
  const styleChoice = { id: style, label: STYLES.find((s) => s.id === style)?.label ?? style, pick: changeStyle }
  const frameTheme = style === 'terminal' ? look.theme : styleTheme
  const user = google?.connected && google.email ? google.email.split('@')[0] : null

  return (
    <SelectionContext.Provider value={selections}>
      {!fullPage && (
        <ToolsContext.Provider value={openTools}>
          <StyleHost
            customRows={customRows}
            save={saves.save}
            style={style}
            theme={styleTheme}
            page={page === 'sync' ? 'today' : page}
            onTheme={setStyleTheme}
            onStyle={changeStyle}
            onPage={goPage}
          />
        </ToolsContext.Provider>
      )}
      {framed && <div hidden={!fullPage} className={style === 'terminal' ? undefined : rootClass(look)}>
        {/* Once made, the frame stays mounted under every design, so its failure must not take the design down with it. */}
        <StyleBoundary style={styleChoice} theme={frameTheme} back={style === 'terminal' ? undefined : backToDesign}>
          <Frame
            onBack={style === 'terminal' ? undefined : () => void flusher.all().then(backToDesign)}
            page={page}
            onPage={goPage}
            build={BUILD}
            user={user}
            status={message ?? line.text}
            statusDown={message === null && line.down}
            look={look}
            onLook={changeLook}
            onReset={resetLook}
            styleChoice={styleChoice}
            styleTheme={frameTheme}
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
                active={fullPage && page === 'map' && !paletteOpen}
                shown={shown}
                onOpenBox={openBox}
                panels={look.panels}
                onHidePanel={(id) => changeLook({ panels: { ...look.panels, [id]: false } })}
              />
            </div>
            <div className="pg" hidden={page !== 'today'}>
              <Today active={fullPage && page === 'today' && !paletteOpen} lastSync={google?.last_sync ?? null} shown={shown} />
            </div>
            <div className="pg" hidden={page !== 'workspaces'}>
              <Workspaces active={fullPage && page === 'workspaces' && !paletteOpen} shown={shown} />
            </div>
            <div className="pg" hidden={page !== 'inbox'}>
              <Inbox active={fullPage && page === 'inbox' && !paletteOpen} lastSync={google?.last_sync ?? null} />
            </div>
            <div className="pg" hidden={page !== 'calendar'}>
              <Calendar active={fullPage && page === 'calendar' && !paletteOpen} lastSync={google?.last_sync ?? null} />
            </div>
            <div className="pg" hidden={page !== 'prep'}>
              <Prep active={fullPage && page === 'prep' && !paletteOpen} shown={shown} />
            </div>
            <div className="pg" hidden={page !== 'notes'}>
              <Notes active={fullPage && page === 'notes' && !paletteOpen} shown={shown} />
            </div>
            <div className="pg" hidden={page !== 'sync'}>
              <Sync active={fullPage && page === 'sync'} shown={shown} onAsked={refreshGoogle} />
            </div>
            <div className="pg" hidden={page !== 'models'}>
              <Models key={String(fullPage)} active={fullPage && page === 'models' && !paletteOpen} shown={shown} />
            </div>
            <Palette open={fullPage && paletteOpen} onClose={closePalette} />
          </Frame>
        </StyleBoundary>
      </div>}
      {(fullPage || style === 'contour') && <ZoomBox />}
      <SaveNotice saves={saves} />
    </SelectionContext.Provider>
  )
}
