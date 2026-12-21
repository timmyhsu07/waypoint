// Topographic: each workspace is a small town on a landscape colored by elevation, and the landscape is the
// navigation. The Map is the whole land with a pin per town; Workspaces flies into one town; every other page
// stands somewhere in the same land (its own camera station in the band at the top) on ground that is a
// contour map of that place, with the page's own data as the profile between the two.

import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './topographic.css'
import './places.css'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useCustomize } from '../../customize'
import { SCREENS, type Screen } from '../../demo'
import { NOTES, NOW, WORKSPACES, type SwitchKind } from '../../sample'
import type { VariantProps } from '../../types'
import { useDemo, type Demo } from '../../useDemo'
import { usePopover } from '../../usePopover'
import Landscape from './Landscape'
import { CalendarScreen } from './calendar'
import { BAND, mapFar, placeFar, placeSafe, townFar, townSafe } from './frames'
import { InboxScreen } from './inbox'
import { ModelsScreen } from './models'
import { NotesScreen } from './notes'
import { ICON } from './icons'
import { PANELS, mapSafeFor, type PanelId } from './panels'
import { Icon } from './parts'
import { PrepScreen } from './prep'
import { BuildingPins, MapPins, MapScreen, WorkspacesScreen, type Look } from './spatial'
import { PALETTES, PALETTE_IDS, css, type Palette, type PaletteId, type SunSide } from './terrain/palette'
import type { PlaceId, WindowState } from './terrain/scene'
import { TodayScreen } from './today'

const DEFAULTS = { palette: 'alpine', contours: true, sun: 'evening', panels: 'tokens now status log' }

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

type Custom = ReturnType<typeof useCustomize<typeof DEFAULTS>>

function panelList(v: string): PanelId[] {
  const on = new Set(v.split(' '))
  return PANELS.map((p) => p.id).filter((id) => on.has(id))
}

