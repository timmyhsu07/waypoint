// Cyber HUD: Waypoint as an 80s title card on a CRT. Pale-blue bloom on warm black, an extruded wordmark, thin
// rounded outlines with a vertical label in a hairline box, one magenta sun for now. A VHS on-screen display
// carries the live values only: PLAY is the focus timer and its countdown, the timecode is the clock, memory,
// today's load and the token cap sit in the bottom corner. A value that changes gets a 150 ms tape tear.

import '@fontsource/tektur/500.css'
import '@fontsource/tektur/700.css'
import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/vt323/400.css'
import './cyber.css'
import './map.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { liveMem } from './helpers'
import { MapPage, NotesPage, TodayPage } from './pages'
import { DEFAULTS, type Settings } from './settings'
import { Tear } from './tear'

type Custom = ReturnType<typeof useCustomize<Settings>>

const THEMES = [
  { id: 'glow', label: 'Glow' },
  { id: 'sunset', label: 'Sunset' },
]
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === 'cyber-hud')
  const n = VARIANTS[(i + 1) % VARIANTS.length].meta
  return { id: n.id, name: n.name }
}

function Control({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const next = nextVariant()
  const theme = THEMES.find((t) => t.id === v.theme) ?? THEMES[0]
  const cycle = () => c.set('theme', THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length].id)
  return (
    <div className="ch-control">
      <button {...pop.triggerProps} className="ch-pill">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="ch-pop">
          <div className="ch-pop-row">
            <span className="ch-k">Style</span>
            <a className="ch-a" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="ch-pop-row">
            <span className="ch-k">Theme</span>
            <button type="button" className="ch-pill" onClick={cycle}>
              {theme.label}
            </button>
          </div>
          <div className="ch-pop-row">
            <span className="ch-k">Scanlines</span>
            <button type="button" role="switch" aria-checked={v.scanlines} className="ch-pill" onClick={() => c.set('scanlines', !v.scanlines)}>
              {v.scanlines ? 'On' : 'Off'}
            </button>
          </div>
          <div className="ch-pop-row">
            <span className="ch-k">Bloom</span>
            <div className="ch-seg" role="radiogroup" aria-label="Bloom">
              {[
                ['full', 'Full'],
                ['soft', 'Soft'],
              ].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={v.bloom === id} onClick={() => c.set('bloom', id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="ch-pop-row ch-pop-end">
            <button type="button" className="ch-pill" disabled={c.isDefault} onClick={c.reset}>
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Switcher({ d }: { d: Demo }) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const rows = d.view.switcherRows
  return (
    <div className="ch-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="ch-switcher" role="dialog" aria-label="Search">
        <input
          ref={input}
          className="ch-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="ch-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="ch-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="ch-sw-row" onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="ch-dim">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="ch-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="ch-dim">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="ch-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="ch-notin">
      <h1 className="ch-h1">{label} is not in this draft</h1>
      <p>This draft covers Map, Today and Notes.</p>
      <div className="ch-row">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="ch-pill" onClick={() => d.go(s)}>
            {SCREENS.find((x) => x.id === s)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function CyberHud({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('cyber-hud', DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  const mem = liveMem(d.view.workspaces.flatMap((w) => w.windows))
  const today = d.view.weekLoad[0]
  const pageLabel = SCREENS.find((s) => s.id === screen)?.label ?? ''
  const last = d.state.log[0]
  return (
    <div
      className="ch-root"
      data-theme={c.values.theme}
      data-scan={c.values.scanlines || undefined}
      data-bloom={c.values.bloom}
      data-embed={embed || undefined}
    >
      <header className="ch-top">
        <div className="ch-osd ch-osd-tl">
          <button
            type="button"
            className="ch-transport"
            data-running={focus.running || undefined}
            aria-label={focus.running ? `Stop focus timer, ${focus.left} left` : 'Start 25 minute focus timer'}
            onClick={d.toggleFocus}
          >
            <Tear value={focus.running}>{focus.running ? 'PLAY ▶' : 'STOP ■'}</Tear>
            <span className="ch-transport-time">{focus.left}</span>
          </button>
          <span className="ch-osd-sub">{focus.running ? (focus.what ? `Focus: ${focus.what}` : 'Focus timer') : 'Focus timer, 25 min'}</span>
        </div>
        <button type="button" className="ch-word" onClick={() => d.go('map')} aria-label="Waypoint, go to Map">
          <span className="ch-word-x" aria-hidden>
            WAYPOINT
          </span>
          <span className="ch-word-f">WAYPOINT</span>
        </button>
        <div className="ch-top-right">
          <button type="button" className="ch-pill" onClick={d.openSwitcher}>
            Search <kbd>⌘K</kbd>
          </button>
          <Control c={c} />
        </div>
        <nav className="ch-nav" aria-label="Pages">
          {SCREENS.map((s) => {
            const on = IN_DRAFT.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className="ch-nav-btn"
                aria-current={screen === s.id ? 'page' : undefined}
                disabled={!on}
                title={on ? undefined : 'Not in this draft'}
                onClick={() => d.go(s.id)}
              >
                {s.label}
              </button>
            )
          })}
          <span className="ch-nav-note">Grey: not in this draft</span>
        </nav>
        {screen === 'map' && (
          <div className="ch-seg ch-viewsw" role="radiogroup" aria-label="Map view">
            {['map', 'cards'].map((id) => (
              <button key={id} type="button" role="radio" aria-checked={c.values.view === id} onClick={() => c.set('view', id)}>
                {id}
              </button>
            ))}
          </div>
        )}
      </header>

      <aside className="ch-sidetag" aria-label="Clock">
        <span className="ch-sidetag-box">
          {pageLabel} · {d.view.now.weekLabel}
        </span>
        <span className="ch-sidetag-time">
          {d.view.now.dateShort} {d.view.now.time}
        </span>
      </aside>

      <main className="ch-main">
        {screen === 'map' && <MapPage d={d} view={c.values.view} />}
        {screen === 'today' && <TodayPage d={d} />}
        {screen === 'notes' && <NotesPage d={d} />}
        {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
      </main>

      <footer className="ch-foot">
        <div className="ch-osd ch-readouts">
          <span>
            MEM <Tear value={mem} className="ch-num">{mem.toFixed(1)}</Tear> GB live
          </span>
          <span>
            LOAD <Tear value={today.hours} className="ch-num">{today.hours}</Tear> h today
          </span>
          <span>
            CAP <Tear value={d.view.tokensTodayK} className="ch-num">{d.view.tokensTodayK}K</Tear> of{' '}
            <Tear value={d.state.capK} className="ch-num">{d.state.capK}K</Tear> tokens
          </span>
        </div>
        <span className="ch-status" role="status">
          <Tear value={d.state.status ?? ''}>
            {d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}
          </Tear>
        </span>
        <span className="ch-place">{d.view.now.place}</span>
        <span className="ch-stamp" aria-hidden>
          W
        </span>
      </footer>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
