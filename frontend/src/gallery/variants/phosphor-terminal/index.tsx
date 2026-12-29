// Phosphor terminal: Waypoint as a 1986 workstation screen. A wireframe city is the map, dotted leaders carry the
// readings, folders and a command line run along the bottom, and every page has one thing drawn from its own data.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/inter-tight/800.css'
import '@fontsource/inter-tight/800-italic.css'
import '@fontsource/share-tech-mono/400.css'
import './phosphor.css'
import './controls.css'
import './theme.css'
import './city.css'
import './map.css'
import './deck.css'
import './today.css'
import './notes.css'
import './works.css'
import './calendar.css'
import './prep.css'
import './cyberpunk.css'
import './small.css'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Group } from '../../../live/actions'
import { BUILD } from '../../../build'
import { useCustomize, useThemed } from '../../customize'
import { SCREENS, isScreen, type Screen } from '../../demo'
import { Groups } from '../../nav/Nav'
import { SettingsPage } from '../../nav/SettingsPage'
import { SyncPage } from '../../nav/SyncPage'
import { useNav } from '../../nav/model'
import { Name, NameDigital } from '../../kit/Brand'
import { useHub } from '../../kit/hub'
import { Moves, useMotion, usePageIn } from '../../kit/motion'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { CalendarPage } from './CalendarPage'
import { Control } from '../../control/Dock'
import { ZoomNow } from '../../control/Zoom'
import { controlModel } from './Control'
import { Deck } from './Deck'
import { Finder } from './Finder'
import { InboxPage } from './InboxPage'
import { MapPage } from './MapPage'
import { ModelsPage } from './ModelsPage'
import { FarCity } from './Night'
import { City } from './nightview'
import { BlankNotes } from './BlankNotes'
import { NotesPage } from './NotesPage'
import { Clock, dateWords, FocusTimer, Icon, Stale } from './parts'
import { Holo } from './Holo'
import { PrepPage } from './PrepPage'
import { DEFAULTS, ID, NAMES, THEMES, recall, remember } from './settings'
import { TodayPage } from './TodayPage'
import { WorkspacesPage } from './WorkspacesPage'


function firstScreen(initial: Screen, embed: boolean): Screen {
  try {
    // Alone in its own tab with no page asked for, it opens on the last one.
    if (embed || window.top !== window.self || new URLSearchParams(window.location.search).has('screen')) return initial
  } catch {
    return initial
  }
  const last = recall('page')
  return isScreen(last) ? last : initial
}

/** The groups each page shows, for the line that says what is old. */
const PAGE_GROUPS: Record<Screen, Group[]> = {
  map: ['workspaces', 'todos', 'mail', 'week', 'models'],
  today: ['todos', 'week', 'prep', 'models', 'workspaces'],
  workspaces: ['workspaces', 'todos', 'notes'],
  notes: ['notes', 'todos'],
  inbox: ['mail'],
  calendar: ['week', 'prep'],
  prep: ['prep'],
  models: ['models'],
}

