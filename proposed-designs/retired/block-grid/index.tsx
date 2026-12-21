// Block grid: a modular poster grid. A giant cropped page name opens every screen, the same five columns carry
// the content below, one black tile holds the screen's most important thing (the right rail picks what it
// shows), and the workspace strip along the bottom switches workspaces. Orange only marks "act here" or "now".

import '@fontsource/tektur/700.css'
import '@fontsource/tektur/800.css'
import '@fontsource/tektur/900.css'
import '@fontsource/martian-mono/400.css'
import '@fontsource/martian-mono/500.css'
import './block-grid.css'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { NOW } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import { Icon, Logo } from './parts'
import { ScreenCells } from './screens'
import { railItems, type PanelId } from './rail'
import { Tile } from './tile'

const DEFAULTS = { grid: 'visible', hero: 'giant', accent: 'orange' }

export default function BlockGrid({ initialScreen }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('block-grid', DEFAULTS)
  const [panels, setPanels] = useState<Partial<Record<Screen, PanelId>>>({})
  const [menu, setMenu] = useState(false)
  const screen = d.state.screen
  const panel = panels[screen] ?? 'feature'
  const label = SCREENS.find((s) => s.id === screen)?.label ?? ''

  const go = (s: Screen) => {
    d.go(s)
    setMenu(false)
  }

  const cls = [
    'v-block-grid',
    c.values.grid === 'quiet' && 'bk-quiet',
    c.values.hero === 'compact' && 'bk-compact',
    c.values.accent === 'blue' && 'bk-blue',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={cls}>
      <header className="bk-header">
        <button type="button" className="bk-brand" onClick={() => go('map')} aria-label="Waypoint, go to the Map">
          <Logo />
          Waypoint
        </button>
        <nav id="bk-nav" className={`bk-nav${menu ? ' open' : ''}`} aria-label="Pages">
          {SCREENS.map((s) => (
            <button key={s.id} type="button" aria-current={s.id === screen ? 'page' : undefined} onClick={() => go(s.id)}>
              {s.label}
            </button>
          ))}
        </nav>
        <div className="bk-headend">
          <button type="button" className="bk-btn bk-menu" aria-expanded={menu} aria-controls="bk-nav" onClick={() => setMenu((m) => !m)}>
            Menu
          </button>
          <button type="button" className="bk-btn" onClick={d.openSwitcher}>
            Search<kbd className="bk-kbd-hint">⌘K</kbd>
          </button>
        </div>
      </header>

      <Customize c={c} />

      <div className="bk-hero">
        <h1>{label}</h1>
      </div>

      <div className="bk-meta">
        <p className="bk-mut bk-small bk-date-long">{NOW.dateLong}</p>
        <p className="bk-clock">
          <span className="bk-date-short">{NOW.dateShort}, </span>
          {NOW.time}
        </p>
        <button type="button" className={`bk-btn${d.view.focus.running ? ' bk-now' : ''}`} style={{ alignSelf: 'flex-start' }} onClick={d.toggleFocus}>
          {d.view.focus.running ? `Stop focus, ${d.view.focus.left} left` : 'Start focus, 25 min'}
        </button>
        <p className="bk-status" role="status">
          {d.state.status ?? ''}
        </p>
      </div>

      <main className={`bk-main s-${screen}`}>
        <ScreenCells d={d} />
        <Tile d={d} panel={panel} />
      </main>

      <nav className="bk-rail" aria-label="What the black tile shows">
        {railItems(screen).map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={r.id === panel}
            aria-label={`Show ${r.title}`}
            title={r.title}
            onClick={() => setPanels((p) => ({ ...p, [screen]: r.id }))}
          >
            <Icon name={r.icon} />
            <span aria-hidden="true">{r.label}</span>
          </button>
        ))}
      </nav>

      <Strip d={d} />

      {d.state.switcherOpen && <Switcher d={d} />}
    </div>
  )
}

