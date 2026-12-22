// Cyber wave: the Cyber HUD's cards, tags and tape transport as a rack of monitors. Every screen in a frame shows
// a real signal: windows by memory, the day by its events, a note by its sections, the last 14 days by tokens.
// The focus and music traces move only while they run; a value that changes gets a 150 ms tape tear.

import '@fontsource/tektur/500.css'
import '@fontsource/tektur/700.css'
import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/vt323/400.css'
import '@fontsource/jetbrains-mono/400.css'
import './wave.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { FOCUS_S, SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { liveMem } from './helpers'
import { MapPage, NotesPage, TodayPage } from './pages'
import { LookContext } from './look'
import { Scope } from './Scope'
import { DEFAULTS, type Settings } from './settings'
import { Tear } from './tear'

type Custom = ReturnType<typeof useCustomize<Settings>>

const THEMES = [
  { id: 'signal', label: 'Signal' },
  { id: 'glow', label: 'Glow' },
  { id: 'amber', label: 'Amber' },
]
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === 'cyber-wave')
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
    <div className="cw-control">
      <button {...pop.triggerProps} className="cw-pill">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="cw-pop">
          <div className="cw-pop-row">
            <span className="cw-k">Style</span>
            <a className="cw-a" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="cw-pop-row">
            <span className="cw-k">Theme</span>
            <button type="button" className="cw-pill" onClick={cycle}>
              {theme.label}
            </button>
          </div>
          <div className="cw-pop-row">
            <span className="cw-k">Traces</span>
            <div className="cw-seg" role="radiogroup" aria-label="Traces">
              {[
                ['filled', 'Filled'],
                ['line', 'Line'],
              ].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={v.trace === id} onClick={() => c.set('trace', id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="cw-pop-row">
            <span className="cw-k">Scanlines</span>
            <button type="button" role="switch" aria-checked={v.scanlines} className="cw-pill" onClick={() => c.set('scanlines', !v.scanlines)}>
              {v.scanlines ? 'On' : 'Off'}
            </button>
          </div>
          <div className="cw-pop-row">
            <span className="cw-k">Bloom</span>
            <div className="cw-seg" role="radiogroup" aria-label="Bloom">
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
          <div className="cw-pop-row cw-pop-end">
            <button type="button" className="cw-pill" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="cw-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="cw-switcher" role="dialog" aria-label="Search">
        <input
          ref={input}
          className="cw-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="cw-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="cw-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="cw-sw-row" onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="cw-dim">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="cw-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="cw-dim">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="cw-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="cw-notin">
      <h1 className="cw-h1">{label} is not in this draft</h1>
      <p>This draft covers Map, Today and Notes.</p>
      <div className="cw-row">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="cw-pill" onClick={() => d.go(s)}>
            {SCREENS.find((x) => x.id === s)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const FOCUS_TRACE = [{ from: 0, to: 1, amp: 0.9, seed: 71 }]
const OUT = SCREENS.filter((s) => !IN_DRAFT.includes(s.id))
  .map((s) => s.label)
  .join(', ')

function Transport({ d }: { d: Demo }) {
  const f = d.view.focus
  return (
    <div className="cw-transport" data-running={f.running || undefined}>
      <button type="button" aria-label={f.running ? `Stop focus timer, ${f.left} left` : 'Start 25 minute focus timer'} onClick={d.toggleFocus}>
        <Tear value={f.running}>{f.running ? '■ Stop' : '▶ Start'}</Tear>
        <span className="cw-transport-time">{f.left}</span>
      </button>
      <Scope bursts={f.running ? FOCUS_TRACE : []} quietAfter={1 - d.state.focus.leftS / FOCUS_S} running={f.running} />
      <span className="cw-transport-what">{f.what ?? 'Focus timer'}</span>
    </div>
  )
}

export default function CyberWave({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('cyber-wave', DEFAULTS)
  const v = c.values
  const screen = d.state.screen
  const mem = liveMem(d.view.workspaces.flatMap((w) => w.windows))
  const last = d.state.log[0]
  const days = d.view.tokens14d
  const top = Math.max(...days)
  return (
    <LookContext value={v}>
      <div className="cw-root" data-theme={v.theme} data-scan={v.scanlines || undefined} data-bloom={v.bloom} data-embed={embed || undefined}>
        <header className="cw-top">
          <Transport d={d} />
          <button type="button" className="cw-word" onClick={() => d.go('map')} aria-label="Waypoint, go to Map">
            <span className="cw-word-x" aria-hidden>
              WAYPOINT
            </span>
            <span className="cw-word-f">WAYPOINT</span>
          </button>
          <div className="cw-top-right">
            <button type="button" className="cw-pill" onClick={d.openSwitcher}>
              Search <kbd>⌘K</kbd>
            </button>
            <Control c={c} />
          </div>
          <nav className="cw-nav" aria-label="Pages">
            {SCREENS.filter((s) => IN_DRAFT.includes(s.id)).map((s) => (
              <button key={s.id} type="button" aria-current={screen === s.id ? 'page' : undefined} onClick={() => d.go(s.id)}>
                {s.label}
              </button>
            ))}
          </nav>
        </header>

        <aside className="cw-sidetag" aria-label="Week">
          <span className="cw-sidetag-box">{d.view.now.weekLabel}</span>
          <span>{d.view.now.weekRange}</span>
        </aside>

        <main className="cw-main">
          {screen === 'map' && <MapPage d={d} />}
          {screen === 'today' && <TodayPage d={d} />}
          {screen === 'notes' && <NotesPage d={d} />}
          {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
        </main>

        <footer className="cw-foot">
          <span>
            Memory <Tear value={mem} className="cw-num">{mem.toFixed(2)}</Tear> GB
          </span>
          <span className="cw-foot-tokens">
            Tokens <span className="cw-num">{d.view.tokensTodayK}K</span> of <Tear value={d.state.capK} className="cw-num">{d.state.capK}K</Tear>
            <Scope className="cw-foot-scope" bursts={days.map((k, i) => ({ from: (i + 0.06) / days.length, to: (i + 0.94) / days.length, amp: k / top, seed: i + 5 }))} />
            {days.length} days
          </span>
          <span className="cw-status" role="status">
            <Tear value={d.state.status ?? ''}>{d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}</Tear>
          </span>
          <span className="cw-out">Not in this draft: {OUT}</span>
        </footer>
        {d.state.switcherOpen && <Switcher d={d} />}
      </div>
    </LookContext>
  )
}
