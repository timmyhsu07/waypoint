// Topo drift: a surveyed land that is alive with the day. Minimal chrome over the ground, one piece of terrain per
// page: the Map's mountains (workspaces as tall as the memory they hold), Today's ridge of hours, one workspace up
// close, the week and the patterns and the tokens as profiles, and quiet reading pages for Notes and Inbox.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import './drift.css'
import './pages.css'

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, isScreen, type Screen } from '../../demo'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { CalendarPage } from './CalendarPage'
import { Control } from './Control'
import { Finder } from './Finder'
import { useHub, type Hub } from '../../kit/hub'
import { InboxPage } from './InboxPage'
import { MapPage } from './MapPage'
import { ModelsPage } from './ModelsPage'
import { NotesPage } from './NotesPage'
import { PALETTES, THEME_IDS, cssVars, type ThemeId } from './palette'
import { PrepPage } from './PrepPage'
import { DEFAULTS, ID, recall, remember, type Opts } from './settings'
import { FOCUS_S, useTimer } from '../../kit/timer'
import { TodayPage } from './TodayPage'
import { WorkspacesPage } from './WorkspacesPage'

/** The live app's build (src/App.tsx). */
const BUILD = '0.9'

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

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function FocusTimer({ hub }: { hub: Hub }) {
  const t = useTimer(hub.timer)
  const fresh = t.leftS === FOCUS_S && !t.running
  return (
    <div className="td-timer" role="group" aria-label="Focus timer">
      {t.what && <span className="td-timer-what">{t.what}</span>}
      <span className={`td-num${t.running ? ' is-on' : ''}`}>{clock(t.leftS)}</span>
      <button type="button" onClick={() => (t.running ? hub.timer.pause() : hub.timer.start())}>
        {t.running ? 'Pause' : fresh ? 'Start focus' : 'Resume'}
      </button>
      {!fresh && (
        <button type="button" onClick={hub.timer.reset}>
          Reset
        </button>
      )}
    </div>
  )
}

export default function Variant({ initialScreen, embed }: VariantProps) {
  const [start] = useState(() => firstScreen(initialScreen, embed))
  const d = useDemo(start)
  const hub = useHub(d)
  const c = useCustomize(ID, DEFAULTS)
  const theme = (THEME_IDS.includes(c.values.theme as ThemeId) ? c.values.theme : 'alpine') as ThemeId
  const p = PALETTES[theme]
  const { drift, relief, half } = c.values
  const opts: Opts = useMemo(() => ({ drift, relief, half }), [drift, relief, half])
  const screen = d.state.screen
  const [box, setBox] = useState<string | null>(null)
  const { closeSwitcher, openSwitcher } = d
  const closeFinder = useCallback(() => {
    setBox(null)
    closeSwitcher()
  }, [closeSwitcher])

  useEffect(() => {
    if (!embed) remember('page', screen)
  }, [screen, embed])

  // Esc leaves a text field (the field's own Esc, if it has one, runs first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (e.key === 'Escape' && el instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(el.tagName)) el.blur()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const status = d.view.status
  const backend = status.find((s) => s.name === 'Backend')
  const google = status.find((s) => s.name === 'Google sync')
  const last = d.state.log[0]
  const zoom = c.values.zoom / 100
  const style = { ...cssVars(p), '--td-zoom': zoom, colorScheme: p.dark ? 'dark' : 'light' } as CSSProperties
  const page = { d, hub, p, opts }

  return (
    <div className={`v-topo-drift${embed ? ' is-embed' : ''}`} style={style} data-theme={p.id} data-screen={screen}>
      <header className="td-top">
        <button type="button" className="td-word" onClick={() => c.set('wordmark', c.values.wordmark === 'full' ? 'w' : 'full')} aria-label="Waypoint, switch the wordmark">
          {c.values.wordmark === 'full' ? 'Waypoint' : 'W'}
        </button>
        <nav className="td-nav" aria-label="Pages">
          {SCREENS.map((s) => (
            <button key={s.id} type="button" className="td-tab" aria-current={screen === s.id ? 'page' : undefined} onClick={() => d.go(s.id)}>
              {s.label}
            </button>
          ))}
        </nav>
        <div className="td-tools">
          <span className="td-clock">
            {d.view.now.dateShort}, <b>{d.view.now.time}</b>
          </span>
          <button type="button" className="td-btn td-btn-quiet" onClick={openSwitcher}>
            Search <kbd>Ctrl K</kbd>
          </button>
          <Control c={c} theme={theme} />
        </div>
      </header>
      <main className="td-main">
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
        {screen === 'today' && <TodayPage {...page} />}
        {screen === 'workspaces' && <WorkspacesPage {...page} c={c} />}
        {screen === 'notes' && <NotesPage {...page} />}
        {screen === 'inbox' && <InboxPage {...page} />}
        {screen === 'calendar' && <CalendarPage {...page} />}
        {screen === 'prep' && <PrepPage {...page} />}
        {screen === 'models' && <ModelsPage {...page} />}
      </main>
      <footer className="td-foot">
        <span role="status" className="td-foot-last">
          {d.state.status ?? `${last.verb} ${last.what}, ${last.time}`}
        </span>
        {backend && !backend.ok ? <b className="td-urgent">Backend down</b> : google && <span>Google synced {google.detail}</span>}
        <span className="td-foot-gap" />
        {c.values.timer && <FocusTimer hub={hub} />}
        <span>Build {BUILD}, signed in as —</span>
      </footer>
      {d.state.switcherOpen && <Finder key={box ?? 'all'} d={d} hub={hub} c={c} box={box} onClose={closeFinder} />}
    </div>
  )
}
