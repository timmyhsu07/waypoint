// Waveform Cyber: Cyber HUD crossed with a glitch waveform. The day, the workspaces and the notes are signals cut
// into horizontal scan lines, cyan inside and magenta at the edges; everything else is a quiet mono listing.

import '@fontsource/share-tech-mono/400.css'
import './waveform.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { liveGb } from './helpers'
import { MapPage, NotesPage, TodayPage } from './pages'
import { DEFAULTS, type Settings } from './settings'
import { Live } from './Wave'

const ID = 'waveform-cyber'
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']
type Custom = ReturnType<typeof useCustomize<Settings>>

function Seg({ label, value, options, set }: { label: string; value: string; options: [string, string][]; set: (v: string) => void }) {
  return (
    <div className="wc-pop-row">
      <span>{label}</span>
      <div className="wc-seg" role="group" aria-label={label}>
        {options.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => set(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

function Control({ c }: { c: Custom }) {
  const pop = usePopover()
  const v = c.values
  const next = VARIANTS[(VARIANTS.findIndex((x) => x.meta.id === ID) + 1) % VARIANTS.length].meta
  return (
    <div className="wc-control">
      <button {...pop.triggerProps} className="wc-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="wc-pop">
          <div className="wc-pop-row">
            <span>Style</span>
            <a className="wc-link" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="wc-pop-row">
            <span>Theme</span>
            <button type="button" className="wc-btn" onClick={() => c.set('theme', v.theme === 'signal' ? 'tape' : 'signal')}>
              {v.theme === 'signal' ? 'Signal' : 'Tape'}
            </button>
          </div>
          <Seg label="Scan lines" value={v.lines} options={[['fine', 'Fine'], ['coarse', 'Coarse']]} set={(x) => c.set('lines', x)} />
          <Seg label="Smear" value={v.smear} options={[['long', 'Long'], ['short', 'Short']]} set={(x) => c.set('smear', x)} />
          <Seg label="Glow" value={v.glow ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]} set={(x) => c.set('glow', x === 'on')} />
          <div className="wc-pop-row">
            <span />
            <button type="button" className="wc-btn" disabled={c.isDefault} onClick={c.reset}>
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
  const add = d.view.switcherAdd
  return (
    <div className="wc-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="wc-switcher" role="dialog" aria-label="Search">
        <input ref={input} className="wc-input" aria-label="Search workspaces, windows, to dos and commands" value={d.state.query} onChange={(e) => d.setQuery(e.target.value)} />
        <div className="wc-sw-list">
          {rows.map((r) => (
            <div key={r.index}>
              {r.head && <h2>{r.group}</h2>}
              <button type="button" className="wc-sw-row" data-on={r.active || undefined} onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="wc-dim">{r.meta}</span>
              </button>
            </div>
          ))}
          {add && (
            <button type="button" className="wc-sw-row" data-on onClick={() => d.runRow(0)}>
              Add to do: {add}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function WaveformCyber({ initialScreen }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize(ID, DEFAULTS)
  const { state: s, view } = d
  const f = view.focus
  const last = s.log[0]
  const mem = view.workspaces.reduce((n, w) => n + liveGb(w.windows), 0).toFixed(2)
  const covered = IN_DRAFT.includes(s.screen)
  const others = SCREENS.filter((x) => !IN_DRAFT.includes(x.id)).map((x) => x.label)
  return (
    <div className="wc-root" data-theme={c.values.theme} data-glow={c.values.glow || undefined}>
      <header className="wc-top">
        <span className="wc-word">WAYPOINT</span>
        <nav className="wc-nav" aria-label="Pages">
          {IN_DRAFT.map((id) => (
            <button key={id} type="button" aria-current={s.screen === id ? 'page' : undefined} onClick={() => d.go(id)}>
              {SCREENS.find((x) => x.id === id)?.label}
            </button>
          ))}
        </nav>
        <button type="button" className="wc-transport" data-run={f.running || undefined} aria-label={f.running ? `Stop focus timer, ${f.left} left` : 'Start 25 minute focus timer'} onClick={d.toggleFocus}>
          <Live value={f.running}>{f.running ? '■ Stop' : '▶ Play'}</Live>
          <span className="wc-count">{f.left}</span>
          <span className="wc-what">{f.what ?? 'Focus timer'}</span>
        </button>
        <button type="button" className="wc-btn" onClick={d.openSwitcher}>
          Search ⌘K
        </button>
        <Control c={c} />
      </header>
      <main className="wc-main">
        {s.screen === 'map' && <MapPage d={d} look={c.values} />}
        {s.screen === 'today' && <TodayPage d={d} look={c.values} />}
        {s.screen === 'notes' && <NotesPage d={d} look={c.values} />}
        {!covered && (
          <div className="wc-out">
            <h1>{SCREENS.find((x) => x.id === s.screen)?.label} is not in this draft</h1>
            <button type="button" className="wc-btn" onClick={() => d.go('map')}>
              Open Map
            </button>
          </div>
        )}
      </main>
      <aside className="wc-tag">
        <span>{s.screen === 'notes' ? view.now.dateShort : view.now.weekLabel}</span>
        <span>{s.screen === 'notes' ? view.now.time : view.now.weekRange}</span>
      </aside>
      <footer className="wc-foot">
        <span>
          Memory <Live value={mem}>{mem}</Live> GB
        </span>
        <span>
          Tokens <Live value={view.tokensTodayK}>{view.tokensTodayK}K</Live> of {s.capK}K
        </span>
        <span role="status" className="wc-status">
          {s.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}
        </span>
        <span className="wc-dim">Not in this draft: {others.join(', ')}</span>
      </footer>
      {s.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
