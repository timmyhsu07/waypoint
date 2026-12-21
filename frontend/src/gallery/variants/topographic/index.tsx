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

import { useEffect, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useCustomize } from '../../customize'
import { FOCUS_S, SCREENS, mmss, type PanelKey, type Screen } from '../../demo'
import { hourLabel12, type SwitchKind } from '../../sample'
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
import { StyleRows } from './styleRows'
import { THEME_CHOICES } from './styleThemes'
import { PrepScreen } from './prep'
import { BuildingPins, MapPins, MapScreen, WorkspacesScreen, type Look } from './spatial'
import { townSlots } from './terrain/world'
import { PALETTES, PALETTE_IDS, css, type Palette, type PaletteId, type SunSide } from './terrain/palette'
import type { PlaceId, WindowState } from './terrain/scene'
import { TodayScreen } from './today'
import { folderWs, nowOf, type Now } from './now'

const PLACE = 'New Brunswick, NJ'
const COORDS = '40.5008° N, 74.4474° W'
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

const PANEL_KEY: Record<PanelId, PanelKey> = { stats: 'stats', tokens: 'tokens', now: 'playing', status: 'status', log: 'log' }
function statePanels(d: Demo): PanelId[] {
  return PANELS.map((p) => p.id).filter((id) => d.state.panels[PANEL_KEY[id]])
}

