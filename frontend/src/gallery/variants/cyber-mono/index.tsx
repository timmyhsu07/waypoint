// Cyber mono: the first Cyber HUD as a monochrome broadcast console. The HUD gives the layout (transport, extruded
// wordmark, thin rounded frames, vertical tags, day tape, bottom readouts); the live app's Mono gives the ink:
// inverted bars with scan lines, dither, pixel numerals, numbered heads on hairlines. Frames are rounded like the
// tube, everything printed on them is square. The three themes (themes.ts) only change the colors.

import '@fontsource/tektur/500.css'
import '@fontsource/tektur/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import '@fontsource/vt323/400.css'
import './base.css'
import './shell.css'
import './controls.css'
import './map.css'
import './today.css'
import './workspaces.css'
import './notes.css'
import './inbox.css'
import './calendar.css'
import './prep.css'
import './models.css'
import './panels.css'
import './narrow.css'

import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { BUILD } from '../../../build'
import { useCustomize, useThemed } from '../../customize'
import { SCREENS, isScreen, type Screen } from '../../demo'
import { Groups, OneMenu, Rail } from '../../nav/Nav'
import { SettingsPage } from '../../nav/SettingsPage'
import { useNav } from '../../nav/model'
import { useHub, type Hub } from '../../kit/hub'
import { FOCUS_S, useTimer } from '../../kit/timer'
import { loadOf } from '../../kit/hubLive'
import { staleOf } from '../../kit/liveMore'
import { PageTools } from '../../../styles/pageTools'
import { aboutOpen, guessTitle } from '../../kit/memory'
import type { Group } from '../../../live/actions'
import type { VariantProps } from '../../types'
import { useDemo } from '../../useDemo'
import { CalendarPage } from './calendar'
import { Control, controlModel } from './control'
import { Finder } from './finder'
import { liveMem, wordPaths } from './helpers'
import { InboxPage } from './inbox'
import { MapPage } from './map'
import { ModelsPage } from './models'
import { NotesPage } from './notes'
import { PrepPage } from './prep'
import { DEFAULTS, ID, recall, remember } from './settings'
import { Tear } from './tear'
import { cssVars, themeOf } from './themes'
import { TodayPage } from './today'
import { WorkspacesPage } from './workspaces'

const WORDS = { full: wordPaths('WAYPOINT'), w: wordPaths('W') }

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

