// Topographic: each workspace is a small town on a landscape colored by elevation, and the landscape is the
// navigation. The Map is the whole land with a pin per town; Workspaces is one town up close; the other
// screens float clean panels over the same land, dimmed.

import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './topographic.css'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { NOW } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import Landscape from './Landscape'
import { CalendarScreen, InboxScreen, ModelsScreen, NotesScreen, PrepScreen, TodayScreen } from './screens'
import { mapFar, mapSafe, townFar, townSafe } from './frames'
import { BuildingPins, MapPins, MapScreen, WorkspacesScreen, type Look } from './spatial'
import { PALETTES, PALETTE_IDS, css, type Palette, type PaletteId, type SunSide } from './terrain/palette'
import type { WindowState } from './terrain/scene'

const DEFAULTS = { palette: 'alpine', contours: true, sun: 'evening' }

function useCompact() {
  const q = '(max-width: 760px)'
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

function Customize({ c, palette }: { c: ReturnType<typeof useCustomize<typeof DEFAULTS>>; palette: Palette }) {
  const pop = usePopover()
  const v = c.values
  return (
    <div className="tp-custom">
      <button {...pop.triggerProps} className="tp-icon-btn tp-util" aria-label="Customize">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M1.5 11c2-3 4-4 6.5-2.6S12.5 9 14.5 6M1.5 7c2-3 4-4 6.5-2.6S12.5 5 14.5 2" />
        </svg>
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="tp-popover">
          <h2>Palette</h2>
          <div className="tp-pal-grid" role="radiogroup" aria-label="Palette">
            {PALETTE_IDS.map((id) => {
              const p = PALETTES[id]
              const strip = [p.waterDeep, p.stops[0][1], p.stops[2][1], p.stops[4][1], p.stops[6][1], p.peak]
              return (
                <button key={id} type="button" role="radio" aria-checked={v.palette === id} className="tp-pal" onClick={() => c.set('palette', id)}>
                  <span className="tp-pal-strip" aria-hidden="true">
                    {strip.map((s, i) => (
                      <span key={i} style={{ background: css(s) }} />
                    ))}
                  </span>
                  <span className="tp-pal-name">{p.name}</span>
                </button>
              )
            })}
          </div>
          <p className="tp-pal-note">
            <strong>{palette.name}.</strong> {palette.note}
          </p>
          <div className="tp-ctl">
            <h2 id="tp-ctl-contours">Contour lines</h2>
            <div className="tp-seg" role="group" aria-labelledby="tp-ctl-contours">
              <button type="button" aria-pressed={!v.contours} onClick={() => c.set('contours', false)}>
                Off
              </button>
              <button type="button" aria-pressed={v.contours} onClick={() => c.set('contours', true)}>
                On
              </button>
            </div>
          </div>
          <div className="tp-ctl">
            <h2 id="tp-ctl-sun">Sun</h2>
            <div className="tp-seg" role="group" aria-labelledby="tp-ctl-sun">
              <button type="button" aria-pressed={v.sun === 'morning'} onClick={() => c.set('sun', 'morning')}>
                Morning
              </button>
              <button type="button" aria-pressed={v.sun === 'evening'} onClick={() => c.set('sun', 'evening')}>
                Evening
              </button>
            </div>
          </div>
          <div className="tp-pop-foot">
            <span className="tp-ink3">{c.isDefault ? 'Defaults' : 'Saved in this browser'}</span>
            <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={c.reset}>
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Switcher({ d }: { d: Demo }) {
  if (!d.state.switcherOpen) return null
  const rows = d.view.switcherRows
  const add = d.view.switcherAdd
  const active = rows.find((r) => r.active)
  return (
    <div className="tp-scrim" onPointerDown={(e) => e.target === e.currentTarget && d.closeSwitcher()}>
      <div className="tp-switcher" role="dialog" aria-modal="true" aria-label="Search">
        <div className="tp-sw-input">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5 14 14" />
          </svg>
          <input
            autoFocus
            value={d.state.query}
            onChange={(e) => d.setQuery(e.target.value)}
            placeholder="Search or run a command"
            aria-label="Search or run a command"
            role="combobox"
            aria-expanded="true"
            aria-controls="tp-sw-list"
            aria-activedescendant={active ? `tp-sw-${active.index}` : undefined}
          />
        </div>
        <div id="tp-sw-list" role="listbox" aria-label="Results" className="tp-sw-list">
          {rows.map((r) => (
            <div key={r.index} role="presentation">
              {r.head && <p className="tp-sw-head">{r.group}</p>}
              <button
                type="button"
                id={`tp-sw-${r.index}`}
                role="option"
                aria-selected={r.active}
                className="tp-sw-row"
                onClick={() => d.runRow(r.index)}
              >
                <span>{r.label}</span>
                <span className="tp-ink3">{r.meta}</span>
              </button>
            </div>
          ))}
          {add && (
            <button type="button" role="option" aria-selected="true" className="tp-sw-row" onClick={() => d.runRow(0)}>
              <span>Add a to do: {add}</span>
              <span className="tp-ink3">Enter</span>
            </button>
          )}
        </div>
        <p className="tp-sw-foot">Arrows to move, Enter to open, Esc to close</p>
      </div>
    </div>
  )
}

function Nav({ d, compact }: { d: Demo; compact: boolean }) {
  const [open, setOpen] = useState(false)
  const current = SCREENS.find((s) => s.id === d.state.screen)
  const go = (s: Screen) => {
    d.go(s)
    setOpen(false)
  }
  if (compact) {
    return (
      <nav className="tp-nav-m" aria-label="Screens">
        <button type="button" className="tp-menu" aria-expanded={open} aria-controls="tp-nav-sheet" onClick={() => setOpen((o) => !o)}>
          {current?.label}
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d={open ? 'm4 10 4-4 4 4' : 'm4 6 4 4 4-4'} />
          </svg>
        </button>
        {open && (
          <ul id="tp-nav-sheet" className="tp-sheet">
            {SCREENS.map((s) => (
              <li key={s.id}>
                <button type="button" aria-current={s.id === d.state.screen ? 'page' : undefined} onClick={() => go(s.id)}>
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
    )
  }
  return (
    <nav className="tp-nav" aria-label="Screens">
      {SCREENS.map((s) => (
        <button key={s.id} type="button" aria-current={s.id === d.state.screen ? 'page' : undefined} onClick={() => d.go(s.id)}>
          {s.label}
        </button>
      ))}
    </nav>
  )
}

export default function Variant({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('topographic', DEFAULTS)
  const compact = useCompact()
  const palette = PALETTES[(c.values.palette as PaletteId) in PALETTES ? (c.values.palette as PaletteId) : 'alpine']
  const sun: SunSide = c.values.sun === 'morning' ? 'morning' : 'evening'
  const screen = d.state.screen
  const wsList = d.view.workspaces
  const statesKey = wsList.map((w) => w.windows.map((x) => x.mode[0]).join('')).join('.')
  const states: WindowState[][] = useMemo(
    () => wsList.map((w) => w.windows.map((x) => ({ memGb: x.memGb, live: x.mode === 'live' }))),
    // statesKey captures every window's mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [statesKey],
  )
  const look: Look = { palette, sun, contours: !!c.values.contours, states }
  const spatial = screen === 'map' || screen === 'workspaces'
  const bgTown = !compact && screen === 'workspaces'
  const last = d.state.log[0]
  const status = d.state.status ?? (last ? `${last.verb} ${last.what}, ${last.time}` : '')

  const vars = {
    ...palette.ui,
    '--sky-top': css(palette.skyTop),
    '--sky-low': css(palette.haze),
  } as CSSProperties

  return (
    <div
      className={`v-topographic${compact ? ' is-compact' : ''}${embed ? ' is-embed' : ''}`}
      style={vars}
      data-palette={palette.id}
      data-screen={screen}
    >
      <header className="tp-top">
        <div className="tp-brand">
          <svg viewBox="0 0 20 20" aria-hidden="true" className="tp-mark">
            <path d="M2 16 7.5 7l3.2 5 2.3-3.4L18 16z" />
          </svg>
          <span>Waypoint</span>
        </div>
        <Nav d={d} compact={compact} />
        <div className="tp-utils">
          {(compact || screen !== 'map') && (
            <button type="button" className="tp-search-btn" onClick={d.openSwitcher} aria-label="Search (Ctrl K)">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5 14 14" />
              </svg>
              {!compact && (
                <>
                  <span>Search</span>
                  <kbd className="tp-mono">Ctrl K</kbd>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            className={`tp-focus${d.view.focus.running ? ' is-on' : ''}`}
            onClick={d.toggleFocus}
            aria-label={d.view.focus.running ? `Stop focus, ${d.view.focus.left} left` : 'Start focus, 25 minutes'}
          >
            {d.view.focus.running ? (
              <>
                <span className="tp-mono">{d.view.focus.left}</span>
                <span>Stop</span>
              </>
            ) : compact ? (
              'Focus'
            ) : (
              'Start focus'
            )}
          </button>
          <Customize c={c} palette={palette} />
        </div>
      </header>

      <div className="tp-bg-layer" aria-hidden={!(spatial && !compact)}>
        <Landscape
          view={bgTown ? { kind: 'town', town: d.state.wsIndex } : { kind: 'map' }}
          {...look}
          safe={bgTown ? townSafe : mapSafe}
          farFrac={bgTown ? townFar : mapFar}
          className="tp-bg"
        >
          {(pins) =>
            compact ? null : screen === 'map' ? (
              <MapPins d={d} pins={pins} compact={false} />
            ) : screen === 'workspaces' ? (
              <BuildingPins d={d} pins={pins} />
            ) : null
          }
        </Landscape>
        <div className={`tp-veil${spatial && !compact ? '' : ' is-on'}`} />
      </div>

      <main className="tp-main" id="tp-main">
        {screen === 'map' && <MapScreen d={d} compact={compact} look={look} />}
        {screen === 'workspaces' && <WorkspacesScreen d={d} compact={compact} look={look} />}
        {screen === 'today' && <TodayScreen d={d} />}
        {screen === 'notes' && <NotesScreen d={d} />}
        {screen === 'inbox' && <InboxScreen d={d} />}
        {screen === 'calendar' && <CalendarScreen d={d} />}
        {screen === 'prep' && <PrepScreen d={d} />}
        {screen === 'models' && <ModelsScreen d={d} />}
        {compact && <Footer status={status} spatial={spatial} />}
      </main>
      {!compact && <Footer status={status} spatial={spatial} />}

      <Switcher d={d} />
    </div>
  )
}

function Footer({ status, spatial }: { status: string; spatial: boolean }) {
  return (
    <footer className="tp-foot">
      <span className="tp-meta">
        {NOW.place}, {NOW.coords}, {NOW.time}
      </span>
      <span className="tp-status" role="status" aria-live="polite">
        {status}
      </span>
      <span className="tp-meta tp-legend">{spatial ? 'Building height is memory. Lit windows are live.' : NOW.dateShort}</span>
    </footer>
  )
}