export default function PhosphorTerminal({ initialScreen, embed, useData, theme: styleTheme, onTheme, style }: VariantProps) {
  // Live, the shell owns the page and the style settings own the theme.
  const hosted = !!useData
  const [start] = useState(() => (hosted ? initialScreen : firstScreen(initialScreen, embed)))
  const d = (useData ?? useDemo)(start)
  const hub = useHub(d)
  const c = useThemed(useCustomize(ID, DEFAULTS), styleTheme, onTheme)
  const [only, setOnly] = useState<string | null>(null)
  const [box, setBox] = useState<string | null>(null)
  const { closeSwitcher, openSwitcher } = d
  const screen = d.state.screen
  const nav = useNav(d, hub.mail.filter((m) => hub.unread(m.id)).length)
  const { set } = c
  // A saved name that is no longer a scheme falls back to the default.
  const theme = THEMES.some((t) => t.id === c.values.theme) ? c.values.theme : DEFAULTS.theme
  const model = controlModel(c, theme, style)
  const setTheme = useCallback((id: string) => set('theme', id), [set])
  const closeFinder = useCallback(() => {
    setBox(null)
    closeSwitcher()
  }, [closeSwitcher])

  useEffect(() => {
    if (!embed && !hosted) remember('page', screen)
  }, [screen, embed, hosted])

  // Esc leaves a text field (the field's own Esc, if it has one, runs first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (e.key === 'Escape' && el instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(el.tagName)) el.blur()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const { status, now } = d.view
  const { moves, attrs } = useMotion(c.values.motion)
  const main = usePageIn<HTMLElement>(nav.over ?? screen, moves)
  const look = useMemo(() => ({ on: moves, look: theme }), [moves, theme])
  // How far 8 AM to 10 PM has gone, for the train at the foot.
  const dayGone = Math.max(0, Math.min(1, (now.hour - 8) / 14)) * 100
  const city = useMemo(() => ({ on: c.values.detail, motion: moves }), [c.values.detail, moves])
  const backend = status.find((s) => s.name === 'Backend')
  const google = status.find((s) => s.name === 'Google sync')
  const last = d.state.log[0]
  const page = { d, hub }
  const face = NAMES.find((n) => n.id === c.values.letters)?.id ?? 'corp'

  return (
    <Moves value={look}>
    <City value={city}>
    <div
      className="pt-root"
      data-theme={theme}
      data-texture={c.values.texture || undefined}
      data-glow={c.values.glow || undefined}
      data-scan={c.values.scanlines || undefined}
      data-embed={embed || undefined}
      data-city={c.values.detail || undefined}
      {...attrs}
      data-screen={nav.over ?? screen}
    >
      <header className="pt-top">
        <div className="pt-title">
          <button type="button" aria-label="Waypoint, open Today" title="Open Today" onClick={() => nav.go('today')}>
            <Holo />
            {c.values.wordmark === 'full' && (face === 'digital' ? <NameDigital /> : <Name face={face} />)}
          </button>
          <span>
            {dateWords(now.dateShort)}, <b><Clock time={now.time} /></b>
          </span>
        </div>
        <Groups nav={nav} skin="wire" />
        <button type="button" className="pt-nav-btn" aria-label="Search, Command K" title="Ctrl or Cmd K" onClick={openSwitcher}>
          <Icon name="search" size={18} />
          <span>Search</span>
        </button>
        <Control m={model} skin="wire" nav={nav} page={SCREENS.find((s) => s.id === screen)?.label} className="pt-nav-btn">
          <Icon name="tune" />
          <span>Control</span>
        </Control>
      </header>

      <main ref={main} className="pt-main">
        {nav.settings ? <SettingsPage m={model} skin="wire" d={d} nav={nav} /> : nav.sync ? <SyncPage skin="wire" theme={theme} d={d} nav={nav} /> : <>
        {screen === 'map' && (
          <MapPage
            {...page}
            c={c}
            onBox={(id) => {
              setBox(id)
              openSwitcher()
            }}
          />
        )}
        {screen === 'today' && <TodayPage {...page} only={only} />}
        {screen === 'workspaces' && <WorkspacesPage {...page} c={c} />}
        {screen === 'notes' && (nav.oldOpen ? <NotesPage {...page} /> : <BlankNotes {...page} theme={theme} />)}
        {screen === 'inbox' && <InboxPage {...page} />}
        {screen === 'calendar' && <CalendarPage {...page} />}
        {screen === 'prep' && <PrepPage {...page} />}
        {screen === 'models' && <ModelsPage {...page} />}
        </>}
      </main>

      <div className="pt-rule" aria-hidden>
        {c.values.detail && <FarCity seed={SCREENS.findIndex((s) => s.id === screen) + 2} />}
        {c.values.detail && <i className="pt-rail-gone" style={{ width: `${dayGone}%` }} />}
        {c.values.detail && <i className="pt-rail-train" style={{ left: `${dayGone}%` }} />}
      </div>
      <Deck {...page} only={only} setOnly={setOnly} setTheme={setTheme} />
      <footer className="pt-foot">
        <span role="status">{d.state.status ?? (last ? `${last.verb} ${last.what}, ${last.time}` : '')}</span>
        {backend && !backend.ok ? <b className="pt-hotb">Backend down</b> : google && <span>{d.live ? 'Google:' : 'Google synced'} {google.detail}</span>}
        <Stale d={d} groups={PAGE_GROUPS[screen]} />
        <span className="pt-gap" />
        <ZoomNow />
        {c.values.timer && <FocusTimer hub={hub} />}
        <span>
          Build {BUILD}
          {!d.live && ', signed in as —'}
        </span>
      </footer>
      {d.state.switcherOpen && <Finder key={box ?? 'all'} d={d} hub={hub} c={c} box={box} onClose={closeFinder} />}
    </div>
    </City>
    </Moves>
  )
}
