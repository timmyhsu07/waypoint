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
import './small.css'

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import type { Group } from '../../../live/actions'
import { BUILD } from '../../../build'
import { useCustomize, useThemed } from '../../customize'
import { SCREENS, isScreen, type Screen } from '../../demo'
import { Groups, OneMenu, Rail } from '../../nav/Nav'
import { SettingsPage } from '../../nav/SettingsPage'
import { useNav } from '../../nav/model'
import { useHub } from '../../kit/hub'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { CalendarPage } from './CalendarPage'
import { Control, controlModel } from './Control'
import { Deck } from './Deck'
import { Finder } from './Finder'
import { InboxPage } from './InboxPage'
import { MapPage } from './MapPage'
import { ModelsPage } from './ModelsPage'
import { NotesPage } from './NotesPage'
import { FocusTimer, Icon, Stale } from './parts'
import { PrepPage } from './PrepPage'
import { DEFAULTS, ID, THEMES, recall, remember } from './settings'
import { TodayPage } from './TodayPage'
import { WorkspacesPage } from './WorkspacesPage'
import { PageTools } from '../../../styles/pageTools'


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
  const nav = useNav(d, hub.unread)
  const { set } = c
  // A saved name that is no longer a scheme falls back to the default.
  const theme = THEMES.some((t) => t.id === c.values.theme) ? c.values.theme : DEFAULTS.theme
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
  const backend = status.find((s) => s.name === 'Backend')
  const google = status.find((s) => s.name === 'Google sync')
  const last = d.state.log[0]
  const page = { d, hub }

  return (
    <div
      className="pt-root"
      data-theme={theme}
      data-texture={c.values.texture || undefined}
      data-glow={c.values.glow || undefined}
      data-scan={c.values.scanlines || undefined}
      data-embed={embed || undefined}
      data-screen={nav.settings ? 'settings' : screen}
      data-nav={nav.option || undefined}
      style={{ '--zoom': c.values.zoom / 100 } as CSSProperties}
    >
      {nav.option === 2 && <Rail nav={nav} skin="wire" />}
      <header className="pt-top">
        <div className="pt-title">
          <button type="button" aria-label="Waypoint, switch the wordmark" onClick={() => c.set('wordmark', c.values.wordmark === 'full' ? 'w' : 'full')}>
            {c.values.wordmark === 'full' ? 'Waypoint' : 'W'}
          </button>
          <span>
            {now.dateShort}, <b>{now.time}</b>
          </span>
        </div>
        {nav.option === 1 && <Groups nav={nav} skin="wire" />}
        {nav.option === 3 && <OneMenu nav={nav} skin="wire" />}
        {nav.option === 2 && <span className="pt-gap" />}
        {nav.option === 0 && <nav className="pt-nav" aria-label="Pages">
          {SCREENS.map((p) => (
            <button key={p.id} type="button" className="pt-nav-btn" aria-current={screen === p.id ? 'page' : undefined} onClick={() => d.go(p.id)}>
              <Icon name={p.id} size={18} />
              <span>{p.label}</span>
            </button>
          ))}
        </nav>}
        {nav.option !== 2 && (
          <button type="button" className="pt-nav-btn" aria-label="Search, Command K" title="Ctrl or Cmd K" onClick={openSwitcher}>
            <Icon name="search" size={18} />
            <span>Search</span>
          </button>
        )}
        <PageTools className="pt-nav-btn" page={SCREENS.find((s) => s.id === screen)?.label} icon={<Icon name="tools" size={18} />} />
        <Control c={c} theme={theme} style={style} live={d.live} look={nav.option ? nav.look : undefined} />
      </header>

      <main className="pt-main">
        {nav.settings && style ? <SettingsPage m={controlModel(c, theme, style)} skin="wire" d={d} nav={nav} /> : <>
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
        {screen === 'notes' && <NotesPage {...page} />}
        {screen === 'inbox' && <InboxPage {...page} />}
        {screen === 'calendar' && <CalendarPage {...page} />}
        {screen === 'prep' && <PrepPage {...page} />}
        {screen === 'models' && <ModelsPage {...page} />}
        </>}
      </main>

      <div className="pt-rule" aria-hidden />
      <Deck {...page} only={only} setOnly={setOnly} setTheme={setTheme} />
      <footer className="pt-foot">
        <span role="status">{d.state.status ?? (last ? `${last.verb} ${last.what}, ${last.time}` : '')}</span>
        {backend && !backend.ok ? <b className="pt-hotb">Backend down</b> : google && <span>{d.live ? 'Google:' : 'Google synced'} {google.detail}</span>}
        <Stale d={d} groups={PAGE_GROUPS[screen]} />
        <span className="pt-gap" />
        {c.values.timer && <FocusTimer hub={hub} />}
        <span>
          Build {BUILD}
          {!d.live && ', signed in as —'}
        </span>
      </footer>
      {d.state.switcherOpen && <Finder key={box ?? 'all'} d={d} hub={hub} c={c} box={box} onClose={closeFinder} />}
    </div>
  )
}