function Strip({ d }: { d: Demo }) {
  const big = d.state.screen === 'map'
  const onWs = d.state.screen === 'workspaces'
  return (
    <nav className={`bk-strip${big ? ' is-big' : ''}`} aria-label="Workspaces">
      {d.view.workspaces.map((w, i) => (
        <button
          key={w.id}
          type="button"
          className="bk-ws"
          aria-current={onWs && i === d.state.wsIndex ? 'true' : undefined}
          onClick={() => (onWs ? d.selectWorkspace(i) : d.openWorkspace(i))}
        >
          <span className="bk-ws-top">
            <span className="bk-ws-name">{w.name}</span>
            {w.urgent && <span className="bk-chip">Urgent</span>}
          </span>
          {big && <span className="bk-mut bk-small">{w.sub}</span>}
          {big && <span className="bk-ws-next">{w.next ? `Next: ${w.next}` : 'Nothing to do'}</span>}
          <span className="bk-ws-top bk-small" style={{ justifyContent: 'flex-start', gap: 10 }}>
            {big && (
              <span className="bk-wins" aria-hidden="true">
                {w.windows.map((x) => (
                  <i key={x.index} className={x.mode === 'live' ? 'live' : ''} />
                ))}
              </span>
            )}
            <span className="bk-mut">
              {w.live} of {w.windows.length} live, {w.memGb.toFixed(1)} GB
            </span>
          </span>
        </button>
      ))}
    </nav>
  )
}

function Switcher({ d }: { d: Demo }) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => back?.focus?.()
  }, [])
  const rows = d.view.switcherRows
  const add = d.view.switcherAdd
  return (
    <div
      className="bk-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) d.closeSwitcher()
      }}
    >
      <div className="bk-switcher" role="dialog" aria-modal="true" aria-label="Switcher">
        <input ref={input} value={d.state.query} onChange={(e) => d.setQuery(e.target.value)} placeholder="Search or run" aria-label="Search or run" />
        <div className="bk-srows">
          {rows.map((r) => (
            <Fragment key={`${r.group}-${r.label}`}>
              {r.head && <div className="bk-sgroup">{r.group}</div>}
              <button type="button" className={`bk-srow${r.active ? ' active' : ''}`} aria-current={r.active ? 'true' : undefined} onClick={() => d.runRow(r.index)}>
                <span>{r.label}</span>
                <span className="bk-mut bk-small">{r.meta}</span>
              </button>
            </Fragment>
          ))}
          {add && (
            <button type="button" className="bk-srow active" onClick={() => d.runRow(0)}>
              <span>Add a to do: {add}</span>
              <span className="bk-small">Enter</span>
            </button>
          )}
        </div>
        <p className="bk-sfoot">Arrows move, Enter opens, Esc closes</p>
      </div>
    </div>
  )
}

type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

function Customize({ c }: { c: Custom }) {
  const pop = usePopover()
  const controls = [
    { key: 'grid', label: 'Grid lines', options: [['visible', 'Visible'], ['quiet', 'Quiet']] },
    { key: 'hero', label: 'Page name', options: [['giant', 'Giant'], ['compact', 'Compact']] },
    { key: 'accent', label: 'Accent', options: [['orange', 'Orange'], ['blue', 'Deep blue']] },
  ] as const
  return (
    <div className="bk-custom">
      <button {...pop.triggerProps} aria-label="Customize" title="Customize">
        <Icon name="sliders" />
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="bk-pop">
          <h2 className="bk-h">Customize</h2>
          {controls.map((ctl) => (
            <div key={ctl.key}>
              <p className="bk-mut bk-small" id={`bk-c-${ctl.key}`} style={{ marginBottom: 6 }}>
                {ctl.label}
              </p>
              <div className="bk-seg" role="group" aria-labelledby={`bk-c-${ctl.key}`}>
                {ctl.options.map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={c.values[ctl.key] === v} onClick={() => c.set(ctl.key, v)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="bk-btn" onClick={c.reset} disabled={c.isDefault} style={{ alignSelf: 'flex-start' }}>
            Reset
          </button>
        </div>
      )}
    </div>
  )
}
