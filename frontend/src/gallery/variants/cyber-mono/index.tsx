// Cyber mono: the first Cyber HUD as a monochrome broadcast console. The HUD gives the layout (transport, extruded
// wordmark, thin rounded frames, vertical tags, day tape, bottom readouts); the live app's Mono gives the ink:
// inverted bars with scan lines, dither, pixel numerals, numbered heads on hairlines. Hue carries nothing but red,
// for now and urgent. Frames are rounded like the tube, everything printed on them is square.

import '@fontsource/tektur/500.css'
import '@fontsource/tektur/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import '@fontsource/vt323/400.css'
import './mono.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { liveMem, wordPaths } from './helpers'
import { MapPage } from './map'
import { NotesPage } from './notes'
import { DEFAULTS, THEMES, type Settings } from './settings'
import { Tear } from './tear'
import { TodayPage } from './today'

type Custom = ReturnType<typeof useCustomize<Settings>>

const IN_DRAFT: Screen[] = ['map', 'today', 'notes']
const WORD = wordPaths('WAYPOINT')

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === 'cyber-mono')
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
    <div className="cm-control">
      <button {...pop.triggerProps} className="cm-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="cm-pop">
          <div className="cm-pop-row">
            <span className="cm-k">Style</span>
            <a className="cm-a" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Theme</span>
            <button type="button" className="cm-btn" onClick={cycle}>
              {theme.label}
            </button>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Scan lines</span>
            <button type="button" role="switch" aria-checked={v.scanlines} className="cm-btn" onClick={() => c.set('scanlines', !v.scanlines)}>
              {v.scanlines ? 'On' : 'Off'}
            </button>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Glow</span>
            <div className="cm-seg" role="radiogroup" aria-label="Glow">
              {[
                ['full', 'Full'],
                ['soft', 'Soft'],
                ['off', 'Off'],
              ].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={v.glow === id} onClick={() => c.set('glow', id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="cm-pop-row">
            <span className="cm-k">Map boxes</span>
            <button type="button" className="cm-btn" disabled={v.places === ''} onClick={() => c.set('places', '')}>
              {v.places === '' ? 'In place' : 'Put back'}
            </button>
          </div>
          <div className="cm-pop-row cm-pop-end">
            <button type="button" className="cm-btn" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="cm-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="cm-switcher" role="dialog" aria-label="Search">
        <input
          ref={input}
          className="cm-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="cm-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="cm-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="cm-sw-row" onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="cm-soft">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="cm-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="cm-soft">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="cm-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="cm-notin">
      <h1 className="cm-h1">{label} is not in this draft</h1>
      <p>This draft covers Map, Today and Notes.</p>
      <div className="cm-row">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="cm-btn" onClick={() => d.go(s)}>
            {SCREENS.find((x) => x.id === s)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function CyberMono({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('cyber-mono', DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  const mem = liveMem(d.view.workspaces.flatMap((w) => w.windows))
  const now = d.view.now
  const last = d.state.log[0]
  const theme = THEMES.find((t) => t.id === c.values.theme) ?? THEMES[0]
  return (
    <div
      className="cm-root"
      data-theme={theme.id}
      data-scan={c.values.scanlines || undefined}
      data-glow={c.values.glow}
      data-embed={embed || undefined}
    >
      <header className="cm-top">
        <button
          type="button"
          className="cm-transport"
          data-on={focus.running || undefined}
          aria-label={focus.running ? `Stop focus timer, ${focus.left} left` : 'Start 25 minute focus timer'}
          onClick={d.toggleFocus}
        >
          <span className="cm-transport-key">
            <Tear value={focus.running}>{focus.running ? 'Stop ■' : 'Start ▶'}</Tear>
          </span>
          <span className="cm-transport-time">{focus.left}</span>
          <span className="cm-transport-what">{focus.running && focus.what ? focus.what : 'Focus timer'}</span>
        </button>
        <button type="button" className="cm-word" onClick={() => d.go('map')} aria-label="Waypoint, go to Map">
          <svg width={WORD.w * 2} height={WORD.h * 2} viewBox={`0 0 ${WORD.w} ${WORD.h}`} shapeRendering="crispEdges" aria-hidden>
            <path className="cm-word-back" d={WORD.back} />
            <path className="cm-word-face" d={WORD.face} />
          </svg>
        </button>
        <div className="cm-top-right">
          <button type="button" className="cm-btn" onClick={d.openSwitcher}>
            Search <kbd>⌘K</kbd>
          </button>
          <Control c={c} />
        </div>
        <nav className="cm-nav" aria-label="Pages">
          {SCREENS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={screen === s.id ? 'page' : undefined}
              disabled={!IN_DRAFT.includes(s.id)}
              onClick={() => d.go(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      <aside className="cm-sidetag" aria-label="This week">
        <span className="cm-sidetag-box">{now.weekLabel}</span>
        <span>{now.weekRange}</span>
        <i aria-hidden />
        <span>{now.place}</span>
      </aside>

      <main className="cm-main">
        {screen === 'map' && <MapPage d={d} ink={theme.ink} places={c.values.places} setPlaces={(text) => c.set('places', text)} />}
        {screen === 'today' && <TodayPage d={d} />}
        {screen === 'notes' && <NotesPage d={d} />}
        {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
      </main>

      <footer className="cm-foot">
        <span className="cm-time">
          Time <span className="cm-px">{now.time}</span>
        </span>
        <span>
          Memory <Tear value={mem} className="cm-px">{mem.toFixed(1)}</Tear> GB open
        </span>
        <span>
          Tokens <span className="cm-px">{d.view.tokensTodayK}K</span> of {d.state.capK}K today
        </span>
        <span className="cm-status" role="status">
          <Tear value={d.state.status ?? ''}>{d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}</Tear>
        </span>
        <span className="cm-note">Dim pages are not in this draft</span>
      </footer>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