function Customize({ c, palette, panels }: { c: Custom; palette: Palette; panels: PanelId[] }) {
  const pop = usePopover()
  const v = c.values
  const flip = (id: PanelId) => {
    const next = panels.includes(id) ? panels.filter((p) => p !== id) : [...panels, id]
    c.set('panels', PANELS.map((p) => p.id).filter((p) => next.includes(p)).join(' '))
  }
  return (
    <div className="tp-custom">
      <button {...pop.triggerProps} className="tp-icon-btn tp-util" aria-label="Customize">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M1.5 11c2-3 4-4 6.5-2.6S12.5 9 14.5 6M1.5 7c2-3 4-4 6.5-2.6S12.5 5 14.5 2" />
        </svg>
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="tp-popover">
          <h2 id="tp-ctl-pal">Palette</h2>
          <div className="tp-pal-grid" role="radiogroup" aria-labelledby="tp-ctl-pal">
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
          <div className="tp-ctl-col">
            <h2 id="tp-ctl-panels">Map panels</h2>
            <div className="tp-chips" role="group" aria-labelledby="tp-ctl-panels">
              {PANELS.map((p) => (
                <button key={p.id} type="button" aria-pressed={panels.includes(p.id)} onClick={() => flip(p.id)}>
                  <span className="tp-chip-box" aria-hidden="true" />
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="tp-pop-foot">
            <span className="tp-ink2">{c.isDefault ? 'Defaults' : 'Saved in this browser'}</span>
            <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={c.reset}>
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** A small mark per kind of row: a town, a window, a tab, a to do, a letter, a command. */
const KIND_ICON: Record<SwitchKind, string> = {
  workspace: 'M2 13 6.5 5.5l2.7 4.2 1.9-2.8L14 13z',
  window: 'M2.5 3.5h11v9h-11zM2.5 6h11',
  tab: 'M2 12.5h12M3.5 12.5V5.5h5l1 2h3v5',
  todo: 'M3 3h10v10H3zM5.5 8.2l1.8 1.8 3.4-3.6',
  mail: 'M2.5 4h11v8h-11zM2.5 4.5 8 9l5.5-4.5',
  command: 'm4 5 3 3-3 3M8.5 11.5H12',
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
          <Icon d={ICON.search} />
          <input
            autoFocus
            value={d.state.query}
            onChange={(e) => d.setQuery(e.target.value)}
            placeholder="Search or run a command"
            aria-label="Search or run a command"
            role="combobox"
            aria-expanded="true"
            aria-controls="tp-sw-list"
            aria-activedescendant={active ? `tp-sw-${active.index}` : add ? 'tp-sw-add' : undefined}
          />
          <kbd className="tp-mono">Esc</kbd>
        </div>
        <div id="tp-sw-list" role="listbox" aria-label="Results" className="tp-sw-list">
          {rows.map((r) => (
            <div key={r.index} role="presentation">
              {r.head && <p className="tp-sw-head">{r.group}</p>}
              <button type="button" id={`tp-sw-${r.index}`} role="option" aria-selected={r.active} className="tp-sw-row" onClick={() => d.runRow(r.index)}>
                <Icon d={KIND_ICON[r.kind]} className="tp-sw-kind" />
                <span className="tp-sw-label">{r.label}</span>
                <span className="tp-ink2 tp-sw-meta">{r.meta}</span>
                {r.active && <kbd className="tp-mono tp-sw-enter">Enter</kbd>}
              </button>
            </div>
          ))}
          {add && (
            <button type="button" id="tp-sw-add" role="option" aria-selected="true" className="tp-sw-row" onClick={() => d.runRow(0)}>
              <Icon d={KIND_ICON.todo} className="tp-sw-kind" />
              <span className="tp-sw-label">Add a to do: {add}</span>
              <kbd className="tp-mono tp-sw-enter">Enter</kbd>
            </button>
          )}
        </div>
        <p className="tp-sw-foot">
          {rows.length} {rows.length === 1 ? 'result' : 'results'}. Arrows to move, Enter to open, Esc to close. A new line that matches nothing becomes a to do.
        </p>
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

const FOLDER_TOWN: Record<string, number> = Object.fromEntries(
  ['Research', 'Academic', 'Internships', 'RealTorch'].map((f) => [f, WORKSPACES.findIndex((w) => w.name === f)]),
)

const LEGEND: Record<Screen, string> = {
  map: 'Building height is memory. Lit windows are open.',
  workspaces: 'Building height is memory. Lit windows are open.',
  today: 'Busy hours rise; free time is flat ground.',
  calendar: 'Events are plateaus; deadlines are peaks.',
  prep: 'Higher summits are patterns more solved.',
  inbox: 'Priority is a Waypoint flag, never a Gmail label.',
  notes: 'Pages are markdown files in a local git repo.',
  models: 'Every model call goes through the router.',
}

export default function Variant({ initialScreen, embed }: VariantProps) {
  const d = useDemo(initialScreen)
  const c = useCustomize('topographic', DEFAULTS)
  const compact = useCompact()
  const palette = PALETTES[(c.values.palette as PaletteId) in PALETTES ? (c.values.palette as PaletteId) : 'alpine']
  const sun: SunSide = c.values.sun === 'morning' ? 'morning' : 'evening'
  const panels = panelList(String(c.values.panels))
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
  const place = spatial ? null : (screen as PlaceId)
  const noteTown = place === 'notes' ? (FOLDER_TOWN[NOTES.find((n) => n.id === d.state.noteId)?.folder ?? ''] ?? -1) : undefined
  const last = d.state.log[0]
  const status = d.state.status ?? (last ? `${last.verb} ${last.what}, ${last.time}` : '')
  const focus = d.view.focus

  const vars = {
    ...palette.ui,
    '--sky-top': css(palette.skyTop),
    '--sky-low': css(palette.haze),
    '--water': css(palette.waterShallow),
    '--contour': css(palette.contour),
    ...(place ? { '--band': `${BAND[place]}px` } : {}),
  } as CSSProperties

  return (
    <div className={`v-topographic${compact ? ' is-compact' : ''}${embed ? ' is-embed' : ''}`} style={vars} data-palette={palette.id} data-screen={screen}>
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
              <Icon d={ICON.search} />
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
            className={`tp-focus${focus.running ? ' is-on' : ''}`}
            onClick={d.toggleFocus}
            aria-label={focus.running ? `Stop focus${focus.what ? ` on ${focus.what}` : ''}, ${focus.left} left` : 'Start focus, 25 minutes'}
          >
            {focus.running ? (
              <>
                <span className="tp-mono">{focus.left}</span>
                {!compact && focus.what && <span className="tp-focus-what">{focus.what}</span>}
                <span className="tp-focus-stop">Stop</span>
              </>
            ) : compact ? (
              'Focus'
            ) : (
              'Start focus'
            )}
          </button>
          <Customize c={c} palette={palette} panels={panels} />
        </div>
      </header>

      {!compact && (
        <div className={`tp-bg-layer${place ? ' is-band' : ''}`} aria-hidden={!spatial}>
          <Landscape
            view={place ? { kind: 'place', place, town: noteTown } : screen === 'workspaces' ? { kind: 'town', town: d.state.wsIndex } : { kind: 'map' }}
            {...look}
            safe={place ? placeSafe : screen === 'workspaces' ? townSafe : mapSafeFor(panels)}
            farFrac={place ? placeFar : screen === 'workspaces' ? townFar : mapFar}
            className="tp-bg"
          >
            {(pins) => (screen === 'map' ? <MapPins d={d} pins={pins} compact={false} /> : screen === 'workspaces' ? <BuildingPins d={d} pins={pins} /> : null)}
          </Landscape>
        </div>
      )}

      <main className="tp-main" id="tp-main">
        {screen === 'map' && <MapScreen d={d} compact={compact} look={look} panels={panels} />}
        {screen === 'workspaces' && <WorkspacesScreen d={d} compact={compact} look={look} />}
        {screen === 'today' && <TodayScreen d={d} compact={compact} look={look} />}
        {screen === 'notes' && <NotesScreen d={d} compact={compact} look={look} />}
        {screen === 'inbox' && <InboxScreen d={d} compact={compact} look={look} />}
        {screen === 'calendar' && <CalendarScreen d={d} compact={compact} look={look} />}
        {screen === 'prep' && <PrepScreen d={d} compact={compact} look={look} />}
        {screen === 'models' && <ModelsScreen d={d} compact={compact} look={look} />}
        {compact && <Footer status={status} legend={LEGEND[screen]} />}
      </main>
      {!compact && <Footer status={status} legend={LEGEND[screen]} />}

      <Switcher d={d} />
    </div>
  )
}

function Footer({ status, legend }: { status: string; legend: string }) {
  return (
    <footer className="tp-foot">
      <span className="tp-meta">
        {NOW.place}, {NOW.coords}, {NOW.dateShort}, {NOW.time}
      </span>
      <span className="tp-status" role="status" aria-live="polite">
        {status}
      </span>
      <span className="tp-meta tp-legend">{legend}</span>
    </footer>
  )
}