/** The groups of data each page shows. */
const SHOWS: Record<Screen, Group[]> = {
  map: ['workspaces', 'todos'],
  today: ['week', 'todos', 'prep', 'workspaces'],
  workspaces: ['workspaces', 'todos', 'notes'],
  notes: ['notes', 'todos'],
  inbox: ['mail'],
  calendar: ['week', 'prep'],
  prep: ['prep'],
  models: ['models'],
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function Transport({ hub }: { hub: Hub }) {
  const t = useTimer(hub.timer)
  const fresh = t.leftS === FOCUS_S && !t.running
  const verb = t.running ? 'Pause' : fresh ? 'Start' : 'Resume'
  return (
    <div className="cm-transport" data-on={t.running || undefined} role="group" aria-label="Focus timer">
      <button type="button" className="cm-transport-key" onClick={() => (t.running ? hub.timer.pause() : hub.timer.start())}>
        <Tear value={verb}>
          {verb} {t.running ? '❚❚' : '▶'}
        </Tear>
      </button>
      <span className="cm-transport-time">{clock(t.leftS)}</span>
      {!fresh && (
        <button type="button" className="cm-transport-key" onClick={hub.timer.reset}>
          Reset
        </button>
      )}
      <span className="cm-transport-what cm-clip">{t.what ?? 'Focus timer'}</span>
    </div>
  )
}

export default function CyberMono({ initialScreen, embed, useData, theme: styleTheme, onTheme, style }: VariantProps) {
  // Live, the shell owns the page and the style settings own the theme.
  const hosted = !!useData
  const [start] = useState(() => (hosted ? initialScreen : firstScreen(initialScreen, embed)))
  const d = (useData ?? useDemo)(start)
  const hub = useHub(d)
  const c = useThemed(useCustomize(ID, DEFAULTS), styleTheme, onTheme)
  const v = c.values
  const theme = themeOf(v.theme)
  const nav = useNav(d, hub.unread)
  const screen = d.state.screen
  const [box, setBox] = useState<string | null>(null)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const { closeSwitcher, openSwitcher } = d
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

  const now = d.view.now
  const wins = hub.workspaces.flatMap((w) => w.windows)
  const mem = liveMem(wins)
  const guess = aboutOpen(wins)
  const last = d.state.log[0]
  const backend = d.view.status.find((s) => s.name === 'Backend')
  const google = d.view.status.find((s) => s.name === 'Google sync')
  const word = WORDS[v.wordmark === 'full' ? 'full' : 'w']
  const said = d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')
  const page = { d, hub }
  // Old data: said once per page, and one Retry asks again for all of it.
  const stale = SHOWS[screen].flatMap((g) => staleOf(d, g) ?? [])
  return (
    <div
      className="cm-root"
      data-theme={theme.id}
      data-hues={theme.hues ? true : undefined}
      data-scan={v.scanlines || undefined}
      data-glow={v.glow}
      data-embed={embed || undefined}
      data-nav={nav.option || undefined}
      style={{ ...cssVars(theme), '--cm-zoom': v.zoom / 100, colorScheme: theme.dark ? 'dark' : 'light' } as CSSProperties}
    >
      {nav.option === 2 && <Rail nav={nav} skin="mono" />}
      <header className="cm-top">
        {v.timer ? <Transport hub={hub} /> : <span />}
        <button type="button" className="cm-word" onClick={() => c.set('wordmark', v.wordmark === 'full' ? 'w' : 'full')} aria-label="Waypoint, switch the wordmark">
          <svg width={word.w * 2} height={word.h * 2} viewBox={`0 0 ${word.w} ${word.h}`} shapeRendering="crispEdges" aria-hidden>
            <path className="cm-word-back" d={word.back} />
            <path className="cm-word-face" d={word.face} />
          </svg>
        </button>
        <div className="cm-top-right">
          {nav.option !== 2 && (
            <button type="button" className="cm-btn" onClick={openSwitcher}>
              Search <kbd>⌘K</kbd>
            </button>
          )}
          <PageTools className="cm-btn" page={SCREENS.find((s) => s.id === screen)?.label} />
          <Control c={c} style={style} live={d.live} look={nav.option ? nav.look : undefined} />
        </div>
        {nav.option === 1 && <Groups nav={nav} skin="mono" />}
        {nav.option === 3 && <OneMenu nav={nav} skin="mono" />}
        {nav.option === 0 && <nav className="cm-nav" aria-label="Pages">
          {SCREENS.map((s) => (
            <button key={s.id} type="button" aria-current={screen === s.id ? 'page' : undefined} onClick={() => d.go(s.id)}>
              {s.label}
            </button>
          ))}
        </nav>}
        <div className="cm-tools" ref={setSlot} />
      </header>

      <aside className="cm-sidetag" aria-label="This week">
        <span className="cm-sidetag-box">{now.weekLabel}</span>
        <span>{now.weekRange}</span>
      </aside>

      <main className="cm-main" key={nav.settings ? 'settings' : screen}>
        {nav.settings && style ? <SettingsPage m={controlModel(c, style)} skin="mono" d={d} nav={nav} /> : <>
        {screen === 'map' && (
          <MapPage
            {...page}
            c={c}
            ink={theme.t.word}
            slot={slot}
            onBox={(id) => {
              setBox(id)
              openSwitcher()
            }}
          />
        )}
        {screen === 'today' && <TodayPage {...page} />}
        {screen === 'workspaces' && <WorkspacesPage {...page} c={c} slot={slot} />}
        {screen === 'notes' && <NotesPage {...page} />}
        {screen === 'inbox' && <InboxPage {...page} />}
        {screen === 'calendar' && <CalendarPage {...page} />}
        {screen === 'prep' && <PrepPage {...page} />}
        {screen === 'models' && <ModelsPage {...page} />}
        </>}
      </main>

      <footer className="cm-foot">
        <span className="cm-time">
          {now.dateShort} <span className="cm-px">{now.time}</span>
        </span>
        <span title={guessTitle(guess)}>
          Memory <Tear value={mem} className="cm-px">{loadOf(d, 'workspaces') === 'ready' ? `${guess}${mem.toFixed(1)}` : '…'}</Tear> GB open
        </span>
        <span>
          Tokens{' '}
          {loadOf(d, 'models') === 'ready' ? (
            <>
              <span className="cm-px">{d.view.tokensTodayK}K</span> of {d.state.capK}K today
            </>
          ) : (
            <span className="cm-px">…</span>
          )}
        </span>
        <span className="cm-status" role="status">
          <Tear value={said}>{said}</Tear>
        </span>
        {backend && !backend.ok ? <span className="cm-bad">Backend down</span> : google && <span>{d.live ? 'Google' : 'Google synced'} {google.detail}</span>}
        {stale.length > 0 && (
          <span>
            {stale[0].text}{' '}
            <button type="button" className="cm-wiki" onClick={() => stale.forEach((s) => s.retry())}>
              Retry
            </button>
          </span>
        )}
        <span>Build {BUILD}{!d.live && ', signed in as —'}</span>
      </footer>
      {d.state.switcherOpen && <Finder key={box ?? 'all'} d={d} hub={hub} c={c} box={box} onClose={closeFinder} />}
    </div>
  )
}