function Customize({ c, palette, panels, d, onPalette, style }: { c: Custom; palette: Palette; panels: PanelId[]; d: Demo; onPalette?: (id: string) => void; style?: VariantProps['style'] }) {
  const pop = usePopover()
  const v = c.values
  const setControlOpen = d.setControlOpen
  const flip = (id: PanelId) => {
    d.setPanel(PANEL_KEY[id], !panels.includes(id))
  }
  useEffect(() => setControlOpen(pop.open), [pop.open, setControlOpen])
  return (
    <div className="tp-custom">
      <button {...pop.triggerProps} className="tp-control-trigger" aria-label="Open Control panel">
        Control [+]
      </button>
      {pop.open && (
        <div {...pop.panelProps} className="tp-popover">
          <StyleRows
            style={style}
            theme={palette.id}
            themes={style ? THEME_CHOICES : PALETTE_IDS.map((id) => ({ id, label: PALETTES[id].name }))}
            onTheme={(id) => (onPalette ? onPalette(id) : c.set('palette', id))}
          />
          <h2 id="tp-ctl-pal">Palette</h2>
          <div className="tp-pal-grid" role="radiogroup" aria-labelledby="tp-ctl-pal">
            {PALETTE_IDS.map((id) => {
              const p = PALETTES[id]
              const strip = [p.waterDeep, p.stops[0][1], p.stops[2][1], p.stops[4][1], p.stops[6][1], p.peak]
              return (
                <button key={id} type="button" role="radio" aria-checked={palette.id === id} className="tp-pal" onClick={() => (onPalette ? onPalette(id) : c.set('palette', id))}>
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
            <div className="tp-actions tp-gap-sm"><button type="button" onClick={() => PANELS.forEach((p) => d.setPanel(PANEL_KEY[p.id], true))}>Show all</button><button type="button" onClick={() => PANELS.forEach((p) => d.setPanel(PANEL_KEY[p.id], false))}>Hide all</button></div>
          </div>
          {!d.live && <div className="tp-ctl-col">
            <h2>App theme</h2>
            <div className="tp-chips">{(['mono', 'ice', 'arasaka', 'orbital'] as const).map((theme) => <button key={theme} type="button" aria-pressed={d.state.look.theme === theme} onClick={() => d.setLook({ theme })}>{theme[0].toUpperCase() + theme.slice(1)}</button>)}</div>
          </div>}
          <div className="tp-ctl-col">
            <h2>App details</h2>
            <div className="tp-chips">
              <button type="button" onClick={() => d.setLook({ wordmark: d.state.look.wordmark === 'full' ? 'w' : 'full' })}>Wordmark {d.state.look.wordmark === 'full' ? 'Full' : 'W'}</button>
              <button type="button" onClick={() => d.setLook({ timerShown: !d.state.look.timerShown })}>Footer timer {d.state.look.timerShown ? 'On' : 'Off'}</button>
              {!d.live && <><button type="button" onClick={() => d.setLook({ scanlines: !d.state.look.scanlines })}>Scanlines {d.state.look.scanlines ? 'On' : 'Off'}</button>
              <button type="button" onClick={() => d.setLook({ glow: !d.state.look.glow })}>Glow {d.state.look.glow ? 'On' : 'Off'}</button></>}
            </div>
          </div>
          {!d.live && <><div className="tp-ctl">
            <h2>App zoom</h2>
            <div className="tp-actions"><button type="button" onClick={() => d.setLook({ zoom: d.state.look.zoom - 10 })}>−</button><output className="tp-mono">{d.state.look.zoom}%</output><button type="button" onClick={() => d.setLook({ zoom: d.state.look.zoom + 10 })}>+</button><button type="button" onClick={d.resetLook}>Reset</button></div>
          </div></>}
          <div className="tp-pop-foot">
            <span className="tp-ink2">{c.isDefault ? 'Defaults' : d.live ? 'Custom' : 'Saved in this browser'}</span>
            <button type="button" className="tp-btn tp-btn-quiet tp-btn-sm" onClick={() => { c.reset(); d.resetLook() }}>
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** A small mark per kind of row: a town, a window, a tab, a to do, a letter, a command. */
const KIND_ICON: Record<string, string> = {
  workspace: 'M2 13 6.5 5.5l2.7 4.2 1.9-2.8L14 13z',
  window: 'M2.5 3.5h11v9h-11zM2.5 6h11',
  tab: 'M2 12.5h12M3.5 12.5V5.5h5l1 2h3v5',
  todo: 'M3 3h10v10H3zM5.5 8.2l1.8 1.8 3.4-3.6',
  mail: 'M2.5 4h11v8h-11zM2.5 4.5 8 9l5.5-4.5',
  command: 'm4 5 3 3-3 3M8.5 11.5H12',
  event: 'M3 3h10v10H3zM5 1v4M11 1v4M3 6h10',
  note: 'M3 2h7l3 3v9H3zM10 2v4h3',
  prep: 'M3 3h10v10H3zM5 6h6M5 9h4',
}

type PaletteKind = SwitchKind | 'event' | 'note' | 'prep'
type PaletteRow = { group: string; kind: PaletteKind; label: string; meta: string; run: () => void }
const GUIDE = ['Workspaces', 'Windows', 'Chrome tabs', 'To dos', 'Inbox', 'Calendar', 'Notes', 'Prep (lc)', 'Commands'] as const

function Switcher({ d }: { d: Demo }) {
  const [guide, setGuide] = useState<string | null>(null)
  const [picked, setPicked] = useState(0)
  const [actions, setActions] = useState(false)
  if (!d.state.switcherOpen) return null
  const commandRows: PaletteRow[] = [
    ...SCREENS.map((s) => ({ group: 'Commands', kind: 'command' as const, label: `Open ${s.label}`, meta: 'Page', run: () => d.go(s.id) })),
    ...(['Mono', 'Ice', 'Arasaka', 'Orbital'] as const).map((theme) => ({ group: 'Commands', kind: 'command' as const, label: `${theme} theme`, meta: 'Theme', run: () => d.setLook({ theme: theme.toLowerCase() as 'mono' | 'ice' | 'arasaka' | 'orbital' }) })),
    { group: 'Commands', kind: 'command', label: 'Sync mail and calendar', meta: 'Google', run: d.syncMail },
    { group: 'Commands', kind: 'command', label: 'Connect Google', meta: 'Account', run: () => d.doAct('Connected', 'Google') },
    { group: 'Commands', kind: 'command', label: 'Google Calendar', meta: 'Open in Chrome', run: () => d.doAct('Opened', 'Google Calendar') },
    { group: 'Commands', kind: 'command', label: 'Sweep all Spaces', meta: 'Windows', run: () => d.doAct('Swept', 'all Spaces') },
    { group: 'Commands', kind: 'command', label: 'Open Waypoint', meta: 'Popup command', run: () => d.doAct('Opened', 'Waypoint.app') },
  ]
  const data = d.state.data
  const hour = nowOf(data).hour
  const event = data.events.find((e) => e.start > hour) ?? data.events[0]
  const noteRow = data.notes[0]
  const review = data.reviews[0]
  const extras: PaletteRow[] = [
    ...(event ? [{ group: 'Calendar', kind: 'event' as const, label: event.title, meta: `Today, ${hourLabel12(event.start)}`, run: () => d.go('calendar') }] : []),
    ...(noteRow ? [{ group: 'Notes', kind: 'note' as const, label: noteRow.title, meta: `Edited ${noteRow.edited}`, run: () => d.go('notes') }] : []),
    ...(review ? [{ group: 'Prep (lc)', kind: 'prep' as const, label: review.problem, meta: 'Review due', run: () => d.go('prep') }] : []),
  ]
  const base: PaletteRow[] = d.view.switcherRows.map((r) => ({ group: r.group === 'Tabs' ? 'Chrome tabs' : r.group === 'To do' ? 'To dos' : r.group === 'Mail' ? 'Inbox' : r.group, kind: r.kind, label: r.label, meta: r.meta, run: () => d.runRow(r.index) }))
  const all = [...base.filter((r) => r.group !== 'Commands'), ...extras, ...commandRows.filter((r) => !d.live || r.meta === 'Page' || r.run === d.syncMail)]
  const q = d.state.query.trim().toLowerCase()
  const rows = all.filter((r) => (!guide || r.group === guide) && (!q || `${r.label} ${r.meta} ${r.group}`.toLowerCase().includes(q)))
  const index = Math.min(picked, Math.max(0, rows.length - 1))
  const active = rows[index]
  const add = !guide && q && rows.length === 0 ? d.state.query.trim() : null
  const rowActions = (row: PaletteRow | undefined) => {
    if (!row) return []
    if (d.live) return [{ key: 'Enter', label: 'Open', disabled: undefined, run: row.run }]
    const act = (key: string, label: string, disabled?: string) => ({ key, label, disabled, run: () => disabled ? undefined : d.doAct(label, row.label) })
    if (row.kind === 'window') return [act('F','Focus'), act('H','Hide'), act('C','Close'), act('L','Lock / Unlock'), act('M','Move to box'), act('R','Reopen'), act('X','Forget','Only closed windows can be forgotten')]
    if (row.kind === 'workspace') return [act('Enter','Open'), act('R','Rename'), act('D','Delete','Fixed workspaces cannot be deleted'), act('N','New box')]
    if (row.kind === 'tab') return [act('Enter','Focus'), act('C','Close'), act('U','Copy link')]
    if (row.kind === 'todo') return [act('Enter','Done'), act('T','Today'), act('S','Start timer')]
    if (row.kind === 'mail') return [act('Enter','Read'), act('O','Original')]
    if (row.kind === 'event') return [act('Enter','Show in Calendar')]
    if (row.kind === 'note') return [act('Enter','Open in Notes')]
    if (row.kind === 'prep') return [act('L','Log an attempt'), act('Enter','Open')]
    return [act('Enter','Run command')]
  }
  const actionList = rowActions(active)
  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation()
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setActions(true); return }
    if (actions) {
      const a = actionList.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
      if (a && !a.disabled) { e.preventDefault(); a.run(); setActions(false) }
      if (e.key === 'Escape') { e.preventDefault(); setActions(false) }
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setPicked((i) => (i + 1) % Math.max(1, rows.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPicked((i) => (i - 1 + Math.max(1, rows.length)) % Math.max(1, rows.length)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (active) active.run(); else if (add) d.addTodo(add) }
    else if (e.key === 'Tab') { e.preventDefault(); setGuide(guide ?? GUIDE[0]); setPicked(0) }
    else if (e.key === 'Backspace' && !d.state.query && guide) { e.preventDefault(); setGuide(null) }
    else if (e.key === 'Escape') { e.preventDefault(); if (guide) setGuide(null); else d.closeSwitcher() }
  }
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
            aria-activedescendant={active ? `tp-sw-${index}` : add ? 'tp-sw-add' : undefined}
            onKeyDown={onKey}
          />
          <kbd className="tp-mono">Esc</kbd>
        </div>
        <div className="tp-sw-guides" role="tablist" aria-label="Search tabs">{GUIDE.map((tab) => <button key={tab} type="button" role="tab" aria-selected={guide === tab} onClick={() => { setGuide(guide === tab ? null : tab); setPicked(0) }}>{tab}</button>)}</div>
        <p className="tp-sw-crumb">All › {guide ?? 'Everything'}{actions ? ` › ${active?.label ?? ''} › Actions` : ''}</p>
        <div id="tp-sw-list" role="listbox" aria-label="Results" className="tp-sw-list">
          {rows.map((r, i) => (
            <div key={`${r.group}-${r.label}-${i}`} role="presentation">
              {(i === 0 || rows[i - 1].group !== r.group) && <p className="tp-sw-head">{r.group}</p>}
              <button type="button" id={`tp-sw-${i}`} role="option" aria-selected={i === index} className="tp-sw-row" onClick={() => { setPicked(i); r.run() }}>
                <Icon d={KIND_ICON[r.kind]} className="tp-sw-kind" />
                <span className="tp-sw-label">{r.label}</span>
                <span className="tp-ink2 tp-sw-meta">{r.meta}</span>
                {i === index && <kbd className="tp-mono tp-sw-enter">Enter</kbd>}
              </button>
            </div>
          ))}
          {add && (
            <button type="button" id="tp-sw-add" role="option" aria-selected="true" className="tp-sw-row" onClick={() => d.addTodo(add)}>
              <Icon d={KIND_ICON.todo} className="tp-sw-kind" />
              <span className="tp-sw-label">Add a to do: {add}</span>
              <kbd className="tp-mono tp-sw-enter">Enter</kbd>
            </button>
          )}
        </div>
        {actions && <aside className="tp-sw-actions" aria-label="Actions">{actionList.map((a) => <button key={a.key} type="button" disabled={!!a.disabled} onClick={a.run}><kbd>{a.key}</kbd> {a.label}{a.disabled && <small>{a.disabled}</small>}</button>)}</aside>}
        <p className="tp-sw-foot">
          {rows.length} {rows.length === 1 ? 'result' : 'results'}{!d.live && ' · 0.4 ms'} · ↑↓ move · Tab scope · Cmd-K actions · Esc back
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

export default function Variant({ initialScreen, embed, useData, theme, onTheme, style }: VariantProps) {
  const d = (useData ?? useDemo)(initialScreen)
  const [pausedFocus, setPausedFocus] = useState<{ leftS: number; what: string | null } | null>(null)
  const [resumeFrom, setResumeFrom] = useState<number | null>(null)
  const [resumeWhat, setResumeWhat] = useState<string | null>(null)
  const c = useCustomize('topographic', DEFAULTS)
  const compact = useCompact()
  const chosen = theme ?? c.values.palette
  const palette = PALETTES[(chosen as PaletteId) in PALETTES ? (chosen as PaletteId) : 'alpine']
  const sun: SunSide = c.values.sun === 'morning' ? 'morning' : 'evening'
  const panels = statePanels(d)
  const screen = d.state.screen
  const now = nowOf(d.state.data)
  const wsList = d.view.workspaces
  const slots = townSlots(wsList)
  const states: WindowState[][] = slots.map((i) => wsList[i].windows.map((x) => ({ memGb: x.memGb, live: x.mode === 'live' })))
  const look: Look = { palette, sun, contours: !!c.values.contours, states }
  const spatial = screen === 'map' || screen === 'workspaces'
  const place = spatial ? null : (screen as PlaceId)
  const noteFolder = d.view.note.folder
  const noteTownId = folderWs(noteFolder, wsList)
  const noteTownAt = noteTownId ? wsList.findIndex((w) => w.id === noteTownId) : -1
  const noteTown = place === 'notes' ? (slots.indexOf(noteTownAt)) : undefined
  const last = d.state.log[0]
  const status = d.state.status ?? (last ? `${last.verb} ${last.what}, ${last.time}` : '')
  const focus = d.view.focus
  const toggleFocus = d.toggleFocus
  const focusLeftS = focus.running && resumeFrom !== null ? Math.max(0, resumeFrom - (FOCUS_S - d.state.focus.leftS)) : d.state.focus.leftS
  const focusLeft = mmss(focusLeftS)
  const focusWhat = focus.what ?? resumeWhat
  useEffect(() => {
    if (focus.running && resumeFrom !== null && focusLeftS === 0) { toggleFocus(); setResumeFrom(null); setResumeWhat(null) }
  }, [focus.running, focusLeftS, resumeFrom, toggleFocus])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || d.state.switcherOpen || d.state.controlOpen) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.blur()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [d.state.switcherOpen, d.state.controlOpen])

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
        <button type="button" className="tp-brand" onClick={() => d.setLook({ wordmark: d.state.look.wordmark === 'full' ? 'w' : 'full' })} aria-label="Switch wordmark">
          <svg viewBox="0 0 20 20" aria-hidden="true" className="tp-mark">
            <path d="M2 16 7.5 7l3.2 5 2.3-3.4L18 16z" />
          </svg>
          <span>{d.state.look.wordmark === 'full' ? 'Waypoint' : 'W'}</span>
        </button>
        {!d.live && <span className="tp-build">0.9 · tim@waypoint</span>}
        <Nav d={d} compact={compact} />
        <div className="tp-utils">
          {(compact || screen !== 'map') && (
            <button type="button" className="tp-search-btn" onClick={d.openSwitcher} aria-label="Search (Cmd K)">
              <Icon d={ICON.search} />
              {!compact && (
                <>
                  <span>Search</span>
                  <kbd className="tp-mono">Cmd K</kbd>
                </>
              )}
            </button>
          )}
          {d.state.look.timerShown && <button
            type="button"
            className={`tp-focus${focus.running ? ' is-on' : ''}`}
            onClick={() => {
              if (focus.running) { setPausedFocus({ leftS: focusLeftS, what: focusWhat }); setResumeFrom(null); setResumeWhat(null); d.toggleFocus() }
              else { setResumeFrom(pausedFocus?.leftS ?? null); setResumeWhat(pausedFocus?.what ?? null); setPausedFocus(null); d.toggleFocus() }
            }}
            aria-label={focus.running ? `Pause focus${focusWhat ? ` on ${focusWhat}` : ''}, ${focusLeft} left` : pausedFocus ? `Resume focus, ${mmss(pausedFocus.leftS)} left` : 'Start focus, 25 minutes'}
          >
            {focus.running ? (
              <>
                <span className="tp-mono">{focusLeft}</span>
                {!compact && focusWhat && <span className="tp-focus-what">{focusWhat}</span>}
                <span className="tp-focus-stop">Pause</span>
              </>
            ) : pausedFocus ? (
              <>Resume <span className="tp-mono">{mmss(pausedFocus.leftS)}</span>{!compact && pausedFocus.what && <span className="tp-focus-what">{pausedFocus.what}</span>}</>
            ) : compact ? (
              'Start'
            ) : (
              'Start focus'
            )}
          </button>}
          {d.state.look.timerShown && <button type="button" className="tp-focus-reset" onClick={() => { if (focus.running) d.toggleFocus(); setPausedFocus(null); setResumeFrom(null); setResumeWhat(null); d.doAct('Reset', 'focus timer to 25:00') }}>Reset</button>}
          <Customize c={c} palette={palette} panels={panels} d={d} onPalette={onTheme} style={style} />
        </div>
      </header>

      {!compact && (
        <div className={`tp-bg-layer${place ? ' is-band' : ''}`} aria-hidden={!spatial}>
          <Landscape
            view={place ? { kind: 'place', place, town: noteTown } : screen === 'workspaces' ? { kind: 'town', town: Math.max(0, slots.indexOf(d.state.wsIndex)) } : { kind: 'map', towns: states.length }}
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
        {compact && <Footer status={status} legend={LEGEND[screen]} now={now} live={d.live} />}
      </main>
      {!compact && <Footer status={status} legend={LEGEND[screen]} now={now} live={d.live} />}

      <Switcher d={d} />
    </div>
  )
}

function Footer({ status, legend, now, live }: { status: string; legend: string; now: Now; live: boolean }) {
  return (
    <footer className="tp-foot">
      <span className="tp-meta">
        {live ? `${now.dateShort}, ${now.time}` : `${PLACE}, ${COORDS}, ${now.dateShort}, ${now.time} · Google synced 2 min ago · Backend up`}
      </span>
      <span className="tp-status" role="status" aria-live="polite">
        {status}
      </span>
      <span className="tp-meta tp-legend">{legend}</span>
    </footer>
  )
}
