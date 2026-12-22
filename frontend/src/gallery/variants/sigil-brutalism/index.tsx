// Sigil brutalism: the purple brutalist poster grid (hard rules, heavy caps, a band carrying the page name set
// vertically, zero padded real counts, one yellow focal block per page) with cybersigil frames as its only
// ornament: a thorned yellow hairline around the focal block and around the wordmark, nothing else decorative.

import '@fontsource/tektur/700.css'
import '@fontsource/tektur/900.css'
import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/jetbrains-mono/500.css'
import './sb.css'

import { useEffect, useRef } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { DensityContext } from './density'
import { Wordmark } from './frame'
import { MapPage } from './map'
import { NotesPage } from './notes'
import { DEFAULTS, type Settings } from './settings'
import { TodayPage } from './today'
import { bandSize, pad } from './util'

type Custom = ReturnType<typeof useCustomize<Settings>>

const ID = 'sigil-brutalism'
const THEMES = [
  { id: 'purple', label: 'Purple' },
  { id: 'black', label: 'Black' },
]
const IN_DRAFT: Screen[] = ['map', 'today', 'notes']

function nextVariant(): { id: string; name: string } {
  const i = VARIANTS.findIndex((v) => v.meta.id === ID)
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
    <div className="sb-control">
      <button {...pop.triggerProps} className="sb-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="sb-pop">
          <div className="sb-pop-row">
            <span className="sb-k">Style</span>
            <a className="sb-link" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="sb-pop-row">
            <span className="sb-k">Theme</span>
            <button type="button" className="sb-btn" onClick={cycle}>
              {theme.label}
            </button>
          </div>
          <div className="sb-pop-row">
            <span className="sb-k">Thorns</span>
            <div className="sb-seg" role="radiogroup" aria-label="Thorns">
              {[
                ['sparse', 'Sparse'],
                ['dense', 'Dense'],
              ].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={v.thorns === id} onClick={() => c.set('thorns', id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="sb-pop-row">
            <span className="sb-k">Rows</span>
            <div className="sb-seg" role="radiogroup" aria-label="Row height">
              {[
                ['tight', 'Tight'],
                ['loose', 'Loose'],
              ].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={v.rows === id} onClick={() => c.set('rows', id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="sb-pop-row sb-pop-end">
            <button type="button" className="sb-btn" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="sb-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="sb-switcher" role="dialog" aria-label="Search">
        <div className="sb-sw-top">
          <span className="sb-display sb-sw-title">Search</span>
          <span className="sb-mono sb-dim">{pad(rows.length)} found</span>
        </div>
        <input
          ref={input}
          className="sb-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="sb-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="sb-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="sb-sw-row" onClick={() => d.runRow(r.index)}>
                <span className="sb-mono sb-dim">{pad(r.index + 1)}</span>
                <span>{r.label}</span>
                <span className="sb-dim">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="sb-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span className="sb-mono">+</span>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="sb-dim">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="sb-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="sb-notin">
      <h1 className="sb-display sb-notin-h">{label} is not in this draft</h1>
      <p>This draft covers Map, Today and Notes.</p>
      <div className="sb-row-gap">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="sb-btn" onClick={() => d.go(s)}>
            {SCREENS.find((x) => x.id === s)?.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Two counts that belong to the page shown (the Map's strip already has the totals). */
function bandStats(d: Demo, screen: Screen): [string, string][] {
  const v = d.view
  if (screen === 'map') {
    const w = v.workspace
    return [
      ['Workspace', `${pad(d.state.wsIndex + 1, 2)}/${pad(v.workspaces.length, 2)}`],
      ['Live here', `${pad(w.live)}/${pad(w.windows.length)}`],
    ]
  }
  if (screen === 'today') {
    const events = v.week.events.filter((e) => e.day === 0)
    return [
      ['Events today', pad(events.length)],
      ['Due today', pad(v.todos.filter((t) => !t.done && t.when === 'Today').length)],
    ]
  }
  if (screen === 'notes') {
    const i = v.notes.findIndex((n) => n.id === v.note.id)
    return [
      ['Page', `${pad(i + 1)}/${pad(v.notes.length)}`],
      ['Words', pad(v.notePanels.stats.words)],
    ]
  }
  return []
}

/** The yellow band: the page name set vertically, real counts in ruled cells, this week's to dos as a grid. */
function Band({ d, screen }: { d: Demo; screen: Screen }) {
  const word = (SCREENS.find((s) => s.id === screen)?.label ?? screen).toUpperCase()
  const dc = d.view.doneCount
  const now = d.view.now
  const stats = bandStats(d, screen)
  return (
    <aside className="sb-band" aria-label="Page">
      <h1 className="sb-band-word" style={{ fontSize: bandSize(word, 600) }}>
        {word}
      </h1>
      <div className="sb-band-foot">
        {stats.length > 0 && (
          <div className="sb-band-cells">
            {stats.map(([k, n]) => (
              <div key={k} className="sb-band-cell">
                <span className="sb-mono">{n}</span>
                <span className="sb-band-k">{k}</span>
              </div>
            ))}
          </div>
        )}
        <div className="sb-band-grid" role="img" aria-label={`To dos: ${dc.done} of ${dc.total} done`}>
          {d.view.todos.map((t) => (
            <span key={t.id} className={t.done ? 'sb-gc sb-gc-on' : 'sb-gc'} title={t.text} />
          ))}
        </div>
        <span className="sb-band-k">
          {dc.done} of {dc.total} done
        </span>
        <div className="sb-band-small">
          <span>{now.dateShort}</span>
          <span>{now.time}</span>
        </div>
      </div>
    </aside>
  )
}

export default function SigilBrutalism({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize(ID, DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  const last = d.state.log[0]
  return (
    <div className="sb-root" data-theme={c.values.theme} data-rows={c.values.rows} data-embed={embed || undefined}>
      <DensityContext.Provider value={c.values.thorns === 'dense' ? 'dense' : 'sparse'}>
      <Band d={d} screen={screen} />
      <div className="sb-frame">
        <header className="sb-top">
          <Wordmark />
          <nav className="sb-nav" aria-label="Pages">
            {SCREENS.map((s, i) => {
              const on = IN_DRAFT.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  className="sb-nav-btn"
                  aria-current={screen === s.id ? 'page' : undefined}
                  disabled={!on}
                  title={on ? undefined : 'Not in this draft'}
                  onClick={() => d.go(s.id)}
                >
                  <span className="sb-mono">{pad(i + 1, 2)}</span>
                  {s.label}
                </button>
              )
            })}
          </nav>
          <div className="sb-top-right">
            <button type="button" className={`sb-btn${focus.running ? ' sb-btn-on' : ''}`} onClick={d.toggleFocus}>
              {focus.running ? `Stop focus ${focus.left}` : 'Start focus'}
            </button>
            <button type="button" className="sb-btn" onClick={d.openSwitcher}>
              Search <kbd>⌘K</kbd>
            </button>
            <Control c={c} />
          </div>
        </header>
        <main className="sb-main">
          {screen === 'map' && <MapPage d={d} />}
          {screen === 'today' && <TodayPage d={d} />}
          {screen === 'notes' && <NotesPage d={d} />}
          {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
        </main>
        <footer className="sb-foot">
          <span className="sb-foot-k">{d.view.now.place}</span>
          <span className="sb-status" role="status">
            {d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}
          </span>
          {focus.what && <span className="sb-foot-k">Focus on {focus.what}</span>}
        </footer>
      </div>
      {d.state.switcherOpen && <Switcher d={d} />}
      </DensityContext.Provider>
    </div>
  )
}
