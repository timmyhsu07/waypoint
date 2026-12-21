// Purple brutalism: Waypoint as a screen-printed poster. Two inks (violet and acid yellow), a raw ruled grid,
// heavy wide caps, and a yellow band on the left carrying the page name set vertically, like the poster's BASE.
// Every page has one yellow focal block: the selected workspace on the Map, the clock on Today, the open page
// on Notes. Indexes are real counts, zero padded; the poster's QR becomes this week's to dos as cells.

import '@fontsource/tektur/700.css'
import '@fontsource/tektur/900.css'
import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/jetbrains-mono/500.css'
import './pb.css'

import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { VARIANTS } from '../../registry'
import { href } from '../../route'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { grainTile } from './grain'
import { MapPage } from './map'
import { NotesPage } from './notes'
import { DEFAULTS, type Settings } from './settings'
import { TodayPage } from './today'
import { bandSize, pad } from './util'

type Custom = ReturnType<typeof useCustomize<Settings>>

const ID = 'purple-brutalism'
const THEMES = [
  { id: 'poster', label: 'Purple on yellow' },
  { id: 'inverse', label: 'Yellow on purple' },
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
    <div className="pb-control">
      <button {...pop.triggerProps} className="pb-btn">
        Customize
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="pb-pop">
          <div className="pb-pop-row">
            <span className="pb-k">Style</span>
            <a className="pb-link" href={href({ v: next.id })}>
              Next: {next.name}
            </a>
          </div>
          <div className="pb-pop-row">
            <span className="pb-k">Theme</span>
            <button type="button" className="pb-btn" onClick={cycle}>
              {theme.label}
            </button>
          </div>
          <div className="pb-pop-row">
            <span className="pb-k">Grain</span>
            <button type="button" role="switch" aria-checked={v.grain} className="pb-btn" onClick={() => c.set('grain', !v.grain)}>
              {v.grain ? 'On' : 'Off'}
            </button>
          </div>
          <div className="pb-pop-row">
            <span className="pb-k">Rows</span>
            <div className="pb-seg" role="radiogroup" aria-label="Row height">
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
          <div className="pb-pop-row pb-pop-end">
            <button type="button" className="pb-btn" disabled={c.isDefault} onClick={c.reset}>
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
    <div className="pb-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="pb-switcher" role="dialog" aria-label="Search">
        <div className="pb-sw-top">
          <span className="pb-display pb-sw-title">Search</span>
          <span className="pb-mono pb-dim">{pad(rows.length)} found</span>
        </div>
        <input
          ref={input}
          className="pb-input"
          aria-label="Search workspaces, windows, to dos and commands"
          value={d.state.query}
          onChange={(e) => d.setQuery(e.target.value)}
        />
        <ul className="pb-sw-list" role="listbox" aria-label="Results">
          {rows.map((r) => (
            <li key={r.index} role="presentation">
              {r.head && <div className="pb-sw-head">{r.group}</div>}
              <button type="button" role="option" aria-selected={r.active} className="pb-sw-row" onClick={() => d.runRow(r.index)}>
                <span className="pb-mono pb-dim">{pad(r.index + 1)}</span>
                <span>{r.label}</span>
                <span className="pb-dim">{r.meta}</span>
              </button>
            </li>
          ))}
          {d.view.switcherAdd && (
            <li>
              <button type="button" className="pb-sw-row" aria-selected onClick={() => d.runRow(0)}>
                <span className="pb-mono">+</span>
                <span>Add to do: {d.view.switcherAdd}</span>
                <span className="pb-dim">Enter</span>
              </button>
            </li>
          )}
          {rows.length === 0 && !d.view.switcherAdd && <li className="pb-empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  )
}

function NotInDraft({ d, screen }: { d: Demo; screen: Screen }) {
  const label = SCREENS.find((s) => s.id === screen)?.label ?? screen
  return (
    <div className="pb-notin">
      <h1 className="pb-display pb-notin-h">{label} is not in this draft</h1>
      <p>This draft covers Map, Today and Notes.</p>
      <div className="pb-row-gap">
        {IN_DRAFT.map((s) => (
          <button key={s} type="button" className="pb-btn" onClick={() => d.go(s)}>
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
  const live = d.view.workspaces.reduce((n, w) => n + w.live, 0)
  const dc = d.view.doneCount
  const now = d.view.now
  const stats = bandStats(d, screen)
  const pulse = `${dc.done}:${dc.total}:${live}:${d.state.log.length}:${d.view.focus.running}:${d.view.prep.running}`
  return (
    <aside className="pb-band pb-grain" aria-label="Page">
      <h1 className="pb-band-word" style={{ fontSize: bandSize(word, 600) }}>
        {word}
      </h1>
      <div className="pb-band-foot">
        {stats.length > 0 && (
          <div className="pb-band-cells">
            {stats.map(([k, n]) => (
              <div key={k} className="pb-band-cell">
                <span className="pb-mono">{n}</span>
                <span className="pb-band-k">{k}</span>
              </div>
            ))}
          </div>
        )}
        <div className="pb-band-grid" role="img" aria-label={`To dos: ${dc.done} of ${dc.total} done`}>
          {d.view.todos.map((t) => (
            <span key={t.id} className={t.done ? 'pb-gc pb-gc-on' : 'pb-gc'} title={t.text} />
          ))}
        </div>
        <span className="pb-band-k">
          {dc.done} of {dc.total} done
        </span>
        <div key={pulse} className="pb-emblem" aria-hidden="true">
          W
        </div>
        <div className="pb-band-small">
          <span>{now.dateShort}</span>
          <span>{now.time}</span>
        </div>
      </div>
    </aside>
  )
}

export default function PurpleBrutalism({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize(ID, DEFAULTS)
  const screen = d.state.screen
  const focus = d.view.focus
  const grain = c.values.grain ? grainTile() : null
  const style = useMemo(() => (grain ? ({ '--pb-grain': `url(${grain})` } as CSSProperties) : undefined), [grain])
  const last = d.state.log[0]
  return (
    <div className="pb-root" data-theme={c.values.theme} data-rows={c.values.rows} data-embed={embed || undefined} style={style}>
      <Band d={d} screen={screen} />
      <div className="pb-frame">
        <header className="pb-top">
          <span className="pb-display pb-word">Waypoint</span>
          <nav className="pb-nav" aria-label="Pages">
            {SCREENS.map((s, i) => {
              const on = IN_DRAFT.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  className="pb-nav-btn"
                  aria-current={screen === s.id ? 'page' : undefined}
                  disabled={!on}
                  title={on ? undefined : 'Not in this draft'}
                  onClick={() => d.go(s.id)}
                >
                  <span className="pb-mono">{pad(i + 1, 2)}</span>
                  {s.label}
                </button>
              )
            })}
          </nav>
          <div className="pb-top-right">
            <button type="button" className={`pb-btn${focus.running ? ' pb-btn-on' : ''}`} onClick={d.toggleFocus}>
              {focus.running ? `Stop focus ${focus.left}` : 'Start focus'}
            </button>
            <button type="button" className="pb-btn" onClick={d.openSwitcher}>
              Search <kbd>⌘K</kbd>
            </button>
            <Control c={c} />
          </div>
        </header>
        <main className="pb-main">
          {screen === 'map' && <MapPage d={d} />}
          {screen === 'today' && <TodayPage d={d} />}
          {screen === 'notes' && <NotesPage d={d} />}
          {!IN_DRAFT.includes(screen) && <NotInDraft d={d} screen={screen} />}
        </main>
        <footer className="pb-foot">
          <span className="pb-foot-k">{d.view.now.place}</span>
          <span className="pb-status" role="status">
            {d.state.status ?? (last ? `${last.time} ${last.verb} ${last.what}` : '')}
          </span>
          {focus.what && <span className="pb-foot-k">Focus on {focus.what}</span>}
        </footer>
      </div>
      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}
