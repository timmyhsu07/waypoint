// Topo survey: Waypoint drawn as a precise survey sheet. Thin rules, grid ticks with real coordinates, a legend,
// elevation numbers on index contours, and one accent used only for what needs action. Motion only on change.
// Map is a plan of the workspaces as hills (height = memory of live windows), Today a measured cross-section
// of the day, Notes a field book with links in the sheet margin.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './survey.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import { NOW } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { MapPage } from './map'
import { NotesPage } from './notes'
import { TodayPage } from './today'
import { DEFAULTS, type Settings } from './settings'

type Custom = ReturnType<typeof useCustomize<Settings>>

const THEMES = [
  { id: 'survey', label: 'Survey white' },
  { id: 'blueprint', label: 'Blueprint' },
]
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === 'topo-survey')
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
    <div className="ts-control">
      <button {...pop.triggerProps} className="ts-btn ts-btn-quiet">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="ts-pop">
          <div className="ts-pop-row">
            <span className="ts-k">Style</span>
            <a className="ts-link" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="ts-pop-row">
            <span className="ts-k">Theme</span>
            <button type="button" className="ts-btn" onClick={cycle}>
              {theme.label}
            </button>
          </div>
          <div className="ts-pop-row">
            <span className="ts-k">Contours</span>
            <div className="ts-seg" role="radiogroup" aria-label="Contour interval">
              {[
                ['fine', '0.1 GB'],
                ['coarse', '0.25 GB'],
              ].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={v.interval === id} onClick={() => c.set('interval', id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="ts-pop-row">
            <span className="ts-k">Grid</span>
            <button type="button" role="switch" aria-checked={v.grid} className="ts-btn" onClick={() => c.set('grid', !v.grid)}>
              {v.grid ? 'Shown' : 'Hidden'}
            </button>
          </div>
          <div className="ts-pop-row ts-pop-end">
            <button type="button" className="ts-btn ts-btn-quiet" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="ts-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="ts-switcher" role="dialog" aria-label="Search">
        <input
          ref={input}
          className="ts-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="ts-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="ts-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="ts-sw-row" onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="ts-mono-s">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="ts-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="ts-mono-s">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="ts-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="ts-notin">
      <h1 className="ts-h1">{label} is not in this draft</h1>
      <p className="ts-p2">This draft covers Map, Today and Notes.</p>
      <div className="ts-row">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="ts-btn" onClick={() => d.go(s)}>
            {SCREENS.find((x) => x.id === s)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function TopoSurvey({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('topo-survey', DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  return (
    <div className="ts-root" data-theme={c.values.theme} data-embed={embed || undefined}>
      <header className="ts-top">
        <div className="ts-mark">
          <span className="ts-word">Waypoint</span>
          <span className="ts-label">Survey</span>
        </div>
        <nav className="ts-nav" aria-label="Pages">
          {SCREENS.map((s) => {
            const on = IN_DRAFT.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className="ts-nav-btn"
                aria-current={screen === s.id ? 'page' : undefined}
                disabled={!on}
                title={on ? undefined : 'Not in this draft'}
                onClick={() => d.go(s.id)}
              >
                {s.label}
              </button>
            )
          })}
          <span className="ts-label ts-nav-note">Others not in this draft</span>
        </nav>
        <div className="ts-top-right">
          <span className="ts-label">
            {NOW.dateShort} · {NOW.time}
          </span>
          <button type="button" className={`ts-btn${focus.running ? ' ts-btn-on' : ''}`} onClick={d.toggleFocus}>
            {focus.running ? `Stop focus ${focus.left}` : 'Start focus'}
          </button>
          <button type="button" className="ts-btn" onClick={d.openSwitcher}>
            Search <kbd>⌘K</kbd>
          </button>
          <Control c={c} />
        </div>
      </header>
      <main className="ts-main">
        {screen === 'map' && <MapPage d={d} settings={c.values} />}
        {screen === 'today' && <TodayPage d={d} />}
        {screen === 'notes' && <NotesPage d={d} />}
        {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
      </main>
      <footer className="ts-foot">
        <span className="ts-label">{NOW.place}</span>
        <span className="ts-label">{NOW.coords}</span>
        <span className="ts-status" role="status">
          {d.state.status ?? `${d.state.log[0]?.time ?? ''} ${d.state.log[0]?.verb ?? ''} ${d.state.log[0]?.what ?? ''}`}
        </span>
        {focus.what && <span className="ts-label">Focus on {focus.what}</span>}
      </footer>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
