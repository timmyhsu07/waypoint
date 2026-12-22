// Contour-cyber: Contour's line work and Abstract's white-on-black restraint carry the page; cyber-hud adds only
// readouts (the focus timer, memory, today's load, the token cap, the height under the pointer) in one neon accent
// with a pale bloom, shown on live values only. One hairline outline with a vertical label marks each page's
// focal block. No scanlines, no loops: a readout blooms once when its value changes.

import '@fontsource/geist/300.css'
import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource/vt323/400.css'
import './cc.css'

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
import { Readout } from './pulse'
import { DEFAULTS, type Settings } from './settings'

type Custom = ReturnType<typeof useCustomize<Settings>>

const ID = 'contour-cyber'
const THEMES = [
  { id: 'neon', label: 'Neon' },
  { id: 'signal', label: 'Signal' },
]
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === ID)
  const n = VARIANTS[(i + 1) % VARIANTS.length].meta
  return { id: n.id, name: n.name }
}

function Seg({ label, value, options, onPick }: { label: string; value: string; options: [string, string][]; onPick: (v: string) => void }) {
  return (
    <div className="cc-seg" role="radiogroup" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onPick(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Control({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const next = nextVariant()
  const theme = THEMES.find((t) => t.id === v.theme) ?? THEMES[0]
  return (
    <div className="cc-control">
      <button {...pop.triggerProps} className="cc-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="cc-pop">
          <div className="cc-pop-row">
            <span className="cc-label">Style</span>
            <a className="cc-a" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="cc-pop-row">
            <span className="cc-label">Theme</span>
            <button type="button" className="cc-btn" onClick={() => c.set('theme', THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length].id)}>
              {theme.label}
            </button>
          </div>
          <div className="cc-pop-row">
            <span className="cc-label">Glow</span>
            <Seg label="Glow" value={v.glow} options={[['full', 'Full'], ['soft', 'Soft'], ['off', 'Off']]} onPick={(x) => c.set('glow', x)} />
          </div>
          <div className="cc-pop-row">
            <span className="cc-label">Lines</span>
            <Seg label="Contour lines" value={v.density} options={[['fine', 'Fine'], ['standard', 'Standard'], ['sparse', 'Sparse']]} onPick={(x) => c.set('density', x)} />
          </div>
          <div className="cc-pop-row cc-pop-end">
            <button type="button" className="cc-btn" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="cc-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="cc-switcher" role="dialog" aria-label="Search">
        <input
          ref={input}
          className="cc-input cc-sw-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="cc-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="cc-label cc-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="cc-sw-row" onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="cc-dim">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="cc-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="cc-dim">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="cc-dim cc-sw-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="cc-notin">
      <h1 className="cc-h1">{label} is not in this draft</h1>
      <p>This draft covers Map, Today and Notes.</p>
      <div className="cc-row">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="cc-btn" onClick={() => d.go(s)}>
            {SCREENS.find((x) => x.id === s)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function ContourCyber({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize(ID, DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  const mem = liveMem(d.view.workspaces.flatMap((w) => w.windows))
  const today = d.view.weekLoad[0]
  const pageLabel = SCREENS.find((s) => s.id === screen)?.label ?? ''
  const last = d.state.log[0]
  const now = d.view.now
  return (
    <div className="cc-root" data-theme={c.values.theme} data-glow={c.values.glow} data-embed={embed || undefined}>
      <header className="cc-top">
        <div className="cc-brand">
          <button type="button" className="cc-word" onClick={() => d.go('map')}>
            Waypoint
          </button>
          <span className="cc-page-name">{pageLabel}</span>
        </div>
        <nav className="cc-nav" aria-label="Pages">
          {SCREENS.map((s, i) => {
            const on = IN_DRAFT.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className="cc-nav-btn"
                aria-current={screen === s.id ? 'page' : undefined}
                disabled={!on}
                aria-label={on ? s.label : `${s.label}, not in this draft`}
                onClick={() => d.go(s.id)}
              >
                <span className="cc-nav-label">{s.label}</span>
                <span className="cc-nav-tick" aria-hidden />
                <span className="cc-nav-n" aria-hidden>
                  {i + 1}
                </span>
              </button>
            )
          })}
        </nav>
        <div className="cc-top-right">
          <button
            type="button"
            className={`cc-timer${focus.running ? ' cc-live' : ''}`}
            aria-label={focus.running ? `Stop focus timer, ${focus.left} left` : 'Start 25 minute focus timer'}
            onClick={d.toggleFocus}
          >
            <span className="cc-timer-state">{focus.running ? 'Focus ▶' : 'Start focus'}</span>
            {focus.running ? (
              <span className="cc-ro cc-timer-time">{focus.left}</span>
            ) : (
              <span className="cc-timer-time">{focus.left}</span>
            )}
          </button>
          <button type="button" className="cc-btn" onClick={d.openSwitcher}>
            Search <kbd>⌘K</kbd>
          </button>
          <Control c={c} />
        </div>
        {focus.running && focus.what && <div className="cc-timer-what">On: {focus.what}</div>}
      </header>

      <main className="cc-main">
        {screen === 'map' && <MapPage d={d} density={c.values.density} />}
        {screen === 'today' && <TodayPage d={d} />}
        {screen === 'notes' && <NotesPage d={d} />}
        {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
      </main>

      <footer className="cc-foot">
        <div className="cc-where">
          <span>{now.place}</span>
          <span className="cc-dim">{now.coords}</span>
          <span className="cc-dim">
            {now.dateShort}, {now.time}
          </span>
        </div>
        <span className="cc-status" role="status">
          {d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}
        </span>
        <div className="cc-readouts" aria-label="Readouts">
          <span className="cc-ro-cell">
            <span className="cc-label">Memory</span>
            <Readout value={mem}>{mem.toFixed(2)}</Readout>
            <span className="cc-unit">GB live</span>
          </span>
          <span className="cc-ro-cell">
            <span className="cc-label">Load</span>
            <Readout value={today.hours}>{today.hours}</Readout>
            <span className="cc-unit">h today</span>
          </span>
          <span className="cc-ro-cell">
            <span className="cc-label">Token cap</span>
            <button type="button" className="cc-mini" aria-label="Lower the daily token cap by 10K" onClick={d.capDown}>
              −
            </button>
            <Readout value={d.state.capK}>{d.state.capK}K</Readout>
            <button type="button" className="cc-mini" aria-label="Raise the daily token cap by 10K" onClick={d.capUp}>
              +
            </button>
          </span>
        </div>
      </footer>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
