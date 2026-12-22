// Cybersigil: Waypoint in the cybersigilism look. Black ground, 1 px silver hairlines, thorny mirrored sigils
// drawn from code as the only ornament (frames and dividers, never data), plain mono text inside. Chrome has no
// accent; Violet spends its one accent once per screen (the selected workspace, now, the open page).

import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/tektur/500.css'
import '@fontsource/tektur/600.css'
import './sigil.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { DensityContext } from './density'
import { Frame, Wordmark } from './frame'
import { MapPage } from './map'
import { NotesPage } from './notes'
import { DEFAULTS, type Settings } from './settings'
import type { Density } from './sigil'
import { TodayPage } from './today'

type Custom = ReturnType<typeof useCustomize<Settings>>

const THEMES = [
  { id: 'chrome', label: 'Chrome' },
  { id: 'violet', label: 'Violet' },
]
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant() {
  const i = VARIANTS.findIndex((v) => v.meta.id === 'cybersigil')
  return VARIANTS[(i + 1) % VARIANTS.length].meta
}

function Control({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const next = nextVariant()
  const theme = THEMES.find((t) => t.id === v.theme) ?? THEMES[0]
  return (
    <div className="cs-control">
      <button {...pop.triggerProps} className="cs-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="cs-pop">
          <div className="cs-pop-row">
            <span className="cs-label">Style</span>
            <a className="cs-link" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="cs-pop-row">
            <span className="cs-label">Theme</span>
            <button type="button" className="cs-btn" onClick={() => c.set('theme', THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length].id)}>
              {theme.label}
            </button>
          </div>
          <div className="cs-pop-row">
            <span className="cs-label">Thorns</span>
            <div className="cs-seg" role="radiogroup" aria-label="Thorns">
              {(['sparse', 'dense'] as const).map((id) => (
                <button key={id} type="button" role="radio" aria-checked={v.thorns === id} onClick={() => c.set('thorns', id)}>
                  {id === 'sparse' ? 'Sparse' : 'Dense'}
                </button>
              ))}
            </div>
          </div>
          <div className="cs-pop-row">
            <span className="cs-label">Grain</span>
            <button type="button" role="switch" aria-checked={v.grain} className="cs-btn" onClick={() => c.set('grain', !v.grain)}>
              {v.grain ? 'On' : 'Off'}
            </button>
          </div>
          <div className="cs-pop-row cs-pop-end">
            <button type="button" className="cs-btn" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="cs-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="cs-switcher" role="dialog" aria-label="Search">
        <Frame active label="Search">
          <input
            ref={input}
            className="cs-input"
            aria-label="Search workspaces, windows, to dos and commands"
            value={d.state.query}
            onChange={(e) => d.setQuery(e.target.value)}
          />
          <ul className="cs-sw-list" role="listbox" aria-label="Results">
            {rows.map((r) => (
              <li key={r.index} role="presentation">
                {r.head && <div className="cs-label cs-sw-head">{r.group}</div>}
                <button type="button" role="option" aria-selected={r.active} className="cs-sw-row" onClick={() => d.runRow(r.index)}>
                  <span>{r.label}</span>
                  <span className="cs-t3">{r.meta}</span>
                </button>
              </li>
            ))}
            {d.view.switcherAdd && (
              <li>
                <button type="button" className="cs-sw-row" aria-selected onClick={() => d.runRow(0)}>
                  <span>Add to do: {d.view.switcherAdd}</span>
                  <span className="cs-t3">Enter</span>
                </button>
              </li>
            )}
            {rows.length === 0 && !d.view.switcherAdd && <li className="cs-t2 cs-empty">Nothing matches.</li>}
          </ul>
        </Frame>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="cs-notin">
      <Frame label={`${label} is not in this draft`}>
        <div className="cs-pad">
          <h1 className="cs-title">{label} is not in this draft</h1>
          <p className="cs-t2">This draft covers Map, Today and Notes.</p>
          <div className="cs-row">
            {IN_DRAFT.map((s) => (
              <button key={s} type="button" className="cs-btn" onClick={() => d.go(s)}>
                {SCREENS.find((x) => x.id === s)?.label}
              </button>
            ))}
          </div>
        </div>
      </Frame>
    </div>
  )
}

export default function Cybersigil({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('cybersigil', DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  const last = d.state.log[0]
  return (
    <DensityContext.Provider value={c.values.thorns as Density}>
      <div className="cs-root" data-theme={c.values.theme} data-grain={c.values.grain || undefined} data-embed={embed || undefined}>
        <header className="cs-top">
          <Wordmark />
          <nav className="cs-nav" aria-label="Pages">
            {SCREENS.map((s) => {
              const on = IN_DRAFT.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  className="cs-nav-btn"
                  aria-current={screen === s.id ? 'page' : undefined}
                  disabled={!on}
                  title={on ? undefined : 'Not in this draft'}
                  onClick={() => d.go(s.id)}
                >
                  {s.label}
                </button>
              )
            })}
          </nav>
          <div className="cs-top-right">
            <span className="cs-t2 cs-num">
              {d.view.now.dateShort} · {d.view.now.time}
            </span>
            <button type="button" className="cs-btn" aria-pressed={focus.running} onClick={d.toggleFocus}>
              {focus.running ? `Stop focus ${focus.left}` : 'Start focus'}
            </button>
            <button type="button" className="cs-btn" onClick={d.openSwitcher}>
              Search <kbd>⌘K</kbd>
            </button>
            <Control c={c} />
          </div>
        </header>
        <main className="cs-main">
          {screen === 'map' && <MapPage d={d} />}
          {screen === 'today' && <TodayPage d={d} />}
          {screen === 'notes' && <NotesPage d={d} />}
          {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
        </main>
        <footer className="cs-foot">
          <span className="cs-t3">{d.view.now.place}</span>
          <span className="cs-t3 cs-num">{d.view.now.weekLabel}, {d.view.now.weekRange}</span>
          <span className="cs-status" role="status">
            {d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}
          </span>
          {focus.what && <span className="cs-t2">Focus on {focus.what}</span>}
          <span className="cs-t3 cs-foot-end">Other pages are not in this draft</span>
        </footer>
        {d.state.switcherOpen && <Switcher d={d} />}
      </div>
    </DensityContext.Provider>
  )
}
