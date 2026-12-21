// Topo drift: a contour land that is alive with the day. Minimal chrome over the ground, one focal point per
// page: the Map's rises (workspaces as tall as their live memory, to dos as small peaks around them, Today at
// the calm center), Today's ridge of hours, and a quiet Notes page over its workspace's faint contour.

import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import './drift.css'

import { useEffect, useRef, type CSSProperties } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { MapPage } from './MapPage'
import { NotesPage } from './NotesPage'
import { TodayPage } from './TodayPage'
import { PALETTES, THEME_IDS, cssVars, type ThemeId } from './palette'

const ID = 'topo-drift'
const DEFAULTS = { theme: 'alpine', drift: true, lines: 'fine' }
export type Opts = { drift: boolean; fine: boolean }

const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === ID)
  const n = VARIANTS[(i + 1) % VARIANTS.length].meta
  return { id: n.id, name: n.name }
}

type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

function Customize({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const theme = (THEME_IDS.includes(v.theme as ThemeId) ? v.theme : 'alpine') as ThemeId
  const next = nextVariant()
  const otherTheme = THEME_IDS[(THEME_IDS.indexOf(theme) + 1) % THEME_IDS.length]
  return (
    <div className="td-custom">
      <button {...pop.triggerProps} className="td-btn td-btn-quiet">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="td-pop">
          <div className="td-pop-row">
            <span className="td-label">Style</span>
            <a className="td-link" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="td-pop-row">
            <span className="td-label">Theme</span>
            <button type="button" className="td-chip" onClick={() => c.set('theme', otherTheme)}>
              {PALETTES[theme].name}
            </button>
          </div>
          <div className="td-pop-row">
            <span className="td-label">Drift</span>
            <button type="button" className="td-chip" aria-pressed={v.drift} onClick={() => c.set('drift', !v.drift)}>
              {v.drift ? 'On' : 'Off'}
            </button>
          </div>
          <div className="td-pop-row">
            <span className="td-label">Lines</span>
            <button type="button" className="td-chip" onClick={() => c.set('lines', v.lines === 'fine' ? 'open' : 'fine')}>
              {v.lines === 'fine' ? 'Fine' : 'Open'}
            </button>
          </div>
          <div className="td-pop-row td-pop-end">
            <button type="button" className="td-btn td-btn-quiet" onClick={c.reset} disabled={c.isDefault}>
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
    <div className="td-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="td-switcher" role="dialog" aria-label="Search">
        <label className="td-label" htmlFor="td-q">
          Search
        </label>
        <input
          id="td-q"
          ref={input}
          className="td-input"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <ul className="td-rows" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={`${r.group}:${r.label}`} role="presentation">
              {r.head && <div className="td-group">{r.group}</div>}
              <button
                type="button"
                role="option"
                aria-selected={r.active}
                className={`td-row${r.active ? ' is-active' : ''}`}
                onClick={() => d.runRow(r.index)}
              >
                <span>{r.label}</span>
                <span className="td-meta">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li role="presentation">
              <button type="button" role="option" aria-selected className="td-row is-active" onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d }: { d: Demo }) {
  const name = SCREENS.find((s) => s.id === d.state.screen)?.label ?? 'This page'
  return (
    <div className="td-page td-absent">
      <h1 className="td-h1">{name} is not in this draft</h1>
      <p className="td-quiet">This draft has the Map, Today and Notes.</p>
      <div className="td-absent-go">
        {IN_DRAFT.map((id) => (
          <button key={id} type="button" className="td-btn" onClick={() => d.go(id)}>
            {SCREENS.find((s) => s.id === id)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function forcedTheme(): ThemeId | null {
  try {
    const t = new URLSearchParams(window.location.search).get('tdtheme')
    return t === 'night' || t === 'alpine' ? t : null
  } catch {
    return null
  }
}

export default function Variant({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize(ID, DEFAULTS)
  const themeId = forcedTheme() ?? ((THEME_IDS.includes(c.values.theme as ThemeId) ? c.values.theme : 'alpine') as ThemeId)
  const p = PALETTES[themeId]
  const opts: Opts = { drift: c.values.drift, fine: c.values.lines === 'fine' }
  const screen = d.state.screen
  const vars = cssVars(p) as CSSProperties

  return (
    <div className={`v-topo-drift${embed ? ' is-embed' : ''}`} style={vars} data-theme={p.id} data-screen={screen}>
      <header className="td-top">
        <button type="button" className="td-word" onClick={() => d.go('map')}>
          Waypoint
        </button>
        <nav className="td-nav" aria-label="Pages">
          {SCREENS.filter((s) => IN_DRAFT.includes(s.id)).map((s) => (
            <button
              key={s.id}
              type="button"
              className="td-tab"
              aria-current={screen === s.id ? 'page' : undefined}
              onClick={() => d.go(s.id)}
            >
              {s.label}
            </button>
          ))}
          <span className="td-off" aria-label="Not in this draft">
            <span className="td-off-word">Not in this draft:</span>
            {SCREENS.filter((s) => !IN_DRAFT.includes(s.id)).map((s) => (
              <button key={s.id} type="button" className="td-tab" disabled>
                {s.label}
              </button>
            ))}
          </span>
        </nav>
        <div className="td-tools">
          <button type="button" className="td-btn td-btn-quiet" onClick={d.openSwitcher}>
            Search <kbd>Ctrl K</kbd>
          </button>
          <button type="button" className={`td-btn${d.view.focus.running ? ' is-on' : ''}`} onClick={d.toggleFocus} aria-pressed={d.view.focus.running}>
            {d.view.focus.running ? `Focus ${d.view.focus.left}` : 'Start focus'}
          </button>
          <Customize c={c} />
        </div>
      </header>
      <main className="td-main">
        {screen === 'map' && <MapPage d={d} p={p} opts={opts} />}
        {screen === 'today' && <TodayPage d={d} p={p} opts={opts} />}
        {screen === 'notes' && <NotesPage d={d} p={p} opts={opts} />}
        {!IN_DRAFT.includes(screen) && <NotInDraft d={d} />}
      </main>
      <footer className="td-foot" role="status">
        {d.state.status ?? `${d.state.log[0].verb} ${d.state.log[0].what}, ${d.state.log[0].time}`}
      </footer>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
